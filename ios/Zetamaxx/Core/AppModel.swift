import Foundation
import Observation

/// A drill that has just been played, and whether it has been saved.
@MainActor @Observable
final class DrillResult: Identifiable {
    enum Status { case saving, saved, failed }

    let settings: GameSettings
    let drill: Drill
    let answerIDs: [UUID]
    fileprivate(set) var status = Status.saving

    init(settings: GameSettings, startedAt: Date, answers: [Answer]) {
        self.settings = settings
        drill = Drill(
            id: UUID(), at: startedAt, settings: settings, duration: settings.duration,
            score: answers.count, answers: answers)
        answerIDs = answers.map { _ in UUID() }
    }
}

/// Who is signed in, and their drills.
@MainActor @Observable
final class AppModel {
    enum Account: Equatable {
        case unknown, signedOut
        case signedIn(UUID)
    }
    enum Loading { case loading, loaded, failed }

    private(set) var account = Account.unknown
    private(set) var username: String?
    private(set) var drills: [Drill] = []  // oldest first
    private(set) var loading = Loading.loading
    /// Results that couldn't be saved, kept so they can be tried again.
    private(set) var unsaved: [DrillResult] = []

    func followAccount() async {
        for await (_, session) in Backend.client.auth.authStateChanges {
            let next = session.map { Account.signedIn($0.user.id) } ?? .signedOut
            guard next != account else { continue }  // just a refreshed token
            account = next
            username = nil
            drills = []
            unsaved = []
            if case .signedIn = next { Task { await load() } }
        }
    }

    func load() async {
        guard case .signedIn(let user) = account else { return }
        if drills.isEmpty { loading = .loading }
        async let name = try? Backend.username(for: user)
        do {
            let fetched = try await Backend.drills(for: user)
            guard account == .signedIn(user) else { return }
            // Keep a drill that finished saving while these were on their way
            let ids = Set(fetched.map(\.id))
            drills = (fetched + drills.filter { !ids.contains($0.id) }).sorted { $0.at < $1.at }
            loading = .loaded
        } catch {
            if drills.isEmpty { loading = .failed }
        }
        if let name = await name, account == .signedIn(user) { username = name }
    }

    func save(_ result: DrillResult) async {
        guard case .signedIn(let user) = account else { return }
        result.status = .saving
        do {
            try await Backend.save(result, user: user)
            guard account == .signedIn(user) else { return }
            result.status = .saved
            unsaved.removeAll { $0 === result }
            if !drills.contains(where: { $0.id == result.drill.id }) {
                drills.append(result.drill)
                drills.sort { $0.at < $1.at }
            }
        } catch {
            guard account == .signedIn(user) else { return }
            result.status = .failed
            if !unsaved.contains(where: { $0 === result }) { unsaved.append(result) }
        }
    }

    func saveUnsaved() async {
        for result in unsaved { await save(result) }
    }

    func signOut() async {
        // Forgets the session on this phone even if the server can't be reached
        try? await Backend.client.auth.signOut(scope: .local)
    }

    /// Drills played with exactly these settings.
    func drills(like settings: GameSettings) -> [Drill] {
        let setup = Drill.setup(settings, settings.duration)
        return drills.filter { $0.setup == setup }
    }
}
