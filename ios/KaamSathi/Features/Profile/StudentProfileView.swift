import SwiftUI

struct StudentProfileView: View {
    @State private var model: StudentProfileModel

    init(profiles: any ProfileServicing, catalog: any CatalogServicing) {
        _model = State(initialValue: StudentProfileModel(profiles: profiles, catalog: catalog))
    }

    var body: some View {
        ZStack {
            content
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(KSColor.background)
        .navigationTitle("Student profile")
        .navigationBarTitleDisplayMode(.inline)
        .task {
            await model.load()
        }
        .hiddenInAppSwitcher()
    }

    @ViewBuilder
    private var content: some View {
        switch model.state {
        case .loading:
            LoadingStateView()
        case .failed(let message):
            ErrorStateView(message: message) {
                await model.load()
            }
        case .loaded(let choices):
            form(choices)
        }
    }

    private func form(_ choices: ProfileChoices) -> some View {
        Form {
            CheckedDetailsSection(model: model)
            AboutSection(model: model)
            Section("Skills") {
                if let error = model.failure?.text(for: "skills") {
                    MessageBanner(error)
                }
                ForEach(choices.skills) { skill in
                    ChoiceRow(title: skill.name, isChosen: model.skillIDs.contains(skill.id)) {
                        model.toggleSkill(skill.id)
                    }
                }
            }
            Section("Areas you can work in") {
                if let error = model.failure?.text(for: "zones") {
                    MessageBanner(error)
                }
                ForEach(choices.zones) { zone in
                    ChoiceRow(title: zone.name, isChosen: model.zoneIDs.contains(zone.id)) {
                        model.toggleZone(zone.id)
                    }
                }
            }
            saveSection
        }
        .ksFormBackground()
    }

    private static let shownFields = ["date_of_birth", "college", "bio", "skills", "zones"]

    private var saveSection: some View {
        Section {
            if let banner = model.failure?.banner(besides: Self.shownFields) {
                MessageBanner(banner)
            }
            if model.isSaved {
                MessageBanner("Saved.", kind: .success)
            }
            Button {
                Task { await model.save() }
            } label: {
                BusyLabel(title: "Save profile", isBusy: model.isSaving)
            }
            .buttonStyle(PrimaryButtonStyle())
            .disabled(model.isSaving)
        }
        .listRowBackground(Color.clear)
    }
}

/// Date of birth and college, which our team checks against the documents.
private struct CheckedDetailsSection: View {
    @Bindable var model: StudentProfileModel

    var body: some View {
        Section {
            FormField("Date of birth", error: model.failure?.text(for: "date_of_birth")) {
                if model.hasBirthDate {
                    datePicker
                } else {
                    Button("Add date of birth") {
                        model.hasBirthDate = true
                    }
                }
            }
            FormField("College", error: model.failure?.text(for: "college")) {
                TextField("College name", text: $model.college)
                    .accessibilityLabel("College")
            }
        } header: {
            Text("Checked details")
        } footer: {
            Text(footerText)
        }
        .disabled(model.isLocked)
    }

    private var datePicker: some View {
        DatePicker(
            "Date of birth",
            selection: $model.birthDate,
            in: model.earliestBirthDate...model.latestBirthDate,
            displayedComponents: [.date]
        )
        .environment(\.timeZone, KathmanduTime.timeZone)
        .environment(\.calendar, KathmanduTime.calendar)
    }

    private var footerText: String {
        model.isLocked
            ? "Locked during and after verification."
            : "Enter these as they appear on your documents. They lock once you send for review."
    }
}

private struct AboutSection: View {
    @Bindable var model: StudentProfileModel

    var body: some View {
        Section("About you") {
            FormField("Short introduction", error: model.failure?.text(for: "bio")) {
                TextField("What you do well", text: $model.bio, axis: .vertical)
                    .lineLimit(3...8)
                    .accessibilityLabel("Short introduction")
            }
        }
    }
}

private struct ChoiceRow: View {
    let title: String
    let isChosen: Bool
    let toggle: @MainActor () -> Void

    var body: some View {
        Button {
            toggle()
        } label: {
            HStack {
                Text(title)
                    .foregroundStyle(KSColor.ink)
                Spacer()
                if isChosen {
                    Image(systemName: "checkmark")
                        .foregroundStyle(KSColor.primary)
                }
            }
            .frame(minHeight: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(title)
        .accessibilityAddTraits(isChosen ? .isSelected : [])
    }
}
