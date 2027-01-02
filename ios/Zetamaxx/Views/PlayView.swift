import SwiftUI

struct PlayView: View {
    @Environment(AppModel.self) private var model
    @State private var settings = Preset.all[0].settings
    @State private var adjusting = false
    @State private var game: DrillGame?
    @State private var opened: Drill?
    @State private var naming = false
    @State private var name = ""

    var body: some View {
        ScrollViewReader { page in
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    Header(title: "Pick a drill")
                    GoalRow()
                    if model.unsaved.contains(where: { $0.status == .failed }) { UnsavedNote() }
                    presets
                    panel
                    if let last = model.drills.last, last.ordered, !last.answers.isEmpty {
                        lastDrill(last)
                    }
                }
                .padding(20)
            }
            // Saved drills can push Start off the screen
            .onChange(of: settings) { withAnimation { page.scrollTo("start") } }
        }
        .background(Color.page)
        .refreshable { await model.load() }
        .sheet(isPresented: $adjusting) { AdjustView(settings: $settings) }
        .sheet(item: $opened) { PastDrillView(drill: $0) }
        .fullScreenCover(item: $game) { DrillView(game: $0) }
    }

    private var presets: some View {
        LazyVGrid(columns: [GridItem(spacing: 8), GridItem()], spacing: 8) {
            ForEach(Preset.all) { card($0.label, $0.settings) }
            ForEach(model.preferences.saved, id: \.setup) { card($0.name, $0.settings) }
        }
    }

    private func card(_ name: String, _ drill: GameSettings) -> some View {
        let selected = Drill.setup(settings, settings.duration) == Drill.setup(drill, drill.duration)
        return Button {
            settings = drill
        } label: {
            VStack(alignment: .leading, spacing: 2) {
                Text(name).font(.display(.title3)).lineLimit(1)
                Text("\(shortDuration(drill.duration))   \(drill.symbols)")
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

    private var panel: some View {
        let summary = DrillSummary(model.drills(like: settings))
        return VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 2) {
                HStack(alignment: .firstTextBaseline) {
                    Text(model.preferences.name(for: settings)).font(.display(.title))
                    Spacer()
                    Button("Adjust", systemImage: "slider.horizontal.3") { adjusting = true }
                        .buttonStyle(LinkButton())
                }
                Text(
                    "\(durationText(settings.duration)) of \(settings.symbols)"
                        + (settings.isFocused ? ", with more of what you're slow at" : "")
                )
                .foregroundStyle(Color.muted)
            }
            // Above the scores, so the tab bar can't cover it on a small phone
            Button("Start") { game = DrillGame(settings: settings, drills: model.drills) }
                .buttonStyle(PrimaryButton())
                .id("start")
            if settings.preset == "custom" { keeping }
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

    /// Saves a custom drill with the ready-made ones, or deletes it again.
    @ViewBuilder
    private var keeping: some View {
        let setup = Drill.setup(settings, settings.duration)
        if let mine = model.preferences.saved.first(where: { $0.setup == setup }) {
            Button("Delete this saved drill") { Task { await model.remove(mine) } }
                .buttonStyle(LinkButton())
        } else if model.preferences.saved.count < Preferences.maxSaved {
            Button("Save this drill") {
                name = ""
                naming = true
            }
            .buttonStyle(LinkButton())
            .alert("Save this drill", isPresented: $naming) {
                TextField("Name", text: $name)
                Button("Save") {
                    let chosen = name.trimmingCharacters(in: .whitespaces).prefix(Preferences.maxName)
                    guard !chosen.isEmpty else { return }
                    let drill = SavedDrill(name: String(chosen), settings: settings)
                    Task { await model.keep(drill) }
                }
                Button("Cancel", role: .cancel) {}
            }
        } else {
            Text("You have \(Preferences.maxSaved) saved drills, the most there can be.")
                .font(.subheadline).foregroundStyle(Color.muted)
        }
        if model.preferencesFailed {
            Text("That change couldn't be saved. Check your connection and try again.")
                .font(.subheadline).foregroundStyle(Color.slowText)
        }
    }

    private func lastDrill(_ drill: Drill) -> some View {
        Button {
            opened = drill
        } label: {
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Text("Your last drill").font(.display(.title3))
                    Spacer()
                    Image(systemName: "chevron.right").font(.caption).foregroundStyle(Color.muted)
                }
                Text("\(drill.score) correct, \(drill.at.formatted(.relative(presentation: .named))).")
                    .font(.subheadline).foregroundStyle(Color.muted)
                SplitStrip(answers: drill.answers, duration: drill.duration, slowest: 3)
                    .frame(height: 110)
                    .padding(.top, 6)
            }
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityHint("Opens the full result")
    }
}

/// Pages on the website that the app links to.
enum Site {
    static let privacy = URL(string: "https://zetamaxx.virajsingh.dev/privacy")!
    static let support = URL(string: "https://zetamaxx.virajsingh.dev/support")!
}

/// The page title, with the account menu beside it.
struct Header: View {
    let title: String
    @Environment(AppModel.self) private var model
    @AppStorage("lightMode") private var lightMode = false
    @State private var deleting = false
    @State private var deleteFailed = false

    var body: some View {
        let guest = model.account == .guest
        HStack {
            Text(title).font(.display(.largeTitle)).accessibilityAddTraits(.isHeader)
            Spacer()
            Menu {
                Section(guest ? "Playing without an account" : model.username ?? "Account") {
                    Button(
                        lightMode ? "Dark mode" : "Light mode",
                        systemImage: lightMode ? "moon" : "sun.max"
                    ) { lightMode.toggle() }
                    if guest {
                        Button("Sign in or sign up", systemImage: "person.badge.plus") {
                            model.stopPlayingAsGuest()
                        }
                    } else {
                        Button("Sign out", systemImage: "rectangle.portrait.and.arrow.right") {
                            Task { await model.signOut() }
                        }
                    }
                }
                Section {
                    Link(destination: Site.support) {
                        Label("Help and support", systemImage: "questionmark.circle")
                    }
                    Link(destination: Site.privacy) {
                        Label("Privacy policy", systemImage: "hand.raised")
                    }
                }
                if !guest {
                    Button("Delete account", systemImage: "trash", role: .destructive) {
                        deleting = true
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
        .alert("Delete your account?", isPresented: $deleting) {
            Button("Delete account", role: .destructive) {
                Task {
                    do { try await model.deleteAccount() } catch { deleteFailed = true }
                }
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text(
                "This deletes your account and every drill in it, here and on the website. It can't be undone."
            )
        }
        .alert("Your account wasn't deleted", isPresented: $deleteFailed) {
            Button("OK") {}
        } message: {
            Text("Check your connection and try again.")
        }
    }
}

private struct UnsavedNote: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        let count = model.unsaved.count { $0.status == .failed }
        HStack {
            Text(
                count == 1
                    ? "1 result isn't saved yet. It's kept on this phone."
                    : "\(count) results aren't saved yet. They're kept on this phone.")
                .foregroundStyle(Color.slowText)
            Spacer()
            Button("Try again") { Task { await model.saveUnsaved() } }.buttonStyle(LinkButton())
        }
        .font(.subheadline)
    }
}
