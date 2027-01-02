import Foundation

// Mirrors src/lib/gameLogic.ts. Settings are stored as JSON and shared with
// the website, so names here must match it.

enum MathOperation: String, Codable, CodingKeyRepresentable, CaseIterable, Identifiable, Sendable {
    case addition, subtraction, multiplication, division

    var id: Self { self }
    var label: String { rawValue.capitalized }
    var symbol: String {
        switch self {
        case .addition: "+"
        case .subtraction: "−"
        case .multiplication: "×"
        case .division: "÷"
        }
    }
}

struct OperationConfig: Codable, Hashable, Sendable {
    var enabled: Bool
    var min1: Int
    var max1: Int
    var min2: Int
    var max2: Int
}

struct GameSettings: Codable, Hashable, Sendable {
    var duration: Int  // seconds
    var preset: String  // preset id, or "custom"
    var operations: [MathOperation: OperationConfig]
    /// Gives more of the problems this person is slow at. Nil is the same as false.
    var focus: Bool?

    static let durations = [30, 60, 90, 120, 180, 300]

    var enabled: [MathOperation] {
        MathOperation.allCases.filter { operations[$0]?.enabled == true }
    }

    var isFocused: Bool { focus == true }

    var symbols: String { enabled.map(\.symbol).joined(separator: " ") }

    /// Renames the settings to the preset they match exactly, or "custom".
    mutating func resolvePreset() {
        preset =
            Preset.all.first {
                $0.settings.duration == duration && $0.settings.operations == operations
                    && $0.settings.isFocused == isFocused
            }?.id ?? "custom"
    }
}

struct Preset: Identifiable, Sendable {
    let id: String
    let label: String
    let settings: GameSettings

    /// Addition and subtraction share one set of ranges, multiplication and
    /// division the other.
    private init(
        _ id: String, _ label: String, seconds: Int,
        sums: (ClosedRange<Int>, ClosedRange<Int>), sumsOn: Bool = true,
        products: (ClosedRange<Int>, ClosedRange<Int>), productsOn: Bool = true,
        focus: Bool? = nil
    ) {
        func config(_ r: (ClosedRange<Int>, ClosedRange<Int>), _ on: Bool) -> OperationConfig {
            OperationConfig(
                enabled: on, min1: r.0.lowerBound, max1: r.0.upperBound,
                min2: r.1.lowerBound, max2: r.1.upperBound)
        }
        self.id = id
        self.label = label
        settings = GameSettings(
            duration: seconds, preset: id,
            operations: [
                .addition: config(sums, sumsOn), .subtraction: config(sums, sumsOn),
                .multiplication: config(products, productsOn),
                .division: config(products, productsOn),
            ],
            focus: focus)
    }

    static let all = [
        Preset("default", "Default", seconds: 120, sums: (2...100, 2...100), products: (2...12, 2...100)),
        Preset(
            "easy", "Basics", seconds: 60, sums: (1...20, 1...20), products: (2...10, 2...10),
            productsOn: false),
        Preset("hard", "Large Numbers", seconds: 60, sums: (10...999, 10...999), products: (2...25, 2...25)),
        Preset(
            "times_tables", "Tables Drill", seconds: 120, sums: (2...12, 2...12), sumsOn: false,
            products: (2...12, 2...12)),
        Preset("speed", "Blitz", seconds: 30, sums: (2...50, 2...50), products: (2...12, 2...12)),
        focus,
    ]

    /// The default drill, with more of what you're slow at.
    static let focus = Preset(
        "focus", "Weak Spots", seconds: 120, sums: (2...100, 2...100), products: (2...12, 2...100),
        focus: true)

    static func label(for id: String) -> String {
        all.first { $0.id == id }?.label ?? "Custom"
    }
}

struct Problem: Codable, Hashable, Sendable {
    let operation: MathOperation
    let operand1: Int
    let operand2: Int
    let answer: Int

    var text: String { "\(operand1) \(operation.symbol) \(operand2)" }

    /// Nil when every operation is off.
    static func random(for settings: GameSettings) -> Problem? {
        settings.enabled.randomElement().flatMap { random($0, for: settings) }
    }

    static func random(_ op: MathOperation, for settings: GameSettings) -> Problem? {
        guard let c = settings.operations[op] else { return nil }
        // Ranges can be typed in either order
        let a = Int.random(in: min(c.min1, c.max1)...max(c.min1, c.max1))
        let b = Int.random(in: min(c.min2, c.max2)...max(c.min2, c.max2))
        return switch op {
        case .addition: Problem(operation: op, operand1: a, operand2: b, answer: a + b)
        case .subtraction: Problem(operation: op, operand1: a + b, operand2: b, answer: a)
        case .multiplication: Problem(operation: op, operand1: a, operand2: b, answer: a * b)
        case .division: Problem(operation: op, operand1: a * b, operand2: a, answer: b)
        }
    }
}

/// One solved problem and how long it took.
struct Answer: Codable, Hashable, Sendable {
    let problem: Problem
    let ms: Int
    /// What was typed first, if that was wrong.
    var missedAs: Int?

    var sec: Double { Double(ms) / 1000 }
}

struct Drill: Codable, Identifiable, Sendable {
    let id: UUID
    let at: Date
    let settings: GameSettings?
    let duration: Int  // seconds
    let score: Int
    let answers: [Answer]
    /// False for older drills, which were saved without their answer order.
    var ordered = true
    /// Answers not right first time. Nil for drills that didn't record them.
    var missed: Int?

    var preset: String { settings?.preset ?? "custom" }
    var perMinute: Double { duration > 0 ? Double(score) / Double(duration) * 60 : 0 }

    /// Equal for drills with the same length, operations, number ranges and mix.
    var setup: String { Self.setup(settings, duration) }

    static func setup(_ settings: GameSettings?, _ duration: Int) -> String {
        let ops = (settings?.enabled ?? []).compactMap { op in
            settings?.operations[op].map { "\(op):\($0.min1)-\($0.max1),\($0.min2)-\($0.max2)" }
        }
        return (["\(duration)"] + ops + (settings?.isFocused == true ? ["focus"] : []))
            .joined(separator: "|")
    }
}
