import Foundation
import Testing

@testable import Zetamaxx

private func answer(_ op: MathOperation, _ a: Int, _ b: Int, _ sec: Double) -> Answer {
    Answer(problem: Problem(operation: op, operand1: a, operand2: b, answer: 0), ms: Int(sec * 1000))
}

private func drill(
    _ score: Int, _ settings: GameSettings = Preset.all[4].settings, day: Int = 1,
    answers: [Answer] = []
) -> Drill {
    Drill(
        id: UUID(), at: Date(timeIntervalSince1970: Double(day) * 86400 + 43200), settings: settings,
        duration: settings.duration, score: score, answers: answers)
}

struct GameTests {
    @Test func problemsStayInRangeAndAreCorrect() throws {
        for preset in Preset.all {
            for _ in 0..<500 {
                let p = try #require(Problem.random(for: preset.settings))
                let c = try #require(preset.settings.operations[p.operation])
                #expect(c.enabled)
                switch p.operation {
                case .addition: #expect(p.operand1 + p.operand2 == p.answer)
                case .subtraction: #expect(p.operand1 - p.operand2 == p.answer)
                case .multiplication: #expect(p.operand1 * p.operand2 == p.answer)
                case .division:
                    #expect(p.operand2 * p.answer == p.operand1)
                    #expect(c.min1...c.max1 ~= p.operand2 && c.min2...c.max2 ~= p.answer)
                }
            }
        }
    }

    @Test func handlesReversedRangesAndNoOperations() {
        var s = Preset.all[0].settings
        for op in MathOperation.allCases { s.operations[op]?.min1 = 500 }
        #expect(Problem.random(for: s) != nil)
        for op in MathOperation.allCases { s.operations[op]?.enabled = false }
        #expect(Problem.random(for: s) == nil)
    }

    @Test func recognisesPresetsFromTheirSettings() {
        for preset in Preset.all {
            var s = preset.settings
            s.preset = "custom"
            s.resolvePreset()
            #expect(s.preset == preset.id)
            s.duration += 1
            s.resolvePreset()
            #expect(s.preset == "custom")
        }
    }

    @MainActor @Test func gameCountsOnlyCorrectAnswers() throws {
        let game = try #require(DrillGame(settings: Preset.all[0].settings))
        for expected in 1...20 {
            let digits = String(game.problem.answer).compactMap(\.wholeNumberValue)
            digits.forEach(game.type)
            #expect(game.answers.count == expected)
            #expect(game.input.isEmpty)
        }
        game.type(0)
        game.delete()
        #expect(game.input.isEmpty && game.answers.count == 20)
    }
}

struct StorageTests {
    // As the website writes them, including a field it no longer uses
    private let webSettings = """
        {"duration":30,"preset":"speed","showTimerBar":true,"operations":{
        "addition":{"enabled":true,"min1":2,"max1":50,"min2":2,"max2":50},
        "subtraction":{"enabled":true,"min1":2,"max1":50,"min2":2,"max2":50},
        "multiplication":{"enabled":true,"min1":2,"max1":12,"min2":2,"max2":12},
        "division":{"enabled":true,"min1":2,"max1":12,"min2":2,"max2":12}}}
        """

    @Test func readsAndWritesTheWebsitesSettings() throws {
        let decoded = try JSONDecoder().decode(GameSettings.self, from: Data(webSettings.utf8))
        #expect(decoded == Preset.all[4].settings)
        let written = try JSONSerialization.jsonObject(with: JSONEncoder().encode(decoded))
        let operations = (written as? [String: Any])?["operations"] as? [String: [String: Any]]
        #expect(operations?["division"]?["max2"] as? Int == 12)
    }

    @Test func keepsDrillsWithUnreadableSettings() throws {
        let row = """
            {"id":"11111111-1111-4111-8111-111111111111","started_at":"2026-01-02T03:04:05+00:00",
            "duration_seconds":60,"total_correct":7,"settings":{}}
            """
        let session = try JSONDecoder().decode(Backend.SessionRow.self, from: Data(row.utf8))
        let drills = Backend.join([session], [])
        #expect(drills.first?.score == 7 && drills.first?.preset == "custom")
    }

    @Test func readsPostgresDates() {
        let whole = Date(timeIntervalSince1970: 1_767_323_045)
        #expect(Backend.date(from: "2026-01-02T03:04:05+00:00") == whole)
        #expect(Backend.date(from: "2026-01-02T03:04:05Z") == whole)
        for text in ["2026-01-02T03:04:05.5+00:00", "2026-01-02T03:04:05.500000+00:00"] {
            #expect(Backend.date(from: text) == whole.addingTimeInterval(0.5))
        }
        #expect(Backend.date(from: "nonsense") == nil)
        #expect(Backend.date(from: Backend.timestamp(whole)) == whole)
    }
}

struct InsightsTests {
    @Test func summarisesRecentForm() throws {
        let s = try #require(DrillSummary([10, 10, 10, 10, 10, 12, 12, 12, 12, 12].map { drill($0) }))
        #expect(s.recentAvg == 12 && s.best == 12 && s.changePct == 20 && !s.perMinute)
        #expect(s.trend(limit: 3).map(\.average) == [11.2, 11.6, 12])
        #expect(DrillSummary([]) == nil)
    }

    @Test func mixedLengthsArePerMinute() throws {
        let s = try #require(DrillSummary([drill(20), drill(60, Preset.all[0].settings)]))
        #expect(s.perMinute && s.best == 40 && s.recentAvg == 35)
    }

    @Test func comparesWithEarlierDrills() {
        let c = Comparison(score: 19, duration: 30, previous: [drill(18), drill(14)])
        #expect(c.headline == "3 above your average of 16 for the last 2 drills.")
        #expect(c.detail == "A new best. The old one was 18.")
        #expect(Comparison(score: 5, duration: 60, previous: []).headline == "5 correct in 1 minute.")
    }

    @Test func timesTableIgnoresFactorOrder() {
        let d = drill(3, answers: [
            answer(.multiplication, 7, 8, 2), answer(.multiplication, 8, 7, 4),
            answer(.multiplication, 7, 84, 9), answer(.addition, 7, 8, 9),
        ])
        #expect(timesTable([d]) == [Fact(a: 8, b: 7): 3])
    }

    @Test func listsSlowRepeats() {
        let slow = Array(repeating: answer(.division, 84, 7, 6), count: 3)
        let fast = Array(repeating: answer(.addition, 2, 2, 1), count: 3)
        let once = [answer(.multiplication, 12, 92, 20)]
        #expect(
            slowestRepeats([drill(7, answers: slow + fast + once)])
                == [ProblemStat(text: "84 ÷ 7", avgSec: 6, count: 3)])
    }

    @Test func streakSurvivesNotHavingPlayedToday() throws {
        var utc = Calendar(identifier: .gregorian)
        utc.timeZone = try #require(TimeZone(identifier: "UTC"))
        let drills = [drill(1, day: 1), drill(1, day: 3), drill(1, day: 4)]
        func streak(on day: Int) -> Int {
            currentStreak(drills, now: Date(timeIntervalSince1970: Double(day) * 86400 + 3600), calendar: utc)
        }
        #expect(streak(on: 4) == 2)
        #expect(streak(on: 5) == 2)
        #expect(streak(on: 6) == 0)
    }
}
