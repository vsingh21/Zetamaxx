import SwiftUI

struct ResultsView: View {
    let result: DrillResult
    let onAgain: () -> Void
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        let drill = result.drill
        let previous = model.drills(like: result.settings).filter { $0.at < drill.at }
        let marked = drill.answers.count > 6 ? 3 : 1
        let comparison = Comparison(score: drill.score, duration: drill.duration, previous: previous)

        ScrollView {
            VStack(alignment: .leading, spacing: 28) {
                VStack(alignment: .leading, spacing: 6) {
                    Text("\(drill.score)")
                        .font(.display(120)).monospacedDigit()
                        .accessibilityLabel("\(drill.score) correct")
                    Text(comparison.headline).font(.display(.title2))
                    if !comparison.detail.isEmpty {
                        Text(comparison.detail).foregroundStyle(Color.muted)
                    }
                    SaveStatus(result: result)
                }

                VStack(alignment: .leading, spacing: 4) {
                    Text("Where the time went").font(.display(.title3))
                    Text(marked > 1 ? "Your slowest answers are marked." : "Your slowest answer is marked.")
                        .font(.subheadline).foregroundStyle(Color.muted)
                    SplitStrip(
                        answers: drill.answers, duration: drill.duration,
                        slowest: marked, labels: true
                    )
                    .frame(height: 190)
                    .padding(.top, 8)
                }

                VStack(alignment: .leading, spacing: 12) {
                    Text("Seconds per answer").font(.display(.title3))
                    OperationBars(
                        answers: drill.answers, usual: previous.suffix(10).flatMap(\.answers))
                }
            }
            .padding(20)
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

private struct SaveStatus: View {
    let result: DrillResult
    @Environment(AppModel.self) private var model

    var body: some View {
        HStack {
            switch result.status {
            case .saving: Text("Saving…")
            case .saved: Label("Result saved", systemImage: "checkmark")
            case .failed:
                Text("This result wasn't saved.").foregroundStyle(Color.slowText)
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
