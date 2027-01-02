import SwiftUI

struct SignInView: View {
    private enum Field { case name, username, password }

    @Environment(AppModel.self) private var model
    @State private var creating = false
    @State private var name = ""  // email, or a username when signing in
    @State private var username = ""
    @State private var password = ""
    @State private var message: String?
    @State private var isError = true
    @State private var working = false
    @FocusState private var focus: Field?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                VStack(alignment: .leading, spacing: 6) {
                    HStack(spacing: 12) {
                        Logo(size: 40)
                        Text("Zetamaxx").font(.display(44))
                    }
                    Text("Arithmetic speed drills, tracked").foregroundStyle(Color.muted)
                }
                .padding(.bottom, 14)

                Text(creating ? "Create account" : "Sign in").font(.display(.title2))

                field(creating ? "Email" : "Email or username", .name) {
                    TextField("", text: $name)
                        .keyboardType(.emailAddress)
                        .textContentType(creating ? .emailAddress : .username)
                }
                if creating {
                    field("Username", hint: "Letters, numbers and underscores only", .username) {
                        TextField("", text: $username).textContentType(.username)
                    }
                }
                field("Password", hint: creating ? "At least 6 characters" : nil, .password) {
                    SecureField("", text: $password)
                        .textContentType(creating ? .newPassword : .password)
                }

                if let message {
                    Text(message).foregroundStyle(isError ? Color.slowText : Color.ink)
                }

                Button(buttonTitle, action: submit)
                    .buttonStyle(PrimaryButton())
                    .disabled(working || name.isEmpty || password.isEmpty)

                HStack(spacing: 5) {
                    Text(creating ? "Already have an account?" : "No account?")
                        .foregroundStyle(Color.muted)
                    Button(creating ? "Sign in" : "Sign up") {
                        creating.toggle()
                        message = nil
                    }
                    .buttonStyle(LinkButton())
                }

                Divider().overlay(Color.rule)

                VStack(alignment: .leading, spacing: 4) {
                    Button("Play without an account") { model.playAsGuest() }
                        .buttonStyle(LinkButton())
                    Text(
                        model.hasGuestDrills
                            ? "The drills on this phone are added to your account when you sign in."
                            : "Your drills stay on this phone. An account also keeps them on the website."
                    )
                    .font(.footnote).foregroundStyle(Color.muted)
                }
                Link("Privacy policy", destination: Site.privacy)
                    .font(.footnote)
                    .foregroundStyle(Color.muted)
                    .frame(minHeight: 44)
            }
            .padding(24)
            .padding(.top, 40)
            .frame(maxWidth: 460)
            .frame(maxWidth: .infinity)
        }
        .scrollBounceBehavior(.basedOnSize)
        .background(Color.page)
    }

    private var buttonTitle: String {
        if working { return creating ? "Creating account…" : "Signing in…" }
        return creating ? "Create account" : "Sign in"
    }

    private func field(
        _ label: String, hint: String? = nil, _ field: Field,
        @ViewBuilder input: () -> some View
    ) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.subheadline.weight(.medium)).accessibilityHidden(true)
            input()
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .focused($focus, equals: field)
                .submitLabel(field == .password ? .go : .next)
                .onSubmit { advance(from: field) }
                .accessibilityLabel(label)
                .padding(.horizontal, 12)
                .frame(minHeight: 48)
                .background(Color.field, in: .rect(cornerRadius: 8))
            if let hint { Text(hint).font(.footnote).foregroundStyle(Color.muted) }
        }
    }

    private func advance(from field: Field) {
        switch field {
        case .name: focus = creating ? .username : .password
        case .username: focus = .password
        case .password: submit()
        }
    }

    private func submit() {
        guard !working else { return }
        let chosen = username.trimmingCharacters(in: .whitespaces)
        if creating, let problem = problem(with: chosen) {
            show(problem)
            return
        }
        focus = nil
        message = nil
        working = true
        Task {
            defer { working = false }
            do {
                if !creating {
                    try await Backend.signIn(name, password: password)
                } else if try await !Backend.signUp(
                    email: name, username: chosen, password: password)
                {
                    creating = false
                    password = ""
                    show("Check your email to confirm your account, then sign in.", isError: false)
                }
            } catch {
                show(error.localizedDescription)
            }
        }
    }

    private func problem(with username: String) -> String? {
        if username.count < 2 { return "Username must be at least 2 characters" }
        if username.wholeMatch(of: /[a-zA-Z0-9_]{1,30}/) == nil {
            return "Username can only contain up to 30 letters, numbers and underscores"
        }
        if password.count < 6 { return "Password must be at least 6 characters" }
        return nil
    }

    private func show(_ text: String, isError: Bool = true) {
        message = text
        self.isError = isError
    }
}
