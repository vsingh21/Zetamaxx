import Foundation
import Supabase

// Mirrors src/lib/savedDrills.ts and src/hooks/usePreferences.ts. Both apps
// read and write these in the account's metadata, so names here must match.

/// A custom drill the user has named and kept.
struct SavedDrill: Hashable, Sendable {
    let name: String
    let settings: GameSettings

    var setup: String { Drill.setup(settings, settings.duration) }
}

/// A saved drill as it is stored. Metadata is sent along with every request,
/// so these are few and compact.
struct PackedDrill: Codable {
    let name: String
    let seconds: Int
    let focus: Bool?
    /// min1, max1, min2, max2 for each operation that is on.
    let ops: [String: [Int]]

    init(_ drill: SavedDrill) {
        name = drill.name
        seconds = drill.settings.duration
        focus = drill.settings.isFocused ? true : nil
        ops = drill.settings.operations.reduce(into: [:]) { ops, item in
            let c = item.value
            if c.enabled { ops[item.key.rawValue] = [c.min1, c.max1, c.min2, c.max2] }
        }
    }

    /// Nil when it doesn't make sense as a drill.
    var drill: SavedDrill? {
        guard !name.isEmpty, seconds > 0 else { return nil }
        var settings = Preset.all[0].settings
        settings.duration = seconds
        settings.focus = focus == true ? true : nil
        for op in MathOperation.allCases {
            if let r = ops[op.rawValue], r.count == 4 {
                settings.operations[op] = OperationConfig(
                    enabled: true, min1: r[0], max1: r[1], min2: r[2], max2: r[3])
            } else {
                settings.operations[op]?.enabled = false
            }
        }
        guard !settings.enabled.isEmpty else { return nil }
        settings.resolvePreset()
        return SavedDrill(name: name, settings: settings)
    }
}

struct Preferences: Equatable, Sendable {
    static let goals = [0, 2, 5, 10, 15, 20, 30]  // minutes a day, 0 = no goal
    static let defaultGoal = 5
    static let maxSaved = 8
    static let maxName = 24

    var goal = defaultGoal
    var saved: [SavedDrill] = []

    init() {}

    init(metadata: [String: AnyJSON]) {
        if case .integer(let goal) = metadata["daily_goal"], Self.goals.contains(goal) {
            self.goal = goal
        }
        if case .array(let list) = metadata["saved_drills"] {
            saved = Array(
                list.compactMap { (try? $0.decode(as: PackedDrill.self))?.drill }
                    .prefix(Self.maxSaved))
        }
    }

    // MARK: Without an account

    private static let goalKey = "guestGoal"
    private static let savedKey = "guestSavedDrills"

    /// The preferences of someone playing without an account.
    static var guest: Preferences {
        get {
            var preferences = Preferences()
            let defaults = UserDefaults.standard
            if let goal = defaults.object(forKey: goalKey) as? Int, goals.contains(goal) {
                preferences.goal = goal
            }
            if let data = defaults.data(forKey: savedKey),
                let packed = try? JSONDecoder().decode([PackedDrill].self, from: data)
            {
                preferences.saved = packed.compactMap(\.drill)
            }
            return preferences
        }
        set {
            UserDefaults.standard.set(newValue.goal, forKey: goalKey)
            UserDefaults.standard.set(
                try? JSONEncoder().encode(newValue.saved.map(PackedDrill.init)), forKey: savedKey)
        }
    }

    /// Adds a drill, or renames it if the same setup is already there.
    mutating func keep(_ drill: SavedDrill) {
        if let index = saved.firstIndex(where: { $0.setup == drill.setup }) {
            saved[index] = drill
        } else {
            saved.append(drill)
        }
    }

    mutating func remove(_ drill: SavedDrill) {
        saved.removeAll { $0.setup == drill.setup }
    }

    /// What the user calls a drill, or its preset's name.
    func name(for settings: GameSettings?) -> String {
        guard let settings else { return Preset.label(for: "custom") }
        let setup = Drill.setup(settings, settings.duration)
        return saved.first { $0.setup == setup }?.name ?? Preset.label(for: settings.preset)
    }
}
