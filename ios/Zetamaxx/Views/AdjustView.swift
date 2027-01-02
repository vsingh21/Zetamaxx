import SwiftUI

/// Changes to the selected drill.
struct AdjustView: View {
    @Binding var settings: GameSettings
    @Environment(\.dismiss) private var dismiss
    @AppStorage("showGraph") private var showGraph = true
    @AppStorage("showPace") private var showPace = true

    // Each pair shares its number ranges, because the second operation is made
    // by reversing the first.
    private let pairs: [[MathOperation]] = [[.addition, .subtraction], [.multiplication, .division]]

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 26) {
                    section("Time") {
                        grid(columns: 3) {
                            ForEach(GameSettings.durations, id: \.self) { seconds in
                                Chip(text: shortDuration(seconds), isOn: settings.duration == seconds) {
                                    change { $0.duration = seconds }
                                }
                            }
                        }
                    }
                    section("Problems") {
                        grid(columns: 2) {
                            ForEach(MathOperation.allCases) { op in
                                let isOn = settings.enabled.contains(op)
                                Chip(text: "\(op.symbol)  \(op.label)", isOn: isOn) {
                                    change { $0.operations[op]?.enabled = !isOn }
                                }
                                // At least one has to stay on
                                .disabled(isOn && settings.enabled.count == 1)
                            }
                        }
                    }
                    section("Numbers") {
                        ForEach(pairs, id: \.self) { pair in
                            if pair.contains(where: settings.enabled.contains) { ranges(pair) }
                        }
                    }
                    section("Mix") {
                        grid(columns: 2) {
                            Chip(text: "Random", isOn: !settings.isFocused) {
                                change { $0.focus = nil }
                            }
                            Chip(text: "More weak spots", isOn: settings.isFocused) {
                                change { $0.focus = true }
                            }
                        }
                    }
                    section("Show while I play") {
                        Toggle("Answer graph", isOn: $showGraph).tint(.brand)
                        Toggle("Pace against my best", isOn: $showPace).tint(.brand)
                    }
                }
                .padding(20)
            }
            .scrollDismissesKeyboard(.interactively)
            .background(Color.page)
            .navigationTitle(Preset.label(for: settings.preset))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
            }
        }
        .foregroundStyle(Color.ink)
        .presentationDetents([.large])
    }

    private func section(_ title: String, @ViewBuilder content: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title).font(.subheadline).foregroundStyle(Color.muted)
            content()
        }
    }

    private func grid(columns: Int, @ViewBuilder content: () -> some View) -> some View {
        LazyVGrid(
            columns: Array(repeating: GridItem(spacing: 8), count: columns), spacing: 8,
            content: content)
    }

    private func ranges(_ pair: [MathOperation]) -> some View {
        let shown = pair.filter(settings.enabled.contains)
        let name = shown.map(\.label).joined(separator: " and ")
        // The first factor becomes the divisor in division, so it can't be 0.
        let firstMin = pair[0] == .multiplication ? 1 : 0

        return HStack(spacing: 6) {
            Text(shown.map(\.symbol).joined(separator: " "))
                .fontWeight(.semibold).foregroundStyle(Color.ink)
                .lineLimit(1).minimumScaleFactor(0.6)
                .frame(width: 34, alignment: .leading)
                .accessibilityHidden(true)
            number("\(name), first number from", pair, \.min1, least: firstMin)
            Text("to")
            number("\(name), first number to", pair, \.max1, least: firstMin)
            Text("and").padding(.horizontal, 2)
            number("\(name), second number from", pair, \.min2, least: 0)
            Text("to")
            number("\(name), second number to", pair, \.max2, least: 0)
        }
        .foregroundStyle(Color.muted)
    }

    private func number(
        _ label: String, _ pair: [MathOperation], _ path: WritableKeyPath<OperationConfig, Int>,
        least: Int
    ) -> some View {
        NumberField(
            label: label, value: settings.operations[pair[0]]?[keyPath: path] ?? least,
            range: least...9999
        ) { value in
            change { for op in pair { $0.operations[op]?[keyPath: path] = value } }
        }
    }

    private func change(_ edit: (inout GameSettings) -> Void) {
        edit(&settings)
        settings.resolvePreset()
    }
}

/// Empties when tapped, ready for a new number, and refills if it's left blank.
private struct NumberField: View {
    let label: String
    let value: Int
    let range: ClosedRange<Int>
    let onChange: (Int) -> Void

    @State private var draft = ""
    @FocusState private var focused: Bool

    var body: some View {
        TextField(label, text: $draft, prompt: Text(String(value)))
            .keyboardType(.numberPad)
            .multilineTextAlignment(.center)
            .monospacedDigit()
            .foregroundStyle(Color.ink)
            .minimumScaleFactor(0.7)
            .focused($focused)
            .frame(maxWidth: .infinity, minHeight: 44)
            .background(Color.field, in: .rect(cornerRadius: 8))
            .accessibilityLabel(label)
            .onAppear { draft = String(value) }
            .onChange(of: value) { if !focused { draft = String(value) } }
            .onChange(of: focused) { draft = focused ? "" : String(value) }
            .onChange(of: draft) {
                guard focused, let typed = Int(draft) else { return }
                onChange(min(max(typed, range.lowerBound), range.upperBound))
            }
    }
}
