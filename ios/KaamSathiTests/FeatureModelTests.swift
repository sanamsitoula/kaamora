import XCTest
@testable import KaamSathi

@MainActor
final class FeatureModelTests: XCTestCase {
    private static let service = CatalogService(
        id: 3,
        category: 1,
        categoryName: "Home",
        name: "Cleaning",
        description: nil,
        hourlyRatePaisa: 50_000,
        minDurationMinutes: 60,
        isHomeVisit: true,
        isActive: true
    )

    private static let created = "/api/v1/bookings"

    /// Answers the calls the booking form makes. `createReply` answers the new booking.
    private func startBookingServer(createReply: StubReply) {
        StubServer.shared.reset { request in
            switch request.path {
            case "/api/v1/catalog/zones":
                return StubReply(status: 200, body: "[{\"id\": 2, \"name\": \"Lalitpur\"}]")
            case "/api/v1/profiles/customer":
                let body = "{\"default_address\": \"Jhamsikhel 4\", \"default_zone\": 2}"
                return StubReply(status: 200, body: body)
            case "/api/v1/bookings/quote":
                return StubReply(status: 200, body: "{\"price_paisa\": 50000}")
            default:
                return createReply
            }
        }
    }

    private func makeForm() async throws -> BookingFormModel {
        let stack = try TestStack(refreshToken: nil)
        try await stack.tokens.startSession(TokenPair(access: "access", refresh: "refresh"))
        let dependencies = AppDependencies(
            appInfo: LiveAppInfoService(api: stack.api),
            auth: LiveAuthService(api: stack.api, tokens: stack.tokens),
            catalog: LiveCatalogService(api: stack.api),
            bookings: LiveBookingService(api: stack.api),
            shifts: LiveShiftService(api: stack.api),
            profiles: LiveProfileService(api: stack.api),
            verification: LiveVerificationService(api: stack.api),
            activity: LiveActivityService(api: stack.api),
            documents: DocumentPreparer()
        )
        let form = BookingFormModel(service: Self.service, dependencies: dependencies)
        await form.load()
        await form.loadQuote()
        return form
    }

    func testRetryReusesTheKeyAndSuccessMakesANewOne() async throws {
        startBookingServer(
            createReply: StubReply(status: 0, failure: URLError.Code.timedOut)
        )
        let form = try await makeForm()
        XCTAssertTrue(form.canSubmit)

        let first = await form.submit()
        let second = await form.submit()
        XCTAssertNil(first)
        XCTAssertNil(second)
        XCTAssertNotNil(form.failure)
        let retried = StubServer.shared.requests(to: Self.created).map { $0.idempotencyKey }
        XCTAssertEqual(retried.count, 2)
        XCTAssertNotNil(retried[0])
        XCTAssertEqual(retried[0], retried[1])

        startBookingServer(createReply: StubReply(status: 201, body: Samples.booking))
        let third = await form.submit()
        let fourth = await form.submit()
        XCTAssertEqual(third?.id, 12)
        XCTAssertEqual(fourth?.id, 12)
        let sent = StubServer.shared.requests(to: Self.created).map { $0.idempotencyKey }
        XCTAssertEqual(sent.count, 2)
        XCTAssertEqual(sent[0], retried[0])
        XCTAssertNotEqual(sent[0], sent[1])
    }

    private static func conflict(code: String, message: String) -> StubReply {
        let body = "{\"error\": {\"code\": \"\(code)\", \"message\": \"\(message)\"}}"
        return StubReply(status: 409, body: body)
    }

    func testOrdinaryConflictShowsOnlyTheServerMessage() async throws {
        let message = "The rate is being updated."
        startBookingServer(createReply: Self.conflict(code: "conflict", message: message))
        let form = try await makeForm()
        _ = await form.submit()
        XCTAssertEqual(form.failure?.message, message)
    }

    func testReusedKeyPointsToBookings() async throws {
        let message = "Your earlier request went through."
        let reply = Self.conflict(code: "idempotency_key_reused", message: message)
        startBookingServer(createReply: reply)
        let form = try await makeForm()
        let booking = await form.submit()
        XCTAssertNil(booking)
        let shown = try XCTUnwrap(form.failure?.message)
        XCTAssertTrue(shown.hasPrefix(message))
        XCTAssertTrue(shown.contains("under Bookings"))
    }

    func testAStartTimeThatPassesIsReported() async throws {
        startBookingServer(createReply: StubReply(status: 500))
        let form = try await makeForm()
        let later = form.startsAt.addingTimeInterval(60)
        form.updateStartLimits(now: later)
        XCTAssertEqual(form.earliestStart, later)
        XCTAssertEqual(form.startsAt, later)
        XCTAssertNotNil(form.failure?.text(for: "starts_at"))
    }

    func testShiftKnowsAnEarlierApplication() async throws {
        let applications = Samples.page(of: Samples.application, next: nil)
        StubServer.shared.reset { request in
            let isList = request.path == "/api/v1/applications"
            return StubReply(status: 200, body: isList ? applications : Samples.shift)
        }
        let stack = try TestStack(refreshToken: nil)
        try await stack.tokens.startSession(TokenPair(access: "access", refresh: "refresh"))
        let shift = try Samples.decode(Shift.self, from: Samples.shift)
        let model = ShiftDetailModel(shift: shift, service: LiveShiftService(api: stack.api))
        XCTAssertFalse(model.hasApplied)
        await model.load()
        XCTAssertTrue(model.hasApplied)
        XCTAssertFalse(model.isCheckingApplication)
    }

    func testStudentReportsAProblemWithAShift() async throws {
        StubServer.shared.reset { _ in StubReply(status: 201, body: Samples.shiftDispute) }
        let stack = try TestStack(refreshToken: nil)
        try await stack.tokens.startSession(TokenPair(access: "access", refresh: "refresh"))
        let application = try Samples.decode(ShiftApplication.self, from: Samples.application)
        let service = LiveShiftService(api: stack.api)
        let model = ApplicationDetailModel(application: application, service: service)
        XCTAssertTrue(model.canDispute)
        let failure = await model.raiseDispute(reason: "Nobody was there.")
        XCTAssertNil(failure)
        XCTAssertEqual(model.disputes.map { $0.id }, [6])
        let sent = StubServer.shared.requests(to: "/api/v1/disputes")
        XCTAssertEqual(sent.first?.body.contains("\"shift\":5"), true)
    }

    func testFailedRefreshKeepsTheLoadedList() async throws {
        let page = Samples.page(of: Samples.shift, next: nil)
        StubServer.shared.reset { _ in StubReply(status: 200, body: page) }
        let stack = try TestStack(refreshToken: nil)
        try await stack.tokens.startSession(TokenPair(access: "access", refresh: "refresh"))
        let service = LiveShiftService(api: stack.api)
        let list = PagedListModel<Shift>(source: { number in
            try await service.shifts(zoneID: nil, page: number)
        })
        await list.reload()
        XCTAssertEqual(list.items.count, 1)

        StubServer.shared.reset { _ in
            StubReply(status: 0, failure: URLError.Code.notConnectedToInternet)
        }
        await list.reload()

        XCTAssertEqual(list.items.count, 1)
        XCTAssertEqual(list.phase, .loaded)
        XCTAssertEqual(list.notice, APIError.offline.message)
    }

    func testVersionCheckBlocksOnlyOnAClearAnswer() async throws {
        StubServer.shared.reset { _ in StubReply(status: 404) }
        let stack = try TestStack(refreshToken: nil)
        let service = LiveAppInfoService(api: stack.api)
        let model = AppInfoModel(service: service, installedVersion: "0.9.0")
        await model.refresh()
        XCTAssertFalse(model.requiresUpdate)

        StubServer.shared.reset { _ in StubReply(status: 200, body: Samples.appVersion) }
        await model.refresh()
        XCTAssertTrue(model.requiresUpdate)
        XCTAssertNil(model.storeURL)
        XCTAssertEqual(model.privacyPolicyURL?.absoluteString, "https://example.com/privacy")
    }
}
