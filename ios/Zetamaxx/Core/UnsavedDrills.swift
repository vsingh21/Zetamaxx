import Foundation

/// A finished drill with everything needed to save it.
struct FinishedDrill: Codable, Sendable {
    let settings: GameSettings
    let drill: Drill
    /// Kept between tries, so a retry can't store rows twice.
    let answerIDs: [UUID]
}

/// Drills kept on the phone until the database has them, so closing the app
/// or losing the connection doesn't lose a result. Without an account (a nil
/// user) this is the only place they are kept.
enum UnsavedDrills {
    private static func file(for user: UUID?) -> URL {
        URL.applicationSupportDirectory
            .appending(path: "unsaved-\(user?.uuidString ?? "guest").json")
    }

    static func load(for user: UUID?) -> [FinishedDrill] {
        guard let data = try? Data(contentsOf: file(for: user)) else { return [] }
        return (try? JSONDecoder().decode([FinishedDrill].self, from: data)) ?? []
    }

    /// False when they couldn't be written.
    @discardableResult
    static func store(_ drills: [FinishedDrill], for user: UUID?) -> Bool {
        let file = file(for: user)
        guard !drills.isEmpty else {
            try? FileManager.default.removeItem(at: file)
            return true
        }
        try? FileManager.default.createDirectory(
            at: .applicationSupportDirectory, withIntermediateDirectories: true)
        do {
            try JSONEncoder().encode(drills).write(to: file, options: .atomic)
            return true
        } catch {
            return false
        }
    }
}
