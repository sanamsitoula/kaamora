import XCTest
@testable import KaamSathi

final class ModelDecodingTests: XCTestCase {
    func testUser() throws {
        let user = try Samples.decode(User.self, from: Samples.user)
        XCTAssertEqual(user.role, .student)
        XCTAssertEqual(user.displayName, "Asha Rai")
    }

    func testBooking() throws {
        let booking = try Samples.decode(Booking.self, from: Samples.booking)
        XCTAssertEqual(booking.status, .inProgress)
        XCTAssertNil(booking.student)
        XCTAssertNil(booking.customer.phone)
        XCTAssertNil(booking.payoutPaisa)
        XCTAssertEqual(booking.duePaisa, 125_000)
        XCTAssertEqual(booking.placeText, "Jhamsikhel 4, Lalitpur")
        XCTAssertEqual(booking.events.first?.fromStatus, "")
        XCTAssertEqual(booking.moneyText(isStudent: false), "NPR 1,250")
        XCTAssertEqual(KathmanduTime.dateTime(booking.startsAt), "Sat 3 Jan, 10:00")
    }

    func testUnknownStatusDoesNotBreakTheList() throws {
        let json = Samples.booking.replacingOccurrences(of: "in_progress", with: "paused")
        let booking = try Samples.decode(Booking.self, from: json)
        XCTAssertEqual(booking.status, .unknown)
    }

    func testHiddenAddressShowsTheAreaOnly() throws {
        let bookingJSON = Samples.booking
            .replacingOccurrences(of: "\"Jhamsikhel 4\"", with: "null")
            .replacingOccurrences(of: "\"due_paisa\": 125000", with: "\"due_paisa\": null")
        let booking = try Samples.decode(Booking.self, from: bookingJSON)
        XCTAssertNil(booking.duePaisa)
        XCTAssertEqual(booking.placeText, "Lalitpur")
        let shiftJSON = Samples.shift
            .replacingOccurrences(of: "\"Mangal Bazar\"", with: "null")
        let shift = try Samples.decode(Shift.self, from: shiftJSON)
        XCTAssertEqual(shift.placeText, "Patan")
    }

    func testVoidAndUnknownPayoutsDecode() throws {
        let void = Samples.pendingPayout.replacingOccurrences(of: "pending", with: "void")
        XCTAssertEqual(try Samples.decode(Payout.self, from: void).status, .void)
        let other = Samples.pendingPayout.replacingOccurrences(of: "pending", with: "held")
        XCTAssertEqual(try Samples.decode(Payout.self, from: other).status, .unknown)
    }

    func testApplicationWithItsShift() throws {
        let application = try Samples.decode(ShiftApplication.self, from: Samples.application)
        XCTAssertEqual(application.status, .noShow)
        XCTAssertEqual(application.shift.hourlyPayPaisa, 20_000)
        XCTAssertNil(application.checkedInAt)
    }

    func testPendingPayoutHasNoMethod() throws {
        let payout = try Samples.decode(Payout.self, from: Samples.pendingPayout)
        XCTAssertEqual(payout.status, .pending)
        XCTAssertEqual(payout.methodName, "")
        XCTAssertNil(payout.paidAt)
    }

    func testStudentProfileAndVerification() throws {
        let profile = try Samples.decode(StudentProfile.self, from: Samples.studentProfile)
        XCTAssertEqual(profile.dateOfBirth, "2004-05-17")
        XCTAssertTrue(profile.verificationStatus.isLocked)
        let document = try Samples.decode(KycDocument.self, from: Samples.kycDocument)
        XCTAssertEqual(document.docType, .studentID)
        let status = try Samples.decode(KycStatus.self, from: Samples.kycStatus)
        XCTAssertEqual(status.status, .unsubmitted)
    }

    func testPageKnowsWhetherThereIsMore() throws {
        let last = Samples.page(of: Samples.shift, next: nil)
        let first = Samples.page(of: Samples.shift, next: "http://localhost/api/v1/shifts/?page=2")
        XCTAssertFalse(try Samples.decode(Page<Shift>.self, from: last).hasMore)
        XCTAssertTrue(try Samples.decode(Page<Shift>.self, from: first).hasMore)
    }

    func testClearingTheDefaultAreaSendsNull() throws {
        let body = CustomerProfileUpdateBody(defaultAddress: "Patan", defaultZone: nil)
        let data = try JSONCoding.encoder().encode(body)
        let json = try JSONSerialization.jsonObject(with: data)
        let object = try XCTUnwrap(json as? [String: Any])
        XCTAssertTrue(object["default_zone"] is NSNull)
    }

    func testDisputeNamesOnlyItsSubject() throws {
        let body = DisputeCreateBody.shift(5, reason: "Nobody was there.")
        let data = try JSONCoding.encoder().encode(body)
        let json = try JSONSerialization.jsonObject(with: data)
        let object = try XCTUnwrap(json as? [String: Any])
        XCTAssertEqual(object["shift"] as? Int, 5)
        XCTAssertNil(object["booking"])
    }

    func testLockedProfileDetailsAreLeftOut() throws {
        let body = StudentProfileUpdateBody(
            dateOfBirth: nil, college: nil, bio: "", skills: [], zones: [1]
        )
        let data = try JSONCoding.encoder().encode(body)
        let json = try JSONSerialization.jsonObject(with: data)
        let object = try XCTUnwrap(json as? [String: Any])
        XCTAssertNil(object["date_of_birth"])
        XCTAssertNil(object["college"])
        XCTAssertNotNil(object["bio"])
    }
}

final class ErrorDecodingTests: XCTestCase {
    func testValidationErrorKeepsMessageAndFieldNames() {
        let json = """
        {"error": {"code": "validation_error", "message": "Choose a time in the future.",
         "fields": {"starts_at": ["Choose a time in the future."]}}}
        """
        let error = APIError.server(ServerError(status: 400, body: Data(json.utf8)))
        XCTAssertEqual(error.message, "Choose a time in the future.")
        XCTAssertEqual(error.fields["starts_at"], ["Choose a time in the future."])

        let failure = FormFailure(error)
        XCTAssertNil(failure.banner(besides: ["starts_at"]))
        XCTAssertEqual(failure.banner(besides: ["zone"]), "Choose a time in the future.")
    }

    func testUnexpectedFieldShapeStillShowsTheMessage() {
        let json = """
        {"error": {"code": "validation_error", "message": "Invalid.",
         "fields": {"items": {"0": ["Bad"]}, "note": "Too long"}}}
        """
        let error = ServerError(status: 400, body: Data(json.utf8))
        XCTAssertEqual(error.message, "Invalid.")
        XCTAssertEqual(error.fields["note"], ["Too long"])
        XCTAssertEqual(error.fields["items"], [])
    }

    func testBodyThatIsNotJSONGetsASafeMessage() {
        let error = ServerError(status: 502, body: Data("<html>Bad gateway</html>".utf8))
        XCTAssertFalse(error.message.contains("html"))
        XCTAssertFalse(error.message.isEmpty)
    }

    func testConnectionErrorsAreToldApart() {
        XCTAssertEqual(APIError(URLError(.notConnectedToInternet)), .offline)
        XCTAssertEqual(APIError(URLError(.timedOut)), .timedOut)
        XCTAssertEqual(APIError(URLError(.cannotConnectToHost)), .network)
        XCTAssertEqual(APIError(URLError(.cancelled)), .cancelled)
        XCTAssertEqual(APIError(CancellationError()), .cancelled)
        XCTAssertFalse(APIError.offline.hasUnknownOutcome)
        XCTAssertTrue(APIError.timedOut.hasUnknownOutcome)
        let busy = APIError.server(ServerError(status: 503, code: "busy", message: "Busy."))
        XCTAssertFalse(busy.hasUnknownOutcome)
    }
}
