import XCTest
@testable import KaamSathi

final class MoneyTests: XCTestCase {
    func testWholeRupeesHaveNoDecimals() {
        XCTAssertEqual(Money.text(paisa: 125_000), "NPR 1,250")
        XCTAssertEqual(Money.text(paisa: 0), "NPR 0")
        XCTAssertEqual(Money.text(paisa: 99_900), "NPR 999")
    }

    func testPaisaShowsTwoDecimals() {
        XCTAssertEqual(Money.text(paisa: 125_050), "NPR 1,250.50")
        XCTAssertEqual(Money.text(paisa: 5), "NPR 0.05")
    }

    func testLargeAndNegativeAmounts() {
        XCTAssertEqual(Money.text(paisa: 123_456_789), "NPR 1,234,567.89")
        XCTAssertEqual(Money.text(paisa: -50_000), "NPR -500")
    }
}

final class KathmanduTimeTests: XCTestCase {
    func testShowsNepalTimeForUTCInput() throws {
        let date = try XCTUnwrap(KathmanduTime.parseTimestamp("2026-01-03T04:15:00Z"))
        XCTAssertEqual(KathmanduTime.dateTime(date), "Sat 3 Jan, 10:00")
    }

    func testReadsOffsetAndMicroseconds() throws {
        let plain = try XCTUnwrap(KathmanduTime.parseTimestamp("2026-01-03T10:00:00+05:45"))
        let precise = try XCTUnwrap(
            KathmanduTime.parseTimestamp("2026-01-03T10:00:00.123456+05:45")
        )
        XCTAssertEqual(plain, precise)
        XCTAssertEqual(KathmanduTime.time(plain), "10:00")
    }

    func testRejectsTextThatIsNotATime() {
        XCTAssertNil(KathmanduTime.parseTimestamp("tomorrow"))
    }

    func testRangeRepeatsTheDateOnlyWhenTheDayChanges() throws {
        let start = try XCTUnwrap(KathmanduTime.parseTimestamp("2026-01-03T22:00:00+05:45"))
        let sameDay = start.addingTimeInterval(3_600)
        let nextDay = start.addingTimeInterval(3 * 3_600)
        XCTAssertEqual(KathmanduTime.range(from: start, to: sameDay), "Sat 3 Jan, 22:00 to 23:00")
        XCTAssertEqual(
            KathmanduTime.range(from: start, to: nextDay),
            "Sat 3 Jan, 22:00 to Sun 4 Jan, 01:00"
        )
    }

    func testDayValueSurvivesARoundTrip() throws {
        let date = try XCTUnwrap(KathmanduTime.parseDay("2004-05-07"))
        XCTAssertEqual(KathmanduTime.dayValue(date), "2004-05-07")
    }

    func testDurations() {
        XCTAssertEqual(KathmanduTime.duration(minutes: 45), "45 min")
        XCTAssertEqual(KathmanduTime.duration(minutes: 120), "2 h")
        XCTAssertEqual(KathmanduTime.duration(minutes: 150), "2 h 30 min")
    }
}

final class AppVersionTests: XCTestCase {
    func testComparesNumbersNotText() {
        XCTAssertTrue(AppInfoModel.isOutdated("1.9.0", minimum: "1.10.0"))
        XCTAssertFalse(AppInfoModel.isOutdated("1.10.0", minimum: "1.9.9"))
        XCTAssertFalse(AppInfoModel.isOutdated("1.2.3", minimum: "1.2.3"))
    }

    func testUnreadableVersionsNeverBlock() {
        XCTAssertFalse(AppInfoModel.isOutdated("1.0.0", minimum: ""))
        XCTAssertFalse(AppInfoModel.isOutdated("", minimum: "2.0.0"))
        XCTAssertFalse(AppInfoModel.isOutdated("1.0.0", minimum: "2.x.0"))
    }

    func testOnlyHTTPSAddressesAreOpened() {
        XCTAssertNotNil(AppInfoModel.secureURL("https://apps.apple.com/app/id1"))
        XCTAssertNil(AppInfoModel.secureURL("http://example.com"))
        XCTAssertNil(AppInfoModel.secureURL("javascript:alert(1)"))
        XCTAssertNil(AppInfoModel.secureURL(""))
    }
}
