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

    private let start = ContinuousClock.now
    private var shownAt: ContinuousClock.Instant

    init?(settings: GameSettings) {
        guard let first = Problem.random(for: settings) else { return nil }
        self.settings = settings
        problem = first
        shownAt = start
    }

    var end: ContinuousClock.Instant { start + .seconds(settings.duration) }
    var elapsed: Double {
        min(Double(settings.duration), (ContinuousClock.now - start) / .seconds(1))
    }

    /// Adds a digit, and moves on as soon as the answer is right.
    func type(_ digit: Int) {
        guard input.count < 7 else { return }
        input += String(digit)
        let now = ContinuousClock.now
        guard Int(input) == problem.answer, now < end else { return }
        answers.append(Answer(problem: problem, ms: Int((now - shownAt) / .milliseconds(1))))
        shownAt = now
        input = ""
        if let next = Problem.random(for: settings) { problem = next }
    }

    func delete() { input = String(input.dropLast()) }
    func clear() { input = "" }

    var result: DrillResult {
        DrillResult(settings: settings, startedAt: startedAt, answers: answers)
    }
}
