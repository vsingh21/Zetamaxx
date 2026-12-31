import SwiftUI
import UIKit

/// Always on screen, so nothing has to slide up before the first answer.
struct Keypad: View {
    let game: DrillGame

    var body: some View {
        Grid(horizontalSpacing: 8, verticalSpacing: 8) {
            ForEach([1, 4, 7], id: \.self) { first in
                GridRow {
                    ForEach(first..<first + 3, id: \.self) { digit($0) }
                }
            }
            GridRow {
                Key(name: "Clear", quiet: true, action: game.clear) { Text("Clear") }
                digit(0)
                Key(name: "Delete", quiet: true, action: game.delete) {
                    Image(systemName: "delete.left")
                }
            }
        }
    }

    private func digit(_ value: Int) -> some View {
        Key(name: String(value), action: { game.type(value) }) { Text(String(value)) }
    }
}

/// Acts as soon as a finger lands. A normal button waits for it to lift, which
/// is slower and can miss quick or overlapping taps.
private struct Key<Face: View>: View {
    let name: String
    var quiet = false
    let action: () -> Void
    @ViewBuilder let face: Face
    @State private var pressed = false

    var body: some View {
        face
            .font(quiet ? .body : .display(28))
            .foregroundStyle(pressed ? .white : quiet ? Color.muted : .ink)
            .frame(maxWidth: .infinity, minHeight: 54)
            .background(
                pressed ? Color.brand : quiet ? .clear : .field, in: .rect(cornerRadius: 10))
            .overlay { TouchArea(pressed: $pressed, action: action) }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(name)
            .accessibilityAddTraits([.isButton, .isKeyboardKey])
            .accessibilityAction { action() }
    }
}

private struct TouchArea: UIViewRepresentable {
    @Binding var pressed: Bool
    let action: () -> Void

    final class TouchView: UIView {
        var onDown: () -> Void = {}
        var onUp: () -> Void = {}

        override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) { onDown() }
        override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent?) { onUp() }
        override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent?) { onUp() }
    }

    func makeUIView(context: Context) -> TouchView {
        let view = TouchView()
        view.isMultipleTouchEnabled = true  // two thumbs on the same key
        return view
    }

    func updateUIView(_ view: TouchView, context: Context) {
        view.onDown = {
            pressed = true
            action()
        }
        view.onUp = { pressed = false }
    }
}
