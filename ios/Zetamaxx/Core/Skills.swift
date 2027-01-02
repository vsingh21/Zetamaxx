import Foundation

// Mirrors src/lib/skills.ts, so a focused drill feels the same in both apps.

struct Skill: Hashable, Sendable {
    let id: String
    let label: String
    /// Problems of the same operation and size, which this is compared with.
    let group: String
}

/// Whether adding these carries from any column into the next.
private func carries(_ a: Int, _ b: Int) -> Bool {
    var (a, b) = (a, b)
    while a > 0, b > 0 {
        if a % 10 + b % 10 > 9 { return true }
        a /= 10
        b /= 10
    }
    return false
}

extension Problem {
    /// The one thing that makes a problem easy or hard, as far as we can tell.
    var skill: Skill {
        switch operation {
        case .addition, .subtraction:
            let adding = operation == .addition
            // A subtraction borrows exactly where adding it back would carry.
            let first = adding ? operand1 : answer
            let large = max(first, operand2) > 100
            let carry = carries(first, operand2)
            let name = large ? "Large \(operation.rawValue)" : operation.label
            let group = operation.rawValue + (large ? ":large" : "")
            return Skill(
                id: "\(group):\(carry ? "carry" : "plain")",
                label: "\(name) \(carry ? "with" : "without") \(adding ? "carrying" : "borrowing")",
                group: group)
        case .multiplication, .division:
            let multiplying = operation == .multiplication
            let a = multiplying ? operand1 : operand2
            let b = multiplying ? operand2 : answer
            let large = max(a, b) > 12
            let group = operation.rawValue + (large ? ":large" : "")
            // 7 × 8 and 8 × 7 are the same fact, but 56 ÷ 7 and 56 ÷ 8 aren't.
            let by = multiplying ? min(a, b) : a
            if by > 12 {
                return Skill(
                    id: "\(group):13+",
                    label: multiplying ? "Two numbers over 12 multiplied" : "Division by 13 or more",
                    group: group)
            }
            let label =
                large
                ? "Bigger numbers \(operation.symbol) \(by)"
                : multiplying ? "\(by) times table" : "Division by \(by)"
            return Skill(id: "\(group):\(by)", label: label, group: group)
        }
    }

    /// The same for 7 × 8 and 8 × 7.
    fileprivate var fact: String {
        operation == .multiplication
            ? "\(min(operand1, operand2)) \(operation.symbol) \(max(operand1, operand2))" : text
    }
}

private let recentDrills = 100
/// One long pause shouldn't make a fact look hard.
private let longest = 3.0  // times the group's average

/// How slow someone is at a problem, as a multiple of their own average for
/// that operation and size. 1 when nothing is known.
struct SlownessModel {
    private struct Tally {
        var count = 0.0
        var sec = 0.0
        var mean: Double { sec / count }

        mutating func add(_ sec: Double) {
            count += 1
            self.sec += sec
        }
        /// Averages these, leaning on `expected` until there are enough answers.
        static func estimate(_ tally: Tally?, expected: Double, trust: Double) -> Double {
            ((tally?.sec ?? 0) + expected * trust) / ((tally?.count ?? 0) + trust)
        }
    }

    /// A wrong first answer counts as this much slower.
    private static let missCost = 1.5
    private var groups: [String: Tally] = [:]
    private var skills: [String: Tally] = [:]
    private var facts: [String: Tally] = [:]

    init(_ drills: [Drill]) {
        let answers = drills.suffix(recentDrills).flatMap(\.answers).map { ($0, $0.problem.skill) }
        var raw: [String: Tally] = [:]
        for (answer, skill) in answers { raw[skill.group, default: Tally()].add(answer.sec) }
        for (answer, skill) in answers {
            let most = (raw[skill.group]?.mean ?? answer.sec) * longest
            let sec = min(answer.sec, most) * (answer.missedAs == nil ? 1 : Self.missCost)
            groups[skill.group, default: Tally()].add(sec)
            skills[skill.id, default: Tally()].add(sec)
            facts[answer.problem.fact, default: Tally()].add(sec)
        }
    }

    func slowness(of problem: Problem) -> Double {
        let skill = problem.skill
        guard let usual = groups[skill.group]?.mean, usual > 0 else { return 1 }
        let forSkill = Tally.estimate(skills[skill.id], expected: usual, trust: 5)
        return Tally.estimate(facts[problem.fact], expected: forSkill, trust: 2) / usual
    }
}

/// Deals a drill's problems, or nil when every operation is off. A focused
/// drill keeps the same balance of operations, and within each one favours
/// what has been slow or missed.
func problemSource(for settings: GameSettings, drills: [Drill]) -> () -> Problem? {
    guard settings.isFocused else { return { Problem.random(for: settings) } }

    let model = SlownessModel(drills)
    var recent: [String] = []
    return {
        guard let first = Problem.random(for: settings) else { return nil }
        let drawn =
            [first] + (1..<12).compactMap { _ in Problem.random(first.operation, for: settings) }
        let fresh = drawn.filter { !recent.contains($0.fact) }
        let choices = fresh.isEmpty ? drawn : fresh

        // Cubed, so something 1.5 times slower comes up over 3 times as often
        let weights = choices.map { pow(min(3, max(0.3, model.slowness(of: $0))), 3) }
        var left = Double.random(in: 0..<1) * weights.reduce(0, +)
        let index = weights.firstIndex { weight in
            left -= weight
            return left < 0
        }
        let picked = choices[index ?? 0]
        recent = (recent + [picked.fact]).suffix(3)  // problems before one can come back
        return picked
    }
}

/// A kind of problem that is slower than others like it.
struct WeakSpot: Identifiable, Equatable, Sendable {
    let id: String
    let label: String
    let example: String
    let avgSec: Double
    let usualSec: Double  // for all problems of this operation and size
    let missedPct: Int?
}

/// Kinds of problem slower than the usual for their operation, worst first.
func weakSpots(_ drills: [Drill], limit: Int = 6) -> [WeakSpot] {
    struct Seen {
        var answers: [Answer] = []
        var tracked = 0
        var missed = 0
    }
    var groups: [String: [Double]] = [:]
    var skills: [Skill: Seen] = [:]
    for drill in drills.suffix(recentDrills) {
        for answer in drill.answers {
            let skill = answer.problem.skill
            groups[skill.group, default: []].append(answer.sec)
            skills[skill, default: Seen()].answers.append(answer)
            if drill.missed != nil { skills[skill]?.tracked += 1 }
            if answer.missedAs != nil { skills[skill]?.missed += 1 }
        }
    }
    let usual = groups.mapValues(\.mean)

    return
        skills
        .compactMap { skill, seen -> (spot: WeakSpot, ratio: Double)? in
            guard seen.answers.count >= 5, let usual = usual[skill.group], usual > 0,
                let slowest = seen.answers.max(by: { $0.ms < $1.ms })
            else { return nil }
            let avg = seen.answers.map { min($0.sec, usual * longest) }.mean
            let spot = WeakSpot(
                id: skill.id, label: skill.label, example: slowest.problem.text,
                avgSec: avg.rounded1, usualSec: usual.rounded1,
                missedPct: seen.tracked > 0
                    ? Int((Double(seen.missed) / Double(seen.tracked) * 100).rounded()) : nil)
            return (spot, avg / usual)
        }
        // Far enough apart to show once both are rounded
        .filter { $0.ratio > 1.05 && $0.spot.avgSec > $0.spot.usualSec }
        .sorted { ($0.ratio, $1.spot.id) > ($1.ratio, $0.spot.id) }
        .prefix(limit)
        .map(\.spot)
}
