import SwiftUI

struct AccountView: View {
    @Environment(SessionModel.self) private var session
    @State private var isConfirmingSignOut = false

    private let user: User
    private let dependencies: AppDependencies

    init(user: User, dependencies: AppDependencies) {
        self.user = user
        self.dependencies = dependencies
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("Account") {
                    LabeledContent("Name", value: user.fullName ?? "")
                    LabeledContent("Mobile", value: user.phone)
                    NavigationLink("Edit name") {
                        EditNameView(user: user, auth: dependencies.auth)
                    }
                }
                roleSection
                Section {
                    Button("Sign out", role: .destructive) {
                        isConfirmingSignOut = true
                    }
                    .frame(minHeight: 44)
                    NavigationLink("Delete account") {
                        DeleteAccountView()
                    }
                }
                PrivacyPolicyLink()
            }
            .ksFormBackground()
            .navigationTitle("Account")
            .confirmationDialog(
                "Sign out of KaamSathi?",
                isPresented: $isConfirmingSignOut,
                titleVisibility: .visible
            ) {
                Button("Sign out", role: .destructive) {
                    Task { await session.signOut() }
                }
                Button("Stay signed in", role: .cancel) {}
            }
        }
    }

    @ViewBuilder
    private var roleSection: some View {
        if user.role == .student {
            Section("Work") {
                NavigationLink("Verification") {
                    VerificationView(
                        service: dependencies.verification,
                        preparer: dependencies.documents
                    )
                }
                NavigationLink("Student profile") {
                    StudentProfileView(
                        profiles: dependencies.profiles,
                        catalog: dependencies.catalog
                    )
                }
                NavigationLink("Availability") {
                    AvailabilityView(service: dependencies.profiles)
                }
            }
        } else {
            Section("Booking") {
                NavigationLink("Default address") {
                    CustomerProfileView(
                        profiles: dependencies.profiles,
                        catalog: dependencies.catalog
                    )
                }
            }
        }
    }
}

struct EditNameView: View {
    @Environment(SessionModel.self) private var session
    @Environment(\.dismiss) private var dismiss
    @State private var name: String
    @State private var isSaving = false
    @State private var failure: FormFailure?

    private let auth: any AuthServicing

    init(user: User, auth: any AuthServicing) {
        self.auth = auth
        _name = State(initialValue: user.fullName ?? "")
    }

    var body: some View {
        Form {
            Section {
                FormField("Full name", error: failure?.text(for: "full_name")) {
                    TextField("Full name", text: $name)
                        .textContentType(.name)
                }
                if let message = failure?.banner(besides: ["full_name"]) {
                    MessageBanner(message)
                }
            }
            Section {
                Button {
                    Task { await save() }
                } label: {
                    BusyLabel(title: "Save name", isBusy: isSaving)
                }
                .frame(minHeight: 44)
                .disabled(isSaving || trimmedName.isEmpty)
            }
        }
        .ksFormBackground()
        .navigationTitle("Edit name")
        .navigationBarTitleDisplayMode(.inline)
    }

    private var trimmedName: String {
        name.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private func save() async {
        isSaving = true
        failure = nil
        defer { isSaving = false }
        do {
            let user = try await auth.updateName(trimmedName)
            session.didUpdate(user)
            dismiss()
        } catch {
            failure = FormFailure(APIError(error))
        }
    }
}
