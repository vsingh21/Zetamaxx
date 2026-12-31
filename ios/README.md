# Zetamaxx for iOS

A SwiftUI app on the same Supabase project as the website, so drills and scores are shared.

1. Install [XcodeGen](https://github.com/yonaskolb/XcodeGen): `brew install xcodegen`
2. Run `./setup.sh`. It reads the project address and publishable key from `../.env`.
3. Open `Zetamaxx.xcodeproj`. To run on a phone, pick your team under Signing & Capabilities.

Edit `project.yml` rather than the Xcode project, which is generated and not committed.
The game rules and insights in `Zetamaxx/Core` mirror `src/lib` on the web; change both together.
