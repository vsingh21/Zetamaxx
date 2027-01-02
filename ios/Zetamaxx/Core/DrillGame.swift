import Foundation
import Observation

/// A drill in progress. The clock reads real time, so a slow frame or a trip
/// to another app can't stretch it.
@MainActor @Observable
final class DrillGame: Identifiable {
    let settings: GameSettings
    let startedAt = Date.now
    private(set) var problem: Problem
    private(set) var answers: [Answer] = []
    private(set) var input = ""
    /// What was typed first for this problem, if that was wrong.
    private(set) var missedAs: Int?

    private let nextProblem: () -> Problem?
    private let pace: [Double]?
    private let start = ContinuousClock.now
    private var shownAt: ContinuousClock.Instant

    /// `drills` are the ones played before, which shape a focused drill and
    /// include the best score to race.
    init?(settings: GameSettings, drills: [Drill] = []) {
        let next = problemSource(for: settings, drills: drills)
        guard let first = next() else { return nil }
        self.settings = settings
        nextProblem = next
        let setup = Drill.setup(settings, settings.duration)
        pace = bestPace(drills.filter { $0.setup == setup })
        problem = first
        shownAt = start
    }

    var end: ContinuousClock.Instant { start + .seconds(settings.duration) }
    var elapsed: Double {
        min(Double(settings.duration), (ContinuousClock.now - start) / .seconds(1))
    }

    /// How many more answers than your best drill had by now.
    var ahead: Int? {
        pace.map { pace in
            let now = elapsed
            return answers.count - pace.count { $0 <= now }
        }
    }

    /// As long as the answer, but not it.
    var isWrong: Bool { input.count >= String(problem.answer).count }

    /// Adds a digit, and moves on as soon as the answer is right.
    func type(_ digit: Int) {
        guard input.count < 9 else { return }
        input += String(digit)
        let now = ContinuousClock.now
        guard Int(input) == problem.answer else {
            // Only the first try counts
            if missedAs == nil, isWrong { missedAs = Int(input) }
            return
        }
        guard now < end else { return }
        answers.append(
            Answer(
                problem: problem, ms: Int((now - shownAt) / .milliseconds(1)), missedAs: missedAs))
        shownAt = now
        input = ""
        missedAs = nil
        if let next = nextProblem() { problem = next }
    }

    func delete() { input = String(input.dropLast()) }
    func clear() { input = "" }

    var result: DrillResult {
        DrillResult(settings: settings, startedAt: startedAt, answers: answers)
    }
}
