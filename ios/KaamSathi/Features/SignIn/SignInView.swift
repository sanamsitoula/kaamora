import SwiftUI

struct SignInView: View {
    @Environment(SessionModel.self) private var session
    @State private var model: SignInModel

    init(auth: any AuthServicing) {
        _model = State(initialValue: SignInModel(auth: auth))
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    if let notice = session.notice {
                        MessageBanner(notice.text, kind: notice.isProblem ? .error : .success)
                    }
                    currentStep
                    PrivacyPolicyLink()
                }
                .padding(20)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .background(KSColor.background)
            .navigationTitle("KaamSathi")
        }
        .hiddenInAppSwitcher()
    }

    @ViewBuilder
    private var currentStep: some View {
        switch model.step {
        case .phone:
            PhoneStepView(model: model)
        case .code:
            CodeStepView(model: model)
        case .signUp:
            SignUpStepView(model: model)
        }
    }
}

private struct PhoneStepView: View {
    @Bindable var model: SignInModel

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Sign in with your mobile number. We send you a code by SMS.")
                .foregroundStyle(KSColor.ink)
            FormField("Mobile number", error: model.failure?.text(for: "phone")) {
                TextField("98XXXXXXXX", text: $model.phone)
                    .keyboardType(.phonePad)
                    .textContentType(.telephoneNumber)
                    .textFieldStyle(.roundedBorder)
                    .accessibilityLabel("Mobile number")
            }
            if let message = model.failure?.banner(besides: ["phone"]) {
                MessageBanner(message)
            }
            Button {
                Task { await model.requestCode() }
            } label: {
                BusyLabel(title: "Send code", isBusy: model.isBusy)
            }
            .buttonStyle(PrimaryButtonStyle())
            .disabled(!model.canSendCode)
        }
    }
}

private struct CodeStepView: View {
    @Environment(SessionModel.self) private var session
    @Bindable var model: SignInModel

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Enter the 6-digit code sent to \(model.phone).")
                .foregroundStyle(KSColor.ink)
            FormField("Code", error: model.failure?.text(for: "code")) {
                TextField("6 digits", text: $model.code)
                    .keyboardType(.numberPad)
                    .textContentType(.oneTimeCode)
                    .font(.title2.monospacedDigit())
                    .textFieldStyle(.roundedBorder)
                    .accessibilityLabel("Code")
                    .onChange(of: model.code) {
                        model.keepOnlyCodeDigits()
                    }
            }
            messages
            Button {
                Task { await verify() }
            } label: {
                BusyLabel(title: "Sign in", isBusy: model.isBusy)
            }
            .buttonStyle(PrimaryButtonStyle())
            .disabled(!model.canVerify)
            otherChoices
        }
    }

    @ViewBuilder
    private var messages: some View {
        if let debugCode = model.debugCode {
            Text("Development server code: \(debugCode)")
                .font(.subheadline.monospacedDigit())
                .foregroundStyle(KSColor.inkMuted)
        }
        if let info = model.info {
            MessageBanner(info, kind: .success)
        }
        if let message = model.failure?.banner(besides: ["code"]) {
            MessageBanner(message)
        }
    }

    private var otherChoices: some View {
        VStack(spacing: 12) {
            Button("Send a new code") {
                Task { await model.requestCode() }
            }
            .buttonStyle(SecondaryButtonStyle())
            Button("Use another number") {
                model.changePhone()
            }
            .buttonStyle(SecondaryButtonStyle())
        }
        .disabled(model.isBusy)
    }

    private func verify() async {
        if let user = await model.verifyCode() {
            session.didSignIn(user)
        }
    }
}

private struct SignUpStepView: View {
    @Environment(SessionModel.self) private var session
    @Bindable var model: SignInModel

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("This number is new here. Tell us who you are.")
                .foregroundStyle(KSColor.ink)
            FormField("I want to", error: model.failure?.text(for: "role")) {
                Picker("I want to", selection: $model.role) {
                    Text("Book help").tag(UserRole.customer)
                    Text("Work as a student").tag(UserRole.student)
                }
                .pickerStyle(.segmented)
            }
            FormField("Full name", error: model.failure?.text(for: "full_name")) {
                TextField("Name on your citizenship", text: $model.fullName)
                    .textContentType(.name)
                    .textFieldStyle(.roundedBorder)
                    .accessibilityLabel("Full name")
            }
            Text("To post shifts for a business, create the account on the KaamSathi website.")
                .font(.subheadline)
                .foregroundStyle(KSColor.inkMuted)
            if let message = model.failure?.banner(besides: ["role", "full_name"]) {
                MessageBanner(message)
            }
            buttons
        }
    }

    private var buttons: some View {
        VStack(spacing: 12) {
            Button {
                Task { await finish() }
            } label: {
                BusyLabel(title: "Create account", isBusy: model.isBusy)
            }
            .buttonStyle(PrimaryButtonStyle())
            .disabled(!model.canSignUp)
            Button("Enter the code again") {
                model.enterCodeAgain()
            }
            .buttonStyle(SecondaryButtonStyle())
            .disabled(model.isBusy)
        }
    }

    private func finish() async {
        if let user = await model.finishSignUp() {
            session.didSignIn(user)
        }
    }
}
