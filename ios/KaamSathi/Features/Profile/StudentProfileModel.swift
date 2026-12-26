import Foundation
import Observation

/// The choices offered for skills and areas.
struct ProfileChoices: Sendable {
    let skills: [ServiceCategory]
    let zones: [Zone]
}

@MainActor
@Observable
final class StudentProfileModel {
    private(set) var state: LoadState<ProfileChoices> = .loading
    private(set) var isLocked = false
    private(set) var isSaving = false
    private(set) var isSaved = false
    private(set) var failure: FormFailure?

    var hasBirthDate = false
    var birthDate: Date
    var college = ""
    var bio = ""
    var skillIDs: Set<Int> = []
    var zoneIDs: Set<Int> = []

    let earliestBirthDate: Date
    let latestBirthDate: Date

    private let profiles: any ProfileServicing
    private let catalog: any CatalogServicing

    init(profiles: any ProfileServicing, catalog: any CatalogServicing, now: Date = Date()) {
        self.profiles = profiles
        self.catalog = catalog
        self.latestBirthDate = now
        self.earliestBirthDate = KathmanduTime.parseDay("1940-01-01") ?? now
        self.birthDate = KathmanduTime.parseDay("2005-01-01") ?? now
    }

    func load() async {
        if state.value != nil {
            return
        }
        state = .loading
        do {
            let skills = try await catalog.categories()
            let zones = try await catalog.zones()
            let profile = try await profiles.studentProfile()
            show(profile)
            state = .loaded(ProfileChoices(skills: skills, zones: zones))
        } catch {
            let apiError = APIError(error)
            if apiError != .cancelled {
                state = .failed(apiError.message)
            }
        }
    }

    func save() async {
        isSaving = true
        isSaved = false
        failure = nil
        defer { isSaving = false }
        do {
            show(try await profiles.updateStudentProfile(makeUpdate()))
            isSaved = true
        } catch {
            failure = FormFailure(APIError(error))
        }
    }

    func toggleSkill(_ id: Int) {
        skillIDs = Self.toggled(id, in: skillIDs)
    }

    func toggleZone(_ id: Int) {
        zoneIDs = Self.toggled(id, in: zoneIDs)
    }

    /// Checked details are left out while the API has them locked.
    private func makeUpdate() -> StudentProfileUpdateBody {
        let birthDay = hasBirthDate ? KathmanduTime.dayValue(birthDate) : nil
        let trimmedCollege = college.trimmingCharacters(in: .whitespacesAndNewlines)
        return StudentProfileUpdateBody(
            dateOfBirth: isLocked ? nil : birthDay,
            college: isLocked ? nil : trimmedCollege,
            bio: bio.trimmingCharacters(in: .whitespacesAndNewlines),
            skills: skillIDs.sorted(),
            zones: zoneIDs.sorted()
        )
    }

    private func show(_ profile: StudentProfile) {
        if let text = profile.dateOfBirth, let date = KathmanduTime.parseDay(text) {
            birthDate = date
            hasBirthDate = true
        }
        college = profile.college ?? ""
        bio = profile.bio ?? ""
        skillIDs = Set(profile.skills ?? [])
        zoneIDs = Set(profile.zones ?? [])
        isLocked = profile.verificationStatus.isLocked
    }

    private static func toggled(_ id: Int, in ids: Set<Int>) -> Set<Int> {
        ids.contains(id) ? ids.subtracting([id]) : ids.union([id])
    }
}
