import SwiftUI

/// Practice done today against the goal. Opens the goal when tapped.
struct GoalRow: View {
    @Environment(AppModel.self) private var model
    @State private var editing = false

    var body: some View {
        let goal = model.preferences.goal
        let seconds = secondsToday(model.drills)
        let streak = currentStreak(model.drills)
        let met = goal > 0 && seconds >= goal * 60
        let known = model.loading == .loaded  // today's total needs the past drills

        Button {
            editing = true
        } label: {
            VStack(alignment: .leading, spacing: 8) {
                HStack(spacing: 6) {
                    if met { Image(systemName: "checkmark.circle.fill").foregroundStyle(Color.line) }
                    if !known {
                        Text(goal > 0 ? "Daily goal: \(goal) min" : "Daily goal")
                    } else if goal > 0 {
                        Text("\(minutesText(seconds)) of \(goal) min today")
                    } else {
                        Text("\(minutesText(seconds)) min today")
                    }
                    Spacer()
                    if known && streak > 1 {
                        Text("\(streak) days in a row").foregroundStyle(Color.muted)
                    }
                    Image(systemName: "chevron.right").font(.caption).foregroundStyle(Color.muted)
                }
                .font(.subheadline)
                if goal > 0 {
                    GeometryReader { space in
                        Capsule().fill(Color.field)
                        Capsule().fill(met ? Color.line : .bar)
                            .frame(width: min(1, Double(seconds) / Double(goal * 60)) * space.size.width)
                    }
                    .frame(height: 6)
                }
            }
            .frame(minHeight: 44)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityHint("Changes your daily goal and reminder")
        .sheet(isPresented: $editing) { GoalView() }
    }
}

/// The daily goal, and a reminder to meet it.
private struct GoalView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL
    @AppStorage(Reminder.onKey) private var reminderOn = false
    @AppStorage(Reminder.timeKey) private var reminderTime = Reminder.defaultTime
    @State private var blocked = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 26) {
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Practice each day").font(.subheadline).foregroundStyle(Color.muted)
                        LazyVGrid(
                            columns: Array(repeating: GridItem(spacing: 8), count: 4), spacing: 8
                        ) {
                            ForEach(Preferences.goals, id: \.self) { goal in
                                Chip(
                                    text: goal == 0 ? "No goal" : "\(goal) min",
                                    isOn: model.preferences.goal == goal
                                ) {
                                    Task { await model.setGoal(goal) }
                                }
                            }
                        }
                        if model.preferencesFailed {
                            Text("That change couldn't be saved. Check your connection.")
                                .font(.subheadline).foregroundStyle(Color.slowText)
                        }
                    }
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Reminder").font(.subheadline).foregroundStyle(Color.muted)
                        Toggle("Remind me if I haven't practiced", isOn: reminder).tint(.brand)
                        if reminderOn {
                            DatePicker("Time", selection: time, displayedComponents: .hourAndMinute)
                        }
                        if blocked {
                            Text("Notifications are turned off for Zetamaxx.")
                                .font(.subheadline).foregroundStyle(Color.slowText)
                            Button("Open Settings") {
                                if let url = URL(string: UIApplication.openNotificationSettingsURLString) {
                                    openURL(url)
                                }
                            }
                            .buttonStyle(LinkButton())
                        }
                    }
                }
                .padding(20)
            }
            .background(Color.page)
            .navigationTitle("Daily goal")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
            }
        }
        .foregroundStyle(Color.ink)
        .presentationDetents([.medium, .large])
    }

    private var reminder: Binding<Bool> {
        Binding {
            reminderOn
        } set: { on in
            Task {
                let allowed = on ? await Reminder.allowed() : true
                blocked = !allowed
                reminderOn = on && allowed
                model.updateReminder()
            }
        }
    }

    private var time: Binding<Date> {
        Binding {
            Calendar.current.date(
                bySettingHour: reminderTime / 60, minute: reminderTime % 60, second: 0, of: .now) ?? .now
        } set: { date in
            let parts = Calendar.current.dateComponents([.hour, .minute], from: date)
            reminderTime = (parts.hour ?? 18) * 60 + (parts.minute ?? 0)
            model.updateReminder()
        }
    }
}
