import Foundation
import Supabase

/// Everything that talks to Supabase. Mirrors src/lib/supabase.ts.
enum Backend {
    static let client: SupabaseClient = {
        let info = Bundle.main.infoDictionary
        guard let address = info?["SupabaseURL"] as? String, let url = URL(string: address),
            let key = info?["SupabaseKey"] as? String, url.host() != nil, !key.isEmpty
        else { fatalError("Run ios/setup.sh to add the Supabase address and key.") }
        return SupabaseClient(
            supabaseURL: url, supabaseKey: key,
            // Stay signed in when the app opens without a connection
            options: .init(auth: .init(emitLocalSessionAsInitialSession: true)))
    }()

    // MARK: Accounts

    struct Failure: LocalizedError {
        let errorDescription: String?
        init(_ message: String) { errorDescription = message }
    }

    // Usernames can't contain "@", so its presence means an email was entered.
    static func signIn(_ identifier: String, password: String) async throws {
        let name = identifier.trimmingCharacters(in: .whitespaces)
        if name.contains("@") {
            try await client.auth.signIn(email: name.lowercased(), password: password)
            return
        }

        // Goes through an Edge Function so the matching email never reaches the app.
        struct Tokens: Decodable {
            let access_token: String
            let refresh_token: String
        }
        let tokens: Tokens
        do {
            tokens = try await client.functions.invoke(
                "username-login",
                options: .init(body: ["username": name, "password": password]))
        } catch FunctionsError.httpError(_, let data) {
            let reply = try? JSONDecoder().decode([String: String].self, from: data)
            throw Failure(
                reply?["error"]
                    ?? "Username sign-in is unavailable right now. Try your email instead.")
        }
        try await client.auth.setSession(
            accessToken: tokens.access_token, refreshToken: tokens.refresh_token)
    }

    /// Returns false when the email address has to be confirmed first.
    static func signUp(email: String, username: String, password: String) async throws -> Bool {
        do {
            let reply = try await client.auth.signUp(
                email: email.trimmingCharacters(in: .whitespaces).lowercased(),
                password: password, data: ["username": .string(username)])
            return reply.session != nil
        } catch let error as AuthError where error.message.contains("Database error") {
            // The database creates the profile, and rejects a repeated username.
            throw Failure("That username is already taken.")
        }
    }

    static func username(for user: UUID) async throws -> String? {
        struct Profile: Decodable { let username: String }
        let rows: [Profile] = try await client.from("profiles")
            .select("username").eq("id", value: user).execute().value
        return rows.first?.username
    }

    // MARK: Drills

    struct SessionRow: Decodable, Sendable {
        let id: UUID
        let started_at: String
        let duration_seconds: Int
        let total_correct: Int
        let settings: GameSettings?

        enum CodingKeys: CodingKey {
            case id, started_at, duration_seconds, total_correct, settings
        }

        init(from decoder: Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            id = try c.decode(UUID.self, forKey: .id)
            started_at = try c.decode(String.self, forKey: .started_at)
            duration_seconds = try c.decode(Int.self, forKey: .duration_seconds)
            total_correct = try c.decode(Int.self, forKey: .total_correct)
            // One drill with unreadable settings shouldn't hide all the others
            settings = try? c.decode(GameSettings.self, forKey: .settings)
        }
    }

    struct AttemptRow: Codable, Sendable {
        var id: UUID
        var session_id: UUID
        var user_id: UUID
        var operation: MathOperation
        var operand1: Int
        var operand2: Int
        var correct_answer: Int
        var user_answer: Int?
        var is_correct: Bool
        var time_taken_ms: Int
        var created_at: String  // when it was answered, so a drill can be replayed in order
    }

    /// Every drill, oldest first.
    static func drills(for user: UUID) async throws -> [Drill] {
        async let sessions: [SessionRow] = allRows("game_sessions", user: user, by: "started_at")
        async let attempts: [AttemptRow] = allRows("problem_attempts", user: user, by: "created_at")
        return try await join(sessions, attempts)
    }

    static func join(_ sessions: [SessionRow], _ attempts: [AttemptRow]) -> [Drill] {
        let bySession = Dictionary(grouping: attempts, by: \.session_id)
        return sessions.compactMap { s in
            guard let at = date(from: s.started_at) else { return nil }
            let rows = bySession[s.id] ?? []
            return Drill(
                id: s.id, at: at, settings: s.settings, duration: s.duration_seconds,
                score: s.total_correct,
                answers: rows.map {
                    Answer(
                        problem: Problem(
                            operation: $0.operation, operand1: $0.operand1,
                            operand2: $0.operand2, answer: $0.correct_answer),
                        ms: $0.time_taken_ms)
                },
                ordered: rows.count < 2 || rows.first?.created_at != rows.last?.created_at)
        }
        .sorted { $0.at < $1.at }
    }

    // Supabase returns at most 1,000 rows per request, without saying it left
    // any out, so longer histories have to be read a page at a time.
    private static func allRows<Row: Decodable & Sendable>(
        _ table: String, user: UUID, by column: String
    ) async throws -> [Row] {
        let size = 1000
        var rows: [Row] = []
        while true {
            let page: [Row] = try await client.from(table)
                .select().eq("user_id", value: user)
                .order(column).order("id")
                .range(from: rows.count, to: rows.count + size - 1)
                .execute().value
            rows += page
            if page.count < size { return rows }
        }
    }

    /// Safe to repeat after a failure: rows keep the same ids, and any that
    /// already arrived are skipped.
    static func save(_ result: DrillResult, user: UUID) async throws {
        struct SessionInsert: Encodable {
            let id: UUID
            let user_id: UUID
            let started_at: String
            let duration_seconds: Int
            let settings: GameSettings
            let total_correct: Int
            let total_attempted: Int
        }
        let drill = result.drill
        try await client.from("game_sessions").upsert(
            SessionInsert(
                id: drill.id, user_id: user, started_at: timestamp(drill.at),
                duration_seconds: drill.duration, settings: result.settings,
                total_correct: drill.score, total_attempted: drill.score),
            onConflict: "id", returning: .minimal, ignoreDuplicates: true
        ).execute()

        var ms = 0
        let rows = zip(result.answerIDs, drill.answers).map { id, answer in
            ms += answer.ms
            let p = answer.problem
            return AttemptRow(
                id: id, session_id: drill.id, user_id: user, operation: p.operation,
                operand1: p.operand1, operand2: p.operand2, correct_answer: p.answer,
                user_answer: p.answer, is_correct: true, time_taken_ms: answer.ms,
                created_at: timestamp(drill.at.addingTimeInterval(Double(ms) / 1000)))
        }
        try await client.from("problem_attempts").upsert(
            rows, onConflict: "id", returning: .minimal, ignoreDuplicates: true
        ).execute()
    }

    // MARK: Dates

    static func timestamp(_ date: Date) -> String {
        date.formatted(Date.ISO8601FormatStyle(includingFractionalSeconds: true))
    }

    /// Postgres sends anywhere from no to six decimal places.
    static func date(from text: String) -> Date? {
        guard let match = text.wholeMatch(of: /(.+?)(\.\d+)?(Z|[+-]\d\d:\d\d)/),
            let whole = try? Date(String(match.1) + match.3, strategy: .iso8601)
        else { return nil }
        return whole.addingTimeInterval(match.2.flatMap { Double("0" + $0) } ?? 0)
    }
}
