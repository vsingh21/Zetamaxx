import SwiftUI

/// A drill from its first problem to its result.
struct DrillView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State var game: DrillGame
    @State private var result: DrillResult?

    var body: some View {
        Group {
            if let result {
                ResultsView(result: result, onAgain: restart)
            } else {
                GameView(game: game, onRestart: restart)
                    .id(game.id)
                    .task(id: game.id) {
                        try? await Task.sleep(until: game.end, clock: .continuous)
                        if !Task.isCancelled { finish() }
                    }
            }
        }
        .foregroundStyle(Color.ink)
        .background(Color.page)
    }

    private func restart() {
        guard let next = DrillGame(settings: game.settings, drills: model.drills) else { return }
        result = nil
        game = next
    }

    private func finish() {
        guard !game.answers.isEmpty else {
            dismiss()
            return
        }
        let finished = game.result
        result = finished
        // Not tied to this screen, so leaving it doesn't stop the save
        Task { await model.finish(finished) }
    }
}

private struct GameView: View {
    let game: DrillGame
    let onRestart: () -> Void
    @Environment(\.dismiss) private var dismiss
    @AppStorage("showGraph") private var showGraph = true
    @AppStorage("showPace") private var showPace = true

    var body: some View {
        VStack(spacing: 0) {
            // Only what shows the time redraws with the clock
            TimelineView(.periodic(from: .now, by: 0.1)) { _ in
                let left = Int((Double(game.settings.duration) - game.elapsed).rounded(.up))
                HStack(alignment: .top) {
                    Figure(value: String(left), label: "seconds left", size: 48)
                        .foregroundStyle(
                            Double(left) <= Double(game.settings.duration) * 0.15
                                ? Color.slowText : .ink)
                    Spacer()
                    VStack(alignment: .trailing, spacing: 2) {
                        Figure(
                            value: String(game.answers.count), label: "correct", size: 48,
                            alignment: .trailing)
                        if showPace, let ahead = game.ahead {
                            Text(paceText(ahead)).font(.footnote).monospacedDigit()
                        }
                    }
                }
            }

            Spacer(minLength: 8)
            Text(game.problem.text)
                .font(.display(76))
                .monospacedDigit()
                .lineLimit(1)
                .minimumScaleFactor(0.5)
            Text(game.input.isEmpty ? " " : game.input)
                .font(.display(48))
                .monospacedDigit()
                .lineLimit(1)
                .foregroundStyle(game.isWrong ? Color.slowText : .ink)
                .frame(width: 200)
                .padding(.bottom, 2)
                .overlay(alignment: .bottom) {
                    (game.isWrong ? Color.slow : .brand).frame(height: 3)
                }
                .accessibilityLabel(game.input.isEmpty ? "No answer yet" : game.input)
            Spacer(minLength: 8)

            // Keeps its height when hidden, so the problem doesn't move
            ZStack {
                if showGraph {
                    TimelineView(.periodic(from: .now, by: 0.1)) { _ in
                        SplitStrip(
                            answers: game.answers, duration: game.settings.duration,
                            now: game.elapsed)
                    }
                }
            }
            .frame(height: 80)

            Keypad(game: game).padding(.vertical, 12)

            HStack {
                control("Restart", "arrow.counterclockwise", action: onRestart)
                control(showGraph ? "Hide graph" : "Show graph", "chart.bar") {
                    showGraph.toggle()
                }
                control("Quit", "xmark") { dismiss() }
            }
        }
        .padding(.horizontal, 20)
        .padding(.top, 8)
        .frame(maxWidth: 520)
        .frame(maxWidth: .infinity)
        .sensoryFeedback(.impact(weight: .light), trigger: game.answers.count)
        .sensoryFeedback(trigger: game.isWrong) { _, wrong in wrong ? .error : nil }
    }

    private func paceText(_ ahead: Int) -> String {
        ahead == 0
            ? "level with your best" : "\(abs(ahead)) \(ahead > 0 ? "ahead of" : "behind") your best"
    }

    private func control(
        _ title: String, _ icon: String, action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            Label(title, systemImage: icon)
                .font(.subheadline)
                .lineLimit(1).minimumScaleFactor(0.7)
                .foregroundStyle(Color.muted)
                .frame(maxWidth: .infinity, minHeight: 44)
                .contentShape(.rect)
        }
        .buttonStyle(.plain)
    }
}
