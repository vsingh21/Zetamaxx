import Foundation
import Supabase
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

private func solved(
    _ op: MathOperation, _ a: Int, _ b: Int, _ sec: Double = 2, missedAs: Int? = nil
) -> Answer {
    let result =
        switch op {
        case .addition: a + b
        case .subtraction: a - b
        case .multiplication: a * b
        case .division: a / b
        }
    return Answer(
        problem: Problem(operation: op, operand1: a, operand2: b, answer: result),
        ms: Int(sec * 1000), missedAs: missedAs)
}

struct SkillTests {
    private func label(_ op: MathOperation, _ a: Int, _ b: Int) -> String {
        solved(op, a, b).problem.skill.label
    }

    // The same cases as src/lib/skills.test.ts
    @Test func namesWhatMakesAProblemHard() {
        #expect(label(.addition, 27, 15) == "Addition with carrying")
        #expect(label(.addition, 21, 15) == "Addition without carrying")
        #expect(label(.addition, 95, 5) == "Addition with carrying")
        #expect(label(.subtraction, 42, 15) == "Subtraction with borrowing")
        #expect(label(.subtraction, 47, 15) == "Subtraction without borrowing")
        #expect(label(.addition, 640, 15) == "Large addition without carrying")
        #expect(label(.multiplication, 7, 8) == "7 times table")
        #expect(label(.multiplication, 8, 7) == "7 times table")
        #expect(label(.multiplication, 7, 84) == "Bigger numbers × 7")
        #expect(label(.multiplication, 14, 18) == "Two numbers over 12 multiplied")
        #expect(label(.division, 56, 7) == "Division by 7")
        #expect(label(.division, 588, 7) == "Bigger numbers ÷ 7")
        #expect(label(.division, 60, 15) == "Division by 13 or more")
    }

    @Test func slownessComparesWithProblemsOfTheSameKind() {
        let model = SlownessModel([
            drill(40, answers: Array(repeating: solved(.multiplication, 3, 4, 1), count: 20)
                + Array(repeating: solved(.multiplication, 7, 8, 3), count: 20))
        ])
        func slowness(_ a: Int, _ b: Int) -> Double {
            model.slowness(of: solved(.multiplication, a, b).problem)
        }
        #expect(slowness(7, 8) > 1.3 && slowness(7, 8) == slowness(8, 7))
        #expect(slowness(3, 4) < 0.7)
        #expect(slowness(7, 9) > 1.2)  // never seen, but the same table
        #expect(model.slowness(of: solved(.addition, 1, 2).problem) == 1)
    }

    @Test func focusedDrillsDealMoreOfWhatIsSlow() {
        let tables = Preset.all[3].settings
        var focused = tables
        focused.focus = true
        let history = (2...12).flatMap { a in
            Array(repeating: solved(.multiplication, a, 12, a == 7 ? 6 : 2), count: 10)
        }
        func sevens(_ settings: GameSettings) -> Double {
            let next = problemSource(for: settings, drills: [drill(110, answers: history)])
            let dealt = (0..<4000).compactMap { _ in next() }.filter { $0.operation == .multiplication }
            #expect(1700...2300 ~= dealt.count)
            return Double(dealt.count { min($0.operand1, $0.operand2) == 7 }) / Double(dealt.count)
        }
        #expect(sevens(focused) > sevens(tables) * 2)
    }

    @Test func listsWeakSpots() throws {
        let answers =
            Array(repeating: solved(.multiplication, 7, 8, 4), count: 9)
            + [solved(.multiplication, 7, 9, 5, missedAs: 64)]
            + Array(repeating: solved(.multiplication, 3, 4, 2), count: 30)
            + Array(repeating: solved(.multiplication, 6, 6, 9), count: 4)
        var played = drill(44, answers: answers)
        played.missed = 1
        let spots = weakSpots([played])
        #expect(spots.map(\.label) == ["7 times table"])
        let spot = try #require(spots.first)
        #expect(spot.example == "7 × 9" && spot.avgSec == 4.1 && spot.missedPct == 10)
        #expect(weakSpots([]).isEmpty)
    }
}

struct ActivityTests {
    private func utc() throws -> Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = try #require(TimeZone(identifier: "UTC"))
        return calendar
    }

    @Test func countsDaysAndStreaks() throws {
        let calendar = try utc()
        let drills = [1, 3, 4, 4, 5, 9].map { drill(1, day: $0) }
        let now = Date(timeIntervalSince1970: 4 * 86400 + 80000)
        #expect(longestStreak(drills, calendar: calendar) == 3)
        #expect(longestStreak([], calendar: calendar) == 0)
        #expect(secondsToday(drills, now: now, calendar: calendar) == 60)
    }

    @Test func calendarEndsWithThisWeek() throws {
        let calendar = try utc()
        let now = Date(timeIntervalSince1970: 6 * 86400 + 50000)  // Wednesday, January 7, 1970
        let weeks = practiceCalendar(
            [drill(1, day: 6), drill(1, day: 6)], weeks: 2, now: now, calendar: calendar)
        #expect(weeks.map(\.count) == [7, 7])
        #expect(weeks[1][3].drills == 2 && weeks[1][3].seconds == 60 && !weeks[1][3].isFuture)
        #expect(weeks[1][4...].map(\.isFuture) == [true, true, true])
    }

    @Test func levelsFollowTheGoal() {
        #expect([0, 60, 300, 600, 1200].map { activityLevel(seconds: $0, goal: 10) } == [0, 1, 2, 3, 4])
        #expect(activityLevel(seconds: 300, goal: 0) == 3)
    }

    @Test func remindersSkipADayThatIsDone() throws {
        let calendar = try utc()
        let noon = Date(timeIntervalSince1970: 43200)
        func times(_ minutes: Int, done: Bool) -> [Date] {
            Reminder.times(minutes: minutes, doneToday: done, now: noon, calendar: calendar)
        }
        #expect(times(18 * 60, done: false).first == Date(timeIntervalSince1970: 64800))
        #expect(times(18 * 60, done: false).count == 7)
        #expect(times(18 * 60, done: true).first == Date(timeIntervalSince1970: 64800 + 86400))
        #expect(times(9 * 60, done: false).count == 6)  // this morning has passed
    }
}

struct PreferencesTests {
    // As the website stores it
    private let stored = """
        {"daily_goal":10,"saved_drills":[
        {"name":"Long division","seconds":90,"focus":true,"ops":{"division":[3,9,20,300]}},
        {"name":"No problems","seconds":60,"ops":{}}, null, {"name":5}]}
        """

    @Test func readsAndWritesTheWebsitesFormat() throws {
        let metadata = try JSONDecoder().decode([String: AnyJSON].self, from: Data(stored.utf8))
        let read = Preferences(metadata: metadata)
        #expect(read.goal == 10 && read.saved.map(\.name) == ["Long division"])
        let saved = try #require(read.saved.first)
        #expect(saved.settings.enabled == [.division] && saved.settings.isFocused)
        #expect(saved.setup == "90|division:3-9,20-300|focus")
        #expect(saved.settings.preset == "custom")

        let packed = try JSONSerialization.jsonObject(with: JSONEncoder().encode(PackedDrill(saved)))
        let expected: [String: Any] = [
            "name": "Long division", "seconds": 90, "focus": true, "ops": ["division": [3, 9, 20, 300]],
        ]
        #expect(NSDictionary(dictionary: expected).isEqual(packed))
        #expect(Preferences(metadata: [:]) == Preferences())
    }

    @Test func keepsOneNamePerSetup() {
        var preferences = Preferences()
        let settings = Preset.all[0].settings
        preferences.keep(SavedDrill(name: "First", settings: settings))
        preferences.keep(SavedDrill(name: "Second", settings: settings))
        #expect(preferences.saved.map(\.name) == ["Second"])
        #expect(preferences.name(for: settings) == "Second")
        #expect(preferences.name(for: Preset.all[4].settings) == "Blitz")
        preferences.remove(SavedDrill(name: "Other name", settings: settings))
        #expect(preferences.saved.isEmpty)
    }
}

struct MistakeTests {
    @MainActor @Test func recordsOnlyTheFirstWrongTry() throws {
        let game = try #require(DrillGame(settings: Preset.all[0].settings))
        func type(_ number: Int) { String(number).compactMap(\.wholeNumberValue).forEach(game.type) }
        let answer = game.problem.answer
        // Same length as the answer, but different in the last digit
        func wrong(_ by: Int) -> Int { answer - answer % 10 + (answer % 10 + by) % 10 }
        type(wrong(1))
        #expect(game.isWrong && game.answers.isEmpty)
        game.clear()
        #expect(!game.isWrong)
        type(wrong(2))
        game.clear()
        type(answer)
        #expect(game.answers.map(\.missedAs) == [wrong(1)])
        type(game.problem.answer)
        #expect(game.answers.last?.missedAs == nil && game.result.drill.missed == 1)
    }

    @Test func storesMissesAmongTheSettings() throws {
        let stored = Backend.StoredSettings(settings: Preset.focus.settings, missed: 3)
        let row = """
            {"id":"11111111-1111-4111-8111-111111111111","started_at":"2026-01-02T03:04:05+00:00",
            "duration_seconds":120,"total_correct":7,
            "settings":\(String(decoding: try JSONEncoder().encode(stored), as: UTF8.self))}
            """
        let session = try JSONDecoder().decode(Backend.SessionRow.self, from: Data(row.utf8))
        #expect(session.missed == 3 && session.settings == Preset.focus.settings)
    }

    @Test func onlyCountsDrillsThatRecordedThem() {
        var first = drill(30)
        first.missed = 3
        var second = drill(10)
        second.missed = 1
        #expect(DrillSummary.firstTryPct([drill(40), first, second]) == 90)
        #expect(DrillSummary.firstTryPct([drill(40)]) == nil)
    }

    @Test func racesTheBestDrill() {
        func run(_ score: Int, _ secs: [Double]) -> Drill {
            drill(score, answers: secs.map { solved(.multiplication, 2, 3, $0) })
        }
        #expect(bestPace([run(1, [9]), run(3, [1, 2, 3]), run(2, [4, 4])]) == [1, 3, 6])
        #expect(bestPace([]) == nil)
    }

    @Test func unsavedDrillsSurviveClosingTheApp() {
        let user = UUID()
        let played = drill(1, answers: [solved(.addition, 2, 3, missedAs: 6)])
        let finished = FinishedDrill(
            settings: Preset.all[4].settings, drill: played, answerIDs: [UUID()])
        UnsavedDrills.store([finished], for: user)
        let loaded = UnsavedDrills.load(for: user)
        #expect(loaded.map(\.drill.id) == [played.id] && loaded.first?.answerIDs == finished.answerIDs)
        #expect(loaded.first?.drill.answers == played.answers && loaded.first?.drill.at == played.at)
        UnsavedDrills.store([], for: user)
        #expect(UnsavedDrills.load(for: user).isEmpty)
    }
}

@Suite(.serialized) struct GuestTests {
    @Test func drillsWithoutAnAccountAreKeptApart() {
        let before = UnsavedDrills.load(for: nil)
        defer { UnsavedDrills.store(before, for: nil) }
        let user = UUID()
        let finished = FinishedDrill(
            settings: Preset.all[0].settings,
            drill: drill(3, answers: [answer(.addition, 2, 3, 1)]), answerIDs: [UUID()])
        UnsavedDrills.store([finished], for: nil)
        #expect(UnsavedDrills.load(for: nil).map(\.drill.id) == [finished.drill.id])
        #expect(UnsavedDrills.load(for: nil).first?.answerIDs == finished.answerIDs)
        #expect(UnsavedDrills.load(for: user).isEmpty)
        UnsavedDrills.store([], for: nil)
        #expect(UnsavedDrills.load(for: nil).isEmpty)
    }

    @Test func preferencesWithoutAnAccountAreRemembered() {
        let before = Preferences.guest
        defer { Preferences.guest = before }
        var settings = Preset.all[1].settings
        settings.duration = 90
        settings.resolvePreset()
        var chosen = Preferences()
        chosen.goal = 10
        chosen.keep(SavedDrill(name: "Quick sums", settings: settings))
        Preferences.guest = chosen
        #expect(Preferences.guest.goal == 10)
        #expect(Preferences.guest.saved.map(\.name) == ["Quick sums"])
        #expect(Preferences.guest.saved.first?.setup == chosen.saved.first?.setup)
    }
}
