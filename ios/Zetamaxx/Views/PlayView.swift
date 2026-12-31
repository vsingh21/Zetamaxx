import SwiftUI

struct PlayView: View {
    @Environment(AppModel.self) private var model
    @State private var settings = Preset.all[0].settings
    @State private var adjusting = false
    @State private var game: DrillGame?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                Header(title: "Pick a drill")
                if !model.unsaved.isEmpty { UnsavedNote() }
                presets
                panel
                if let last = model.drills.last, last.ordered, !last.answers.isEmpty {
                    lastDrill(last)
                }
            }
            .padding(20)
        }
        .background(Color.page)
        .refreshable { await model.load() }
        .sheet(isPresented: $adjusting) { AdjustView(settings: $settings) }
        .fullScreenCover(item: $game) { DrillView(game: $0) }
    }

    private var presets: some View {
        LazyVGrid(columns: [GridItem(spacing: 8), GridItem()], spacing: 8) {
            ForEach(Preset.all) { preset in
                let selected = settings.preset == preset.id
                Button {
                    settings = preset.settings
                } label: {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(preset.label).font(.display(.title3))
                        Text("\(shortDuration(preset.settings.duration))   \(preset.settings.symbols)")
                            .font(.footnote).foregroundStyle(Color.muted)
                    }
                    .padding(14)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(selected ? Color.panel : .clear, in: .rect(cornerRadius: 10))
                    .overlay {
                        RoundedRectangle(cornerRadius: 10)
                            .strokeBorder(selected ? Color.brand : .rule, lineWidth: selected ? 2 : 1)
                    }
                    .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(selected ? .isSelected : [])
            }
            // Fills the last space in the grid
            Button {
                adjusting = true
            } label: {
                Label("Adjust", systemImage: "slider.horizontal.3")
                    .fontWeight(.medium)
                    .foregroundStyle(Color.line)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .contentShape(.rect)
            }
            .buttonStyle(.plain)
        }
    }

    private var panel: some View {
        let summary = DrillSummary(model.drills(like: settings))
        return VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 2) {
                Text(Preset.label(for: settings.preset)).font(.display(.title))
                Text("\(durationText(settings.duration)) of \(settings.symbols)")
                    .foregroundStyle(Color.muted)
            }
            // Above the scores, so the tab bar can't cover it on a small phone
            Button("Start") { game = DrillGame(settings: settings) }
                .buttonStyle(PrimaryButton())
            if let summary {
                HStack(spacing: 32) {
                    Figure(
                        value: summary.recentAvg.text1,
                        label: summary.recentCount == 1
                            ? "last score" : "average of last \(summary.recentCount)")
                    Figure(value: summary.best.short, label: "best")
                }
                if summary.drills.count > 1 {
                    TrendChart(points: summary.trend(limit: 20), bare: true).frame(height: 44)
                }
            } else {
                switch model.loading {
                case .loading: ProgressView()
                case .failed:
                    Text("Your past scores couldn't be loaded. You can still start a drill.")
                        .foregroundStyle(Color.slowText)
                case .loaded:
                    Text("You haven't played this one yet. Your scores will show up here.")
                        .foregroundStyle(Color.muted)
                }
            }
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.panel, in: .rect(cornerRadius: 12))
    }

    private func lastDrill(_ drill: Drill) -> some View {
        let streak = currentStreak(model.drills)
        return VStack(alignment: .leading, spacing: 4) {
            Text("Your last drill").font(.display(.title3))
            Text(
                "\(drill.score) correct, \(drill.at.formatted(.relative(presentation: .named)))."
                    + (streak > 1 ? " \(streak) days in a row." : "")
            )
            .font(.subheadline).foregroundStyle(Color.muted)
            SplitStrip(answers: drill.answers, duration: drill.duration, slowest: 3)
                .frame(height: 110)
                .padding(.top, 6)
        }
    }
}

/// The page title, with the account menu beside it.
struct Header: View {
    let title: String
    @Environment(AppModel.self) private var model
    @AppStorage("lightMode") private var lightMode = false

    var body: some View {
        HStack {
            Text(title).font(.display(.largeTitle)).accessibilityAddTraits(.isHeader)
            Spacer()
            Menu {
                Section(model.username ?? "Account") {
                    Button(
                        lightMode ? "Dark mode" : "Light mode",
                        systemImage: lightMode ? "moon" : "sun.max"
                    ) { lightMode.toggle() }
                    Button("Sign out", systemImage: "rectangle.portrait.and.arrow.right") {
                        Task { await model.signOut() }
                    }
                }
            } label: {
                Image(systemName: "person.crop.circle")
                    .font(.title2).foregroundStyle(Color.muted)
                    .frame(width: 44, height: 44, alignment: .trailing)
                    .contentShape(.rect)
            }
            .accessibilityLabel("Account")
        }
    }
}

private struct UnsavedNote: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        let count = model.unsaved.count
        HStack {
            Text(count == 1 ? "1 result isn't saved yet." : "\(count) results aren't saved yet.")
                .foregroundStyle(Color.slowText)
            Spacer()
            Button("Try again") { Task { await model.saveUnsaved() } }.buttonStyle(LinkButton())
        }
        .font(.subheadline)
    }
}
