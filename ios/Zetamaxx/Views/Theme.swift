import SwiftUI
import UIKit

// The colors in src/blue.css and src/index.css.
extension Color {
    static let page = Color(dark: 0x030712, light: 0xf3f5f9)
    static let ink = Color(dark: 0xf3f4f6, light: 0x111827)
    static let muted = Color(dark: 0x9ca3af, light: 0x4b5563)
    static let rule = Color(dark: 0x263244, light: 0xd1d5db)
    static let field = Color(dark: 0x1f2937, light: 0xe3e7ee)
    static let panel = Color(dark: 0x111827, light: 0xffffff)
    static let brand = Color(dark: 0x2563eb, light: 0x2563eb)
    static let bar = Color(dark: 0x4a78bf, light: 0x5f8ad0)
    static let line = Color(dark: 0x60a5fa, light: 0x2563eb)
    static let slow = Color(dark: 0xff8a66, light: 0xce4a1e)
    static let slowText = Color(dark: 0xff9e80, light: 0xb23a12)

    /// Fast to slow, each with the color of the text on it.
    static let heat: [(fill: Color, text: Color)] = [
        (Color(dark: 0x3e2f2c, light: 0xfbe4db), Color(dark: 0xffffff, light: 0x101418)),
        (Color(dark: 0x6b3d32, light: 0xf4bda9), Color(dark: 0xffffff, light: 0x101418)),
        (Color(dark: 0xa34f39, light: 0xe58b6d), Color(dark: 0xffffff, light: 0x101418)),
        (Color(dark: 0xd96a4a, light: 0xbc4b25), Color(dark: 0x101418, light: 0xffffff)),
        (Color(dark: 0xff9c7e, light: 0x8f2a0c), Color(dark: 0x101418, light: 0xffffff)),
    ]

    private init(dark: Int, light: Int) {
        self.init(
            uiColor: UIColor { traits in
                let hex = traits.userInterfaceStyle == .light ? light : dark
                return UIColor(
                    red: CGFloat(hex >> 16) / 255, green: CGFloat(hex >> 8 & 255) / 255,
                    blue: CGFloat(hex & 255) / 255, alpha: 1)
            })
    }
}

extension Font {
    /// Condensed, like the website's headings and scores.
    static func display(_ size: CGFloat) -> Font {
        .system(size: size, weight: .semibold).width(.condensed)
    }
    static func display(_ style: TextStyle) -> Font {
        .system(style, weight: .semibold).width(.condensed)
    }
}

struct PrimaryButton: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.display(.title2))
            .foregroundStyle(.white)
            .frame(maxWidth: .infinity, minHeight: 54)
            .background(Color.brand, in: .rect(cornerRadius: 10))
            .opacity(isEnabled ? (configuration.isPressed ? 0.8 : 1) : 0.4)
            .contentShape(.rect)
    }
}

struct LinkButton: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .fontWeight(.medium)
            .foregroundStyle(Color.line)
            .opacity(configuration.isPressed ? 0.6 : 1)
            .frame(minHeight: 44)
            .contentShape(.rect)
    }
}

/// A choice that is filled in while it is on.
struct Chip: View {
    let text: String
    let isOn: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(text)
                .fontWeight(.medium)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .foregroundStyle(isOn ? .white : Color.muted)
                .frame(maxWidth: .infinity, minHeight: 44)
                .background(isOn ? Color.brand : Color.field, in: .rect(cornerRadius: 8))
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }
}

/// A number with a small caption under it.
struct Figure: View {
    let value: String
    let label: String
    var size: CGFloat = 34
    var alignment = HorizontalAlignment.leading

    var body: some View {
        VStack(alignment: alignment, spacing: 0) {
            Text(value).font(.display(size)).monospacedDigit()
            Text(label).font(.footnote).foregroundStyle(Color.muted)
        }
        .accessibilityElement(children: .combine)
    }
}

struct Logo: View {
    var size: CGFloat = 26

    var body: some View {
        LogoMark()
            .fill(Color.page)
            .frame(width: size, height: size)
            .background(Color.brand, in: .rect(cornerRadius: size * 7 / 32))
            .accessibilityHidden(true)
    }
}

private struct LogoMark: Shape {
    func path(in rect: CGRect) -> Path {
        // The Z in public/favicon.svg, on its 32-point grid
        let xs: [CGFloat] = [6, 26, 26, 13, 26, 26, 6, 6, 19, 6]
        let ys: [CGFloat] = [6, 6, 11, 22, 22, 26, 26, 21, 10, 10]
        let scale = rect.width / 32
        var path = Path()
        path.addLines(zip(xs, ys).map { CGPoint(x: $0 * scale, y: $1 * scale) })
        path.closeSubpath()
        return path
    }
}
