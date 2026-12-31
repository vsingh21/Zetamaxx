import SwiftUI

@main
struct ZetamaxxApp: App {
    @State private var model = AppModel()
    // Dark unless chosen otherwise, like the website
    @AppStorage("lightMode") private var lightMode = false

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(model)
                .preferredColorScheme(lightMode ? .light : .dark)
                .foregroundStyle(Color.ink)
                .tint(.line)
                .task { await model.followAccount() }
        }
    }
}

struct RootView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        switch model.account {
        case .unknown:
            Color.page.ignoresSafeArea()
        case .signedOut:
            SignInView()
        case .signedIn:
            TabView {
                PlayView().tabItem { Label("Play", systemImage: "timer") }
                InsightsView().tabItem { Label("Insights", systemImage: "chart.xyaxis.line") }
            }
        }
    }
}
