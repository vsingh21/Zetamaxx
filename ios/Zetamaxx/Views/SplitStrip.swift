import SwiftUI

/// A drill on a time axis. Each bar is one problem, as wide and as tall as the
/// time it took.
struct SplitStrip: View {
    let answers: [Answer]
    let duration: Int
    /// Mark this many of the slowest answers.
    var slowest = 0
    /// Name the marked answers above their bars.
    var labels = false
    /// Seconds elapsed, for a drill in progress.
    var now: Double?

    var body: some View {
        let ranked = answers.indices.sorted { answers[$0].ms > answers[$1].ms }.prefix(slowest)

        Canvas { context, size in
            let top: CGFloat = labels ? 36 : 4
            let base = size.height - 20
            let longest = max(4, answers.map(\.sec).max() ?? 0)
            let total = Double(duration)
            func x(_ sec: Double) -> CGFloat { min(sec, total) / total * size.width }
            func y(_ sec: Double) -> CGFloat { base - sec / longest * (base - top) }

            var start = 0.0
            var frames: [CGRect] = []
            for (index, answer) in answers.enumerated() {
                let left = x(start)
                start += answer.sec
                let frame = CGRect(
                    x: left, y: y(answer.sec), width: max(1, x(start) - left - 1),
                    height: base - y(answer.sec))
                frames.append(frame)
                let radius = min(2, frame.width / 2)
                context.fill(
                    Path(
                        roundedRect: frame,
                        cornerRadii: .init(topLeading: radius, topTrailing: radius)),
                    with: .color(ranked.contains(index) ? .slow : .bar))
            }

            context.fill(
                Path(CGRect(x: 0, y: base, width: size.width, height: 1)), with: .color(.muted))
            if let now {
                context.fill(
                    Path(CGRect(x: x(now) - 1, y: 0, width: 2, height: base)), with: .color(.ink))
            }

            for (sec, anchor) in [(0, UnitPoint.leading), (duration / 2, .center), (duration, .trailing)] {
                let text = Text(sec == duration / 2 ? "\(sec)" : "\(sec) s")
                    .font(.caption2).foregroundStyle(Color.muted)
                context.draw(
                    text, at: CGPoint(x: x(Double(sec)), y: size.height - 8), anchor: anchor)
            }

            guard labels else { return }
            var placed: [CGRect] = []
            for index in ranked {
                let name = context.resolve(
                    Text(answers[index].problem.text).font(.caption.weight(.semibold))
                        .foregroundStyle(Color.ink))
                let time = context.resolve(
                    Text("\(answers[index].sec.text1) s").font(.caption2)
                        .foregroundStyle(Color.muted))
                let width = max(name.measure(in: size).width, time.measure(in: size).width)
                let middle = min(max(frames[index].midX, width / 2), size.width - width / 2)
                let box = CGRect(x: middle - width / 2 - 3, y: 0, width: width + 6, height: 1)
                // Skip a label that would overlap one for a slower answer
                if placed.contains(where: { $0.minX < box.maxX && box.minX < $0.maxX }) { continue }
                placed.append(box)
                context.draw(time, at: CGPoint(x: middle, y: frames[index].minY - 2), anchor: .bottom)
                context.draw(name, at: CGPoint(x: middle, y: frames[index].minY - 15), anchor: .bottom)
            }
        }
        .accessibilityElement()
        .accessibilityLabel(
            now == nil
                ? "Time taken on each answer, \(answers.count) in all. Slowest: "
                    + ranked.map { "\(answers[$0].problem.text), \(answers[$0].sec.text1) seconds" }
                    .joined(separator: "; ")
                : "Your answers so far")
    }
}
