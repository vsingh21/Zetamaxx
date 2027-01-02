import Charts
import SwiftUI

struct InsightsView: View {
    @Environment(AppModel.self) private var model
    /// Preset id, a saved drill's setup, "all", or nil to follow whatever was
    /// played last.
    @State private var chosen: String?
    @State private var opened: Drill?
    @State private var game: DrillGame?
    @State private var showAll = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 32) {
                Header(title: "Insights")
                if let last = model.drills.last {
                    content(preset: chosen ?? last.preset)
                } else {
                    switch model.loading {
                    case .loading: ProgressView().frame(maxWidth: .infinity)
                    case .loaded:
                        Text("Finish a drill and your progress will show up here.")
                            .foregroundStyle(Color.muted)
                    case .failed:
                        Text("Your drills couldn't be loaded. Check your connection.")
                            .foregroundStyle(Color.slowText)
                        Button("Try again") { Task { await model.load() } }
                            .buttonStyle(PrimaryButton())
                    }
                }
            }
            .padding(20)
        }
        .background(Color.page)
        .refreshable { await model.load() }
        .sheet(item: $opened) { PastDrillView(drill: $0) }
        .fullScreenCover(item: $game) { DrillView(game: $0) }
    }

    @ViewBuilder
    private func content(preset: String) -> some View {
        let all = preset == "all"
        let drills =
            all ? model.drills : model.drills.filter { $0.preset == preset || $0.setup == preset }
        if let summary = DrillSummary(drills, mixed: all) {
            VStack(alignment: .leading, spacing: 14) {
                picker(preset)
                Overview(summary: summary, streak: currentStreak(model.drills))
            }
            section("Practice") {
                PracticeCalendar(drills: model.drills, goal: model.preferences.goal)
            }
            if summary.drills.count > 1 {
                section(summary.perMinute ? "Score per minute" : "Score") {
                    TrendChart(points: summary.trend(limit: 30)).frame(height: 200)
                }
            }
            if !summary.operations.isEmpty {
                section("Seconds per answer") { OperationTrends(operations: summary.operations) }
            }
        }
        let spots = weakSpots(model.drills)
        if !spots.isEmpty {
            section(
                "Weak spots", note: "Slower than your usual for problems of the same kind and size."
            ) {
                WeakSpots(spots: spots) {
                    game = DrillGame(settings: Preset.focus.settings, drills: model.drills)
                }
            }
        }
        let table = timesTable(model.drills)
        if !table.isEmpty {
            section("Times tables", note: "Average seconds, from every drill you've done.") {
                TimesTable(seconds: table)
            }
        }
        let slowest = slowestRepeats(model.drills)
        if !slowest.isEmpty {
            section("Slowest repeats", note: "Problems you've seen at least 3 times.") {
                SlowestRepeats(problems: slowest)
            }
        }
        section("Recent drills") { recent(drills, named: all || preset == "custom") }
    }

    private func recent(_ drills: [Drill], named: Bool) -> some View {
        LazyVStack(spacing: 0) {
            ForEach(drills.suffix(showAll ? drills.count : 8).reversed()) { drill in
                Button {
                    opened = drill
                } label: {
                    HStack {
                        VStack(alignment: .leading, spacing: 1) {
                            Text(drill.at.formatted(.dateTime.month().day().hour().minute()))
                            if named {
                                Text(model.preferences.name(for: drill.settings))
                                    .font(.footnote).foregroundStyle(Color.muted)
                            }
                        }
                        Spacer()
                        Text("\(drill.score)").fontWeight(.semibold).monospacedDigit()
                        Image(systemName: "chevron.right")
                            .font(.caption).foregroundStyle(Color.muted)
                    }
                    .frame(minHeight: 48)
                    .contentShape(.rect)
                    .overlay(alignment: .bottom) { Color.rule.frame(height: 1) }
                }
                .buttonStyle(.plain)
                .accessibilityElement(children: .combine)
            }
            if !showAll, drills.count > 8 {
                Button("Show all \(drills.count)") { showAll = true }.buttonStyle(LinkButton())
            }
        }
    }

    private func picker(_ preset: String) -> some View {
        let played = Set(model.drills.map(\.preset))
        let known = Preset.all.filter { played.contains($0.id) }
        return Picker("Preset", selection: Binding(get: { preset }, set: {
            chosen = $0
            showAll = false
        })) {
            ForEach(known) { Text($0.label).tag($0.id) }
            ForEach(
                model.preferences.saved.filter { !model.drills(like: $0.settings).isEmpty },
                id: \.setup
            ) {
                Text($0.name).tag($0.setup)
            }
            ForEach(played.subtracting(known.map(\.id)).sorted(), id: \.self) {
                Text($0 == "custom" ? "All custom drills" : Preset.label(for: $0)).tag($0)
            }
            Text("All presets").tag("all")
        }
        .padding(.horizontal, 4)
        .background(Color.field, in: .rect(cornerRadius: 8))
    }

    private func section(
        _ title: String, note: String? = nil, @ViewBuilder content: () -> some View
    ) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.display(.title2)).accessibilityAddTraits(.isHeader)
            if let note { Text(note).font(.subheadline).foregroundStyle(Color.muted) }
            content().padding(.top, 8)
        }
    }
}

private struct Overview: View {
    let summary: DrillSummary
    let streak: Int

    var body: some View {
        let unit = summary.perMinute ? "per minute" : "correct"
        VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 16) {
                Text(summary.recentAvg.text1).font(.display(84)).monospacedDigit()
                VStack(alignment: .leading, spacing: 2) {
                    Text(
                        summary.recentCount == 1
                            ? "\(unit) in your only drill so far"
                            : "\(unit), averaged over your last \(summary.recentCount)"
                    )
                    .font(.display(.title3))
                    if let change = summary.changePct {
                        Text(
                            change == 0
                                ? "Level with the five before"
                                : "\(change > 0 ? "▲" : "▼") \(abs(change).short)% on the five before"
                        )
                        .font(.subheadline).foregroundStyle(Color.muted)
                    }
                }
            }
            HStack(alignment: .top) {
                Figure(value: summary.best.short, label: "best", size: 26)
                Spacer()
                Figure(value: "\(summary.drills.count)", label: "drills", size: 26)
                Spacer()
                Figure(value: summary.problems.formatted(), label: "problems", size: 26)
                Spacer()
                Figure(value: "\(streak)", label: "day streak", size: 26)
                if let pct = summary.firstTryPct {
                    Spacer()
                    Figure(value: "\(pct)%", label: "first time", size: 26)
                }
            }
        }
    }
}

/// The last few months of practice, one square a day, shaded against the goal.
private struct PracticeCalendar: View {
    let drills: [Drill]
    let goal: Int

    var body: some View {
        let weeks = practiceCalendar(drills, weeks: 20)
        let active = weeks.joined().count { $0.drills > 0 }
        let longest = longestStreak(drills)
        let summary =
            "You practiced on \(active) \(active == 1 ? "day" : "days") in the last 20 weeks. "
            + "Your longest run is \(longest) \(longest == 1 ? "day" : "days")."

        VStack(alignment: .leading, spacing: 12) {
            Text(summary).font(.subheadline).foregroundStyle(Color.muted)
            HStack(spacing: 3) {
                ForEach(weeks.indices, id: \.self) { week in
                    VStack(spacing: 3) {
                        ForEach(weeks[week]) { day in
                            RoundedRectangle(cornerRadius: 3)
                                .fill(Color.line.opacity(shade(day)))
                                .background(
                                    day.isFuture ? .clear : Color.field, in: .rect(cornerRadius: 3))
                                .aspectRatio(1, contentMode: .fit)
                        }
                    }
                }
            }
            .accessibilityHidden(true)
        }
    }

    private func shade(_ day: CalendarDay) -> Double {
        [0, 0.3, 0.52, 0.76, 1][activityLevel(seconds: day.seconds, goal: goal)]
    }
}

/// The kinds of problem that cost the most time, and a drill that targets them.
private struct WeakSpots: View {
    let spots: [WeakSpot]
    let onPractice: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            ForEach(spots) { spot in
                HStack(alignment: .firstTextBaseline) {
                    VStack(alignment: .leading, spacing: 1) {
                        Text(spot.label).fontWeight(.semibold)
                        Text(
                            "Like \(spot.example)"
                                + (spot.missedPct.map { ", \($0)% missed first time" } ?? "")
                        )
                        .font(.footnote).foregroundStyle(Color.muted)
                    }
                    Spacer()
                    VStack(alignment: .trailing, spacing: 1) {
                        Text("\(spot.avgSec.text1) s")
                        Text("usually \(spot.usualSec.text1) s")
                            .font(.footnote).foregroundStyle(Color.muted)
                    }
                    .monospacedDigit()
                }
                .accessibilityElement(children: .combine)
            }
            Button("Practice these", action: onPractice).buttonStyle(PrimaryButton())
        }
    }
}

/// Each drill as a dot, with a line for the rolling five-drill average.
struct TrendChart: View {
    let points: [TrendPoint]
    var bare = false

    var body: some View {
        let values = points.map(\.value)
        let low = values.min() ?? 0
        let high = values.max() ?? 1
        let room = max(1, (high - low) * 0.12)

        Chart(points) { point in
            PointMark(x: .value("Drill", point.id), y: .value("Score", point.value))
                .symbolSize(bare ? 14 : 24)
                .foregroundStyle(point.id == points.last?.id ? Color.line : .bar)
            if let average = point.average {
                LineMark(x: .value("Drill", point.id), y: .value("Average", average))
                    .foregroundStyle(Color.line)
                    .lineStyle(.init(lineWidth: 2, lineCap: .round, lineJoin: .round))
            }
        }
        .chartYScale(domain: max(0, low - room)...(high + room))
        .chartXScale(
            domain: (points.first?.id ?? 0)...max(points.last?.id ?? 1, (points.first?.id ?? 0) + 1),
            range: .plotDimension(padding: 5))
        .chartXAxis {
            if !bare, let first = points.first, let last = points.last {
                AxisMarks(values: [first.id, last.id]) { mark in
                    let isFirst = mark.index == 0
                    AxisValueLabel(anchor: isFirst ? .topLeading : .topTrailing) {
                        Text((isFirst ? first : last).at.formatted(.dateTime.month().day()))
                            .foregroundStyle(Color.muted)
                    }
                }
            }
        }
        .chartYAxis {
            if !bare {
                AxisMarks(position: .leading, values: .automatic(desiredCount: 4)) {
                    AxisGridLine().foregroundStyle(Color.rule)
                    AxisValueLabel().foregroundStyle(Color.muted)
                }
            }
        }
        .accessibilityLabel("Scores for your last \(points.count) drills")
    }
}

private struct OperationTrends: View {
    let operations: [OperationSummary]

    var body: some View {
        let slowest = max(1, operations.flatMap(\.trend).max() ?? 1)
        LazyVGrid(columns: [GridItem(spacing: 20), GridItem()], spacing: 20) {
            ForEach(operations) { op in
                VStack(alignment: .leading, spacing: 6) {
                    HStack(alignment: .firstTextBaseline) {
                        Text("\(op.operation.symbol)  \(op.operation.label)")
                            .font(.subheadline).lineLimit(1).minimumScaleFactor(0.8)
                        Spacer()
                        Text("\(op.avgSec.text1) s").fontWeight(.semibold).monospacedDigit()
                    }
                    Chart(Array(op.trend.enumerated()), id: \.offset) { index, sec in
                        LineMark(x: .value("Drill", index), y: .value("Seconds", sec))
                            .foregroundStyle(Color.line)
                    }
                    .chartYScale(domain: 0...slowest)
                    .chartXAxis(.hidden)
                    .chartYAxis {
                        AxisMarks(values: [0]) { AxisGridLine().foregroundStyle(Color.rule) }
                    }
                    .frame(height: 56)
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(
                    "\(op.operation.label), \(op.avgSec.text1) seconds over \(op.count) problems")
            }
        }
    }
}

/// Average seconds per multiplication fact, shaded from fast to slow.
private struct TimesTable: View {
    let seconds: [Fact: Double]

    var body: some View {
        let fastest = seconds.values.min() ?? 0
        let step = ((seconds.values.max() ?? 0) - fastest) / Double(Color.heat.count)

        VStack(alignment: .leading, spacing: 10) {
            Grid(horizontalSpacing: 2, verticalSpacing: 2) {
                ForEach(2...12, id: \.self) { a in
                    GridRow {
                        label("\(a)")
                        ForEach(2...12, id: \.self) { b in
                            if b <= a {
                                cell(a, b, fastest: fastest, step: step)
                            } else {
                                Color.clear.gridCellUnsizedAxes(.vertical)
                            }
                        }
                    }
                }
                GridRow {
                    label("×")
                    ForEach(2...12, id: \.self) { label("\($0)") }
                }
            }
            HStack(spacing: 3) {
                Text("Fast")
                ForEach(Color.heat.indices, id: \.self) {
                    Color.heat[$0].fill.frame(width: 22, height: 10).clipShape(.rect(cornerRadius: 2))
                }
                Text("Slow")
            }
            .font(.caption).foregroundStyle(Color.muted)
            .accessibilityHidden(true)
        }
    }

    private func label(_ text: String) -> some View {
        Text(text).font(.caption2).foregroundStyle(Color.muted).frame(maxWidth: .infinity)
    }

    private func cell(_ a: Int, _ b: Int, fastest: Double, step: Double) -> some View {
        let sec = seconds[Fact(a: a, b: b)]
        let shade = sec.map { step > 0 ? min(Color.heat.count - 1, Int(($0 - fastest) / step)) : 0 }
        return Text(sec?.text1 ?? "–")
            .font(.system(size: 11).monospacedDigit())
            .lineLimit(1)
            .minimumScaleFactor(0.6)
            .foregroundStyle(shade.map { Color.heat[$0].text } ?? .muted)
            .frame(maxWidth: .infinity, minHeight: 28)
            .background(shade.map { Color.heat[$0].fill } ?? .field, in: .rect(cornerRadius: 3))
            .accessibilityLabel("\(a) times \(b)")
            .accessibilityValue(sec.map { "\($0.text1) seconds" } ?? "no answers yet")
    }
}

private struct SlowestRepeats: View {
    let problems: [ProblemStat]

    var body: some View {
        let longest = problems.map(\.avgSec).max() ?? 1
        Grid(horizontalSpacing: 14, verticalSpacing: 12) {
            ForEach(problems) { problem in
                GridRow {
                    Text(problem.text).fontWeight(.semibold).gridColumnAlignment(.leading)
                    GeometryReader { space in
                        Capsule().fill(Color.slow)
                            .frame(width: problem.avgSec / longest * space.size.width, height: 6)
                            .frame(maxHeight: .infinity)
                    }
                    Text("\(problem.avgSec.text1) s").monospacedDigit().gridColumnAlignment(.trailing)
                }
                .accessibilityElement(children: .combine)
            }
        }
    }
}
