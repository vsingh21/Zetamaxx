import Foundation

// Mirrors src/lib/insights.ts, so both apps show the same numbers.

extension Collection where Element == Double {
    var mean: Double { isEmpty ? 0 : reduce(0, +) / Double(count) }
}

extension Double {
    var rounded1: Double { (self * 10).rounded() / 10 }
    /// "45.2"
    var text1: String { String(format: "%.1f", self) }
    /// "45", or "45.2" when there is a fraction to show
    var short: String { rounded1 == rounded1.rounded() ? String(Int(rounded1)) : text1 }
}

/// Average of each value and up to four before it.
func rolling5(_ values: [Double]) -> [Double] {
    values.indices.map { values[Swift.max(0, $0 - 4)...$0].mean }
}

struct TrendPoint: Identifiable, Sendable {
    let id: Int  // position in the history
    let at: Date
    let value: Double
    let average: Double?  // rolling 5-drill average, nil for the first four
}

struct OperationSummary: Identifiable, Sendable {
    let operation: MathOperation
    let count: Int
    let avgSec: Double
    let trend: [Double]  // rolling average seconds, one per recent drill

    var id: MathOperation { operation }
}

/// How a set of drills has been going.
struct DrillSummary: Sendable {
    let drills: [Drill]
    /// True when scores are per minute, because drill lengths differ.
    let perMinute: Bool
    let best: Double
    let recentCount: Int  // drills in the recent average, up to five
    let recentAvg: Double
    let changePct: Double?  // against the five drills before those
    let firstTryPct: Int?  // right first time, in the last 10 that recorded it
    let problems: Int
    let operations: [OperationSummary]

    init?(_ drills: [Drill], mixed: Bool = false) {
        guard !drills.isEmpty else { return nil }
        // Raw scores can't be compared across drills of different lengths.
        let perMinute = mixed || Set(drills.map(\.duration)).count > 1
        let values = drills.map { perMinute ? $0.perMinute.rounded1 : Double($0.score) }
        let recent = values.suffix(5)
        let previous = values.dropLast(5).suffix(5)
        self.drills = drills
        self.perMinute = perMinute
        best = values.max() ?? 0
        recentCount = recent.count
        recentAvg = recent.mean.rounded1
        changePct =
            previous.count == 5 && previous.mean > 0
            ? ((recent.mean - previous.mean) / previous.mean * 100).rounded1 : nil

        firstTryPct = Self.firstTryPct(drills.filter { $0.missed != nil }.suffix(10))

        let answers = drills.flatMap(\.answers)
        problems = answers.count
        operations = MathOperation.allCases.compactMap { op in
            let secs = answers.seconds(for: op)
            guard !secs.isEmpty else { return nil }
            let perDrill = drills.suffix(30).compactMap { d -> Double? in
                let s = d.answers.seconds(for: op)
                return s.isEmpty ? nil : s.mean
            }
            return OperationSummary(
                operation: op, count: secs.count, avgSec: secs.mean.rounded1,
                trend: rolling5(perDrill))
        }
    }

    /// Share of answers right first time, from drills that recorded mistakes.
    static func firstTryPct(_ drills: some Sequence<Drill>) -> Int? {
        let tracked = drills.filter { $0.missed != nil && $0.score > 0 }
        guard !tracked.isEmpty else { return nil }
        let solved = tracked.reduce(0) { $0 + $1.score }
        let missed = tracked.reduce(0) { $0 + ($1.missed ?? 0) }
        return Int((Double(solved - missed) / Double(solved) * 100).rounded())
    }

    /// The last `limit` drills, with a rolling average over the full history.
    func trend(limit: Int) -> [TrendPoint] {
        let values = drills.map { perMinute ? $0.perMinute.rounded1 : Double($0.score) }
        let averages = rolling5(values)
        return drills.indices.suffix(limit).map { i in
            TrendPoint(
                id: i, at: drills[i].at, value: values[i],
                average: i >= 4 ? averages[i].rounded1 : nil)
        }
    }
}

extension [Answer] {
    func seconds(for op: MathOperation) -> [Double] {
        filter { $0.problem.operation == op }.map(\.sec)
    }
}

/// When each answer came in the best of these drills, to race against.
func bestPace(_ drills: [Drill]) -> [Double]? {
    // The latest of them, when several share the best score
    let best = drills.filter { $0.ordered && !$0.answers.isEmpty }
        .reduce(nil as Drill?) { best, next in
            if let best, best.score > next.score { best } else { next }
        }
    var end = 0.0
    return best?.answers.map { answer in
        end += answer.sec
        return end
    }
}

/// How a new score sits against earlier drills with the same setup.
struct Comparison: Equatable {
    let headline: String
    let detail: String

    init(score: Int, duration: Int, previous: [Drill]) {
        guard let best = previous.map(\.score).max() else {
            headline = "\(score) correct in \(durationText(duration))."
            detail = ""
            return
        }
        let recent = previous.suffix(10)
        let usual = recent.map { Double($0.score) }.mean.rounded1
        let gap = (Double(score) - usual).rounded1
        let name =
            recent.count == 1
            ? "your last drill like this, \(usual.short)"
            : "your average of \(usual.short) for the last \(recent.count) drills"
        headline =
            gap == 0
            ? "Level with \(name)." : "\(abs(gap).short) \(gap > 0 ? "above" : "below") \(name)."
        detail =
            switch best - score {
            case ..<0: "A new best. The old one was \(best)."
            case 0: "Level with your best."
            case 1: "One short of your best, \(best)."
            default: "Your best is \(best)."
            }
    }
}

struct ProblemStat: Identifiable, Equatable, Sendable {
    let text: String
    let avgSec: Double
    let count: Int

    var id: String { text }
}

/// Problems seen repeatedly that take longer than the average repeat.
func slowestRepeats(_ drills: [Drill], minCount: Int = 3, limit: Int = 8) -> [ProblemStat] {
    let repeats = Dictionary(grouping: drills.flatMap(\.answers), by: \.problem.text)
        .filter { $0.value.count >= minCount }
        .map { text, answers in
            ProblemStat(text: text, avgSec: answers.map(\.sec).mean.rounded1, count: answers.count)
        }
    let average = repeats.map(\.avgSec).mean
    return Array(
        repeats.filter { $0.avgSec > average }
            .sorted { ($0.avgSec, $0.count, $1.text) > ($1.avgSec, $1.count, $0.text) }
            .prefix(limit))
}

/// Average seconds for each fact in the 2–12 tables. The larger factor comes
/// first, since 7 × 8 and 8 × 7 count as the same fact.
struct Fact: Hashable, Sendable {
    let a: Int
    let b: Int
}

func timesTable(_ drills: [Drill]) -> [Fact: Double] {
    var seconds: [Fact: [Double]] = [:]
    for answer in drills.flatMap(\.answers) where answer.problem.operation == .multiplication {
        let p = answer.problem
        let fact = Fact(a: max(p.operand1, p.operand2), b: min(p.operand1, p.operand2))
        guard fact.a <= 12, fact.b >= 2 else { continue }
        seconds[fact, default: []].append(answer.sec)
    }
    return seconds.mapValues { $0.mean.rounded1 }
}

/// Days in a row with a drill. Not having played yet today doesn't break it.
func currentStreak(_ drills: [Drill], now: Date = .now, calendar: Calendar = .current) -> Int {
    let days = Set(drills.map { calendar.startOfDay(for: $0.at) })
    var day = calendar.startOfDay(for: now)
    func back() { day = calendar.date(byAdding: .day, value: -1, to: day) ?? .distantPast }
    if !days.contains(day) { back() }
    var streak = 0
    while days.contains(day) {
        streak += 1
        back()
    }
    return streak
}

/// "30 seconds", "2 minutes"
func durationText(_ seconds: Int) -> String {
    guard seconds >= 60, seconds % 60 == 0 else { return "\(seconds) seconds" }
    return seconds == 60 ? "1 minute" : "\(seconds / 60) minutes"
}

/// "30 s", "2 min"
func shortDuration(_ seconds: Int) -> String {
    seconds >= 60 && seconds % 60 == 0 ? "\(seconds / 60) min" : "\(seconds) s"
}
