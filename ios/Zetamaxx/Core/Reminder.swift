import Foundation
import UserNotifications

/// A daily nudge to practice, set up on this phone only.
enum Reminder {
    static let onKey = "reminderOn"
    static let timeKey = "reminderTime"  // minutes after midnight
    static let defaultTime = 18 * 60

    private static let days = 7
    private static func id(_ day: Int) -> String { "practice-\(day)" }

    /// Asks the first time. False when notifications are turned off for the app.
    static func allowed() async -> Bool {
        (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]))
            ?? false
    }

    /// When to remind over the coming week, leaving out today once it is done
    /// or the time has passed.
    static func times(
        minutes: Int, doneToday: Bool, now: Date = .now, calendar: Calendar = .current
    ) -> [Date] {
        (0..<days).compactMap { day in
            guard !(day == 0 && doneToday),
                let date = calendar.date(byAdding: .day, value: day, to: now),
                let time = calendar.date(
                    bySettingHour: minutes / 60, minute: minutes % 60, second: 0, of: date)
            else { return nil }
            return time > now ? time : nil
        }
    }

    /// Replaces the coming week's reminders. They are set a day at a time, not
    /// repeating, so one can be skipped on a day that is already done.
    static func schedule(goal: Int, secondsToday: Int) {
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: (0..<days).map(id))
        let defaults = UserDefaults.standard
        guard defaults.bool(forKey: onKey) else { return }
        let minutes = defaults.object(forKey: timeKey) as? Int ?? defaultTime

        let content = UNMutableNotificationContent()
        content.title = "Time to practice"
        content.body =
            goal > 0 ? "Your goal is \(goal) minutes of arithmetic today." : "Fit in a quick drill today."
        content.sound = .default

        let done = goal > 0 ? secondsToday >= goal * 60 : secondsToday > 0
        for (day, time) in times(minutes: minutes, doneToday: done).enumerated() {
            let parts = Calendar.current.dateComponents(
                [.year, .month, .day, .hour, .minute], from: time)
            center.add(
                UNNotificationRequest(
                    identifier: id(day), content: content,
                    trigger: UNCalendarNotificationTrigger(dateMatching: parts, repeats: false)))
        }
    }

    static func cancel() {
        UNUserNotificationCenter.current()
            .removePendingNotificationRequests(withIdentifiers: (0..<days).map(id))
    }
}
