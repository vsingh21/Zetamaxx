import SwiftUI

/// A drill that has just been played.
struct ResultsView: View {
    let result: DrillResult
    let onAgain: () -> Void
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        ScrollView {
            DrillReport(drill: result.drill) { SaveStatus(result: result) }.padding(20)
        }
        .safeAreaInset(edge: .bottom) {
            VStack(spacing: 4) {
                Button("Go again", action: onAgain).buttonStyle(PrimaryButton())
                Button("Done") { dismiss() }
                    .buttonStyle(LinkButton())
                    .frame(maxWidth: .infinity)
            }
            .padding(.horizontal, 20)
            .padding(.top, 10)
            .background(Color.page)
        }
    }
}

/// A drill from any time before, opened again.
struct PastDrillView: View {
    let drill: Drill
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var game: DrillGame?

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 28) {
                    DrillReport(drill: drill) {
                        Text(drill.at.formatted(date: .abbreviated, time: .shortened))
                            .font(.subheadline).foregroundStyle(Color.muted)
                    }
                    if let settings = drill.settings {
                        Button("Play this drill") {
                            game = DrillGame(settings: settings, drills: model.drills)
                        }
                        .buttonStyle(PrimaryButton())
                    }
                }
                .padding(20)
            }
            .background(Color.page)
            .navigationTitle(model.preferences.name(for: drill.settings))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
            }
        }
        .foregroundStyle(Color.ink)
        .fullScreenCover(item: $game) { DrillView(game: $0) }
    }
}

/// How a drill went, and how it sits against the ones like it before.
private struct DrillReport<Note: View>: View {
    let drill: Drill
    @ViewBuilder let note: Note
    @Environment(AppModel.self) private var model

    var body: some View {
        let previous = model.drills.filter { $0.setup == drill.setup && $0.at < drill.at }
        let marked = drill.answers.count > 6 ? 3 : 1
        let comparison = Comparison(score: drill.score, duration: drill.duration, previous: previous)
        let missed = drill.answers.filter { $0.missedAs != nil }

        VStack(alignment: .leading, spacing: 28) {
            VStack(alignment: .leading, spacing: 6) {
                Text("\(drill.score)")
                    .font(.display(120)).monospacedDigit()
                    .accessibilityLabel("\(drill.score) correct")
                Text(comparison.headline).font(.display(.title2))
                if !comparison.detail.isEmpty {
                    Text(comparison.detail).foregroundStyle(Color.muted)
                }
                note
            }

            HStack(alignment: .top) {
                Figure(value: drill.perMinute.text1, label: "per minute", size: 26)
                if !drill.answers.isEmpty {
                    Spacer()
                    Figure(
                        value: "\(drill.answers.map(\.sec).mean.text1) s", label: "per answer", size: 26)
                }
                if let pct = DrillSummary.firstTryPct([drill]) {
                    Spacer()
                    Figure(value: "\(pct)%", label: "right first time", size: 26)
                }
            }

            if !drill.answers.isEmpty {
                if drill.ordered {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Where the time went").font(.display(.title3))
                        Text(
                            marked > 1
                                ? "Your slowest answers are marked." : "Your slowest answer is marked."
                        )
                        .font(.subheadline).foregroundStyle(Color.muted)
                        SplitStrip(
                            answers: drill.answers, duration: drill.duration,
                            slowest: marked, labels: true
                        )
                        .frame(height: 190)
                        .padding(.top, 8)
                    }
                }
                VStack(alignment: .leading, spacing: 12) {
                    Text("Seconds per answer").font(.display(.title3))
                    OperationBars(
                        answers: drill.answers, usual: previous.suffix(10).flatMap(\.answers))
                }
            }

            if !missed.isEmpty {
                VStack(alignment: .leading, spacing: 12) {
                    Text("Not right first time").font(.display(.title3))
                    ForEach(missed.indices, id: \.self) { index in
                        HStack {
                            Text("\(missed[index].problem.text) = \(missed[index].problem.answer)")
                                .fontWeight(.semibold)
                            Spacer()
                            Text("You typed \(missed[index].missedAs ?? 0)")
                                .foregroundStyle(Color.muted)
                        }
                        .monospacedDigit()
                        .accessibilityElement(children: .combine)
                    }
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

private struct SaveStatus: View {
    let result: DrillResult
    @Environment(AppModel.self) private var model

    var body: some View {
        HStack {
            switch result.status {
            case .saving: Text("Saving…")
            case .saved:
                Label(
                    model.account == .guest ? "Kept on this phone" : "Result saved",
                    systemImage: "checkmark")
            case .failed:
                Text("Not saved yet, but kept on this phone.").foregroundStyle(Color.slowText)
                Button("Try again") { Task { await model.save(result) } }.buttonStyle(LinkButton())
            }
        }
        .font(.subheadline)
        .foregroundStyle(Color.muted)
    }
}

/// Average time per operation, with a tick at your usual time.
private struct OperationBars: View {
    let answers: [Answer]
    let usual: [Answer]

    var body: some View {
        let rows = MathOperation.allCases.compactMap { op -> (op: MathOperation, sec: Double, usual: Double?)? in
            let secs = answers.seconds(for: op)
            let before = usual.seconds(for: op)
            return secs.isEmpty ? nil : (op, secs.mean, before.isEmpty ? nil : before.mean)
        }
        let longest = max(0.1, rows.flatMap { [$0.sec, $0.usual ?? 0] }.max() ?? 0)
        let slowest = rows.count > 1 ? rows.map(\.sec).max() : nil

        VStack(alignment: .leading, spacing: 12) {
            ForEach(rows, id: \.op) { row in
                VStack(spacing: 5) {
                    HStack {
                        Text("\(row.op.symbol)  \(row.op.label)")
                        Spacer()
                        Text("\(row.sec.text1) s").fontWeight(.semibold).monospacedDigit()
                    }
                    GeometryReader { space in
                        RoundedRectangle(cornerRadius: 2)
                            .fill(row.sec == slowest ? Color.slow : .bar)
                            .frame(width: row.sec / longest * space.size.width, height: 10)
                            .frame(maxHeight: .infinity)
                        if let usual = row.usual {
                            Color.ink.frame(width: 3)
                                .offset(x: min(usual / longest * space.size.width, space.size.width - 3))
                        }
                    }
                    .frame(height: 16)
                }
                .accessibilityElement(children: .combine)
                .accessibilityValue(row.usual.map { "Usually \($0.text1) seconds" } ?? "")
            }
            if rows.contains(where: { $0.usual != nil }) {
                Text("The upright mark is your usual time.")
                    .font(.footnote).foregroundStyle(Color.muted)
            }
        }
    }
}
