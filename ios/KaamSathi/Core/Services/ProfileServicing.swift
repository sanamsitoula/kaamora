import Foundation

protocol ProfileServicing: Sendable {
    func studentProfile() async throws -> StudentProfile
    func updateStudentProfile(_ body: StudentProfileUpdateBody) async throws -> StudentProfile
    func customerProfile() async throws -> CustomerProfile
    func updateCustomerProfile(_ body: CustomerProfileUpdateBody) async throws -> CustomerProfile
    func availability() async throws -> [Availability]
    func addAvailability(_ body: AvailabilityBody) async throws -> Availability
    func deleteAvailability(id: Int) async throws
}

struct LiveProfileService: ProfileServicing {
    let api: any APIRequesting

    func studentProfile() async throws -> StudentProfile {
        try await api.send(APIRequest<StudentProfile>.get("profiles/student/"))
    }

    func updateStudentProfile(_ body: StudentProfileUpdateBody) async throws -> StudentProfile {
        try await api.send(APIRequest<StudentProfile>.patch("profiles/student/", json: body))
    }

    func customerProfile() async throws -> CustomerProfile {
        try await api.send(APIRequest<CustomerProfile>.get("profiles/customer/"))
    }

    func updateCustomerProfile(_ body: CustomerProfileUpdateBody) async throws -> CustomerProfile {
        try await api.send(APIRequest<CustomerProfile>.patch("profiles/customer/", json: body))
    }

    func availability() async throws -> [Availability] {
        try await api.send(APIRequest<[Availability]>.get("profiles/student/availability/"))
    }

    func addAvailability(_ body: AvailabilityBody) async throws -> Availability {
        try await api.send(
            APIRequest<Availability>.post("profiles/student/availability/", json: body)
        )
    }

    func deleteAvailability(id: Int) async throws {
        _ = try await api.send(
            APIRequest<EmptyResponse>.delete("profiles/student/availability/\(id)/")
        )
    }
}
