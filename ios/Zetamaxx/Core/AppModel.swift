import Foundation
import Observation

/// A drill that has just been played, and whether it has been saved.
@MainActor @Observable
final class DrillResult: Identifiable {
    enum Status { case saving, saved, failed }

    let finished: FinishedDrill
    fileprivate(set) var status: Status

    var settings: GameSettings { finished.settings }
    var drill: Drill { finished.drill }

    init(settings: GameSettings, startedAt: Date, answers: [Answer]) {
        finished = FinishedDrill(
            settings: settings,
            drill: Drill(
                id: UUID(), at: startedAt, settings: settings, duration: settings.duration,
                score: answers.count, answers: answers,
                missed: answers.count { $0.missedAs != nil }),
            answerIDs: answers.map { _ in UUID() })
        status = .saving
    }

    /// One left over from the last time the app was open.
    fileprivate init(_ finished: FinishedDrill) {
        self.finished = finished
        status = .failed
    }
}

/// Who is signed in, their drills and their preferences.
@MainActor @Observable
final class AppModel {
    enum Account: Equatable {
        case unknown, signedOut
        case signedIn(UUID)
    }
    enum Loading { case loading, loaded, failed }

    private(set) var account = Account.unknown
    private(set) var username: String?
    private(set) var drills: [Drill] = []  // oldest first, including unsaved ones
    private(set) var loading = Loading.loading
    /// Results the database doesn't have yet, which are also kept on the phone.
    private(set) var unsaved: [DrillResult] = []
    private(set) var preferences = Preferences()
    /// Set when a change to the preferences couldn't be stored, and was undone.
    private(set) var preferencesFailed = false

    private var loadedAt: Date?

    func followAccount() async {
        for await (_, session) in Backend.client.auth.authStateChanges {
            let next = session.map { Account.signedIn($0.user.id) } ?? .signedOut
            guard next != account else { continue }  // just a refreshed token
            account = next
            username = nil
            drills = []
            unsaved = []
            loadedAt = nil
            preferences = Backend.storedPreferences
            preferencesFailed = false
            if case .signedIn(let user) = next {
                unsaved = UnsavedDrills.load(for: user).map(DrillResult.init)
                drills = unsaved.map(\.drill).sorted { $0.at < $1.at }
                Task { await load() }
                Task { await saveUnsaved() }
            } else {
                Reminder.cancel()
            }
        }
    }

    func load() async {
        guard case .signedIn(let user) = account else { return }
        if loadedAt == nil { loading = .loading }
        async let name = try? Backend.username(for: user)
        async let latest = try? Backend.preferences()
        do {
            let fetched = try await Backend.drills(for: user)
            guard account == .signedIn(user) else { return }
            // Keep drills the database doesn't have yet
            let ids = Set(fetched.map(\.id))
            drills = (fetched + drills.filter { !ids.contains($0.id) }).sorted { $0.at < $1.at }
            loading = .loaded
            loadedAt = .now
        } catch {
            guard account == .signedIn(user) else { return }
            if loadedAt == nil { loading = .failed }
        }
        if let name = await name, account == .signedIn(user) { username = name }
        if let latest = await latest, account == .signedIn(user) { preferences = latest }
        updateReminder()
    }

    /// Picks up drills played elsewhere, and saves any that are waiting.
    func becomeActive() async {
        guard case .signedIn = account else { return }
        await saveUnsaved()
        if loadedAt.map({ $0.timeIntervalSinceNow < -5 * 60 }) ?? (loading == .failed) {
            await load()
        } else {
            updateReminder()
        }
    }

    // MARK: Saving

    /// Keeps a drill that has just been played, and saves it.
    func finish(_ result: DrillResult) async {
        guard case .signedIn(let user) = account else { return }
        unsaved.append(result)
        UnsavedDrills.store(unsaved.map(\.finished), for: user)
        drills.append(result.drill)
        drills.sort { $0.at < $1.at }
        updateReminder()
        await save(result)
    }

    func save(_ result: DrillResult) async {
        guard case .signedIn(let user) = account else { return }
        result.status = .saving
        do {
            try await Backend.save(result.finished, user: user)
            result.status = .saved
            guard account == .signedIn(user) else { return }
            unsaved.removeAll { $0 === result }
            UnsavedDrills.store(unsaved.map(\.finished), for: user)
            // The connection is back, so the past drills can be read too
            if loading == .failed { await load() }
        } catch {
            result.status = .failed
        }
    }

    func saveUnsaved() async {
        for result in unsaved where result.status == .failed { await save(result) }
    }

    // MARK: Preferences

    func setGoal(_ goal: Int) async {
        let before = preferences.goal
        preferences.goal = goal
        preferencesFailed = false
        updateReminder()
        do {
            try await Backend.save(goal: goal)
        } catch {
            preferences.goal = before
            preferencesFailed = true
            updateReminder()
        }
    }

    func keep(_ drill: SavedDrill) async { await changeSaved { $0.keep(drill) } }
    func remove(_ drill: SavedDrill) async { await changeSaved { $0.remove(drill) } }

    private func changeSaved(_ change: (inout Preferences) -> Void) async {
        let before = preferences.saved
        change(&preferences)
        preferencesFailed = false
        do {
            // Applied to the latest list, which may have changed on another device
            var latest = try await Backend.preferences()
            change(&latest)
            try await Backend.save(latest.saved)
            preferences.saved = latest.saved
        } catch {
            preferences.saved = before
            preferencesFailed = true
        }
    }

    func updateReminder() {
        Reminder.schedule(goal: preferences.goal, secondsToday: secondsToday(drills))
    }

    // MARK: Account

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
