import Foundation

// Mirrors src/lib/activity.ts.

struct CalendarDay: Identifiable, Sendable {
    let date: Date
    let drills: Int
    let seconds: Int
    let isFuture: Bool

    var id: Date { date }
}

/// Seconds spent in drills on the same day as `now`.
func secondsToday(_ drills: [Drill], now: Date = .now, calendar: Calendar = .current) -> Int {
    drills.filter { calendar.isDate($0.at, inSameDayAs: now) }.reduce(0) { $0 + $1.duration }
}

/// The most days in a row with a drill.
func longestStreak(_ drills: [Drill], calendar: Calendar = .current) -> Int {
    let days = Set(drills.map { calendar.startOfDay(for: $0.at) })
    func day(_ offset: Int, from day: Date) -> Date {
        calendar.date(byAdding: .day, value: offset, to: day) ?? .distantPast
    }
    return days.filter { !days.contains(day(-1, from: $0)) }  // where a streak starts
        .map { start in
            var length = 1
            while days.contains(day(length, from: start)) { length += 1 }
            return length
        }
        .max() ?? 0
}

/// Whole weeks, Sunday first, ending with this one.
func practiceCalendar(
    _ drills: [Drill], weeks: Int, now: Date = .now, calendar: Calendar = .current
) -> [[CalendarDay]] {
    let byDay = Dictionary(grouping: drills) { calendar.startOfDay(for: $0.at) }
    let today = calendar.startOfDay(for: now)
    let first = 1 - calendar.component(.weekday, from: today) - 7 * (weeks - 1)
    return (0..<weeks).map { week in
        (0..<7).compactMap { weekday in
            guard
                let date = calendar.date(byAdding: .day, value: first + week * 7 + weekday, to: today)
            else { return nil }
            let played = byDay[date] ?? []
            return CalendarDay(
                date: date, drills: played.count, seconds: played.reduce(0) { $0 + $1.duration },
                isFuture: date > today)
        }
    }
}

/// 0 for no practice, then 1–4, where 3 and up have met the goal.
func activityLevel(seconds: Int, goal: Int) -> Int {
    let share = Double(seconds) / Double((goal > 0 ? goal : Preferences.defaultGoal) * 60)
    return switch share {
    case 0: 0
    case ..<0.5: 1
    case ..<1: 2
    case ..<2: 3
    default: 4
    }
}

/// "3", or "2.5" when it isn't a whole number of minutes
func minutesText(_ seconds: Int) -> String { (Double(seconds) / 60).short }
