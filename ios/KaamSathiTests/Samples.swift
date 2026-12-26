import Foundation
@testable import KaamSathi

/// JSON shaped like docs/openapi.yaml.
enum Samples {
    static let user = """
    {"id": 7, "phone": "+9779841234567", "full_name": "Asha Rai", "role": "student",
     "is_staff": false, "created_at": "2026-01-01T09:00:00.654321+05:45"}
    """

    static let booking = """
    {"id": 12, "status": "in_progress", "service": 3, "service_name": "Home cleaning",
     "zone": 2, "zone_name": "Lalitpur", "address": "Jhamsikhel 4", "notes": "",
     "starts_at": "2026-01-03T10:00:00+05:45", "ends_at": "2026-01-03T12:00:00+05:45",
     "duration_minutes": 120, "is_home_visit": true,
     "customer": {"id": 1, "full_name": "Bina Shah", "phone": null},
     "student": null, "price_paisa": 125000, "payout_paisa": null, "paid_paisa": 0,
     "due_paisa": 125000,
     "has_reviewed": false,
     "events": [{"from_status": "", "to_status": "requested", "note": "",
                 "created_at": "2026-01-01T09:00:00.1+05:45"}],
     "created_at": "2026-01-01T09:00:00+05:45"}
    """

    static let shift = """
    {"id": 5, "job": 4, "job_title": "Event helper", "description": "Set up chairs",
     "business_name": "Momo House", "zone_name": "Patan", "address": "Mangal Bazar",
     "is_home_visit": false, "starts_at": "2026-01-03T10:00:00+05:45",
     "ends_at": "2026-01-03T14:00:00+05:45", "headcount": 3, "approved_count": 1,
     "hourly_pay_paisa": 20000, "status": "open"}
    """

    static let application = """
    {"id": 9, "status": "no_show", "shift": \(shift), "checked_in_at": null,
     "checked_out_at": null, "paid_minutes": null, "created_at": "2026-01-01T09:00:00Z"}
    """

    static let pendingPayout = """
    {"id": 2, "title": "Event helper", "booking": null, "application": 9,
     "amount_paisa": 80000, "status": "pending", "method": null, "reference": "",
     "paid_at": null, "created_at": "2026-01-04T09:00:00+05:45"}
    """

    static let shiftDispute = """
    {"id": 6, "booking": null, "shift": 5, "reason": "Nobody was there.", "status": "open",
     "resolution": "", "resolved_at": null, "created_at": "2026-01-04T09:00:00+05:45"}
    """

    static let studentProfile = """
    {"date_of_birth": "2004-05-17", "college": "Patan College", "bio": "", "skills": [1, 2],
     "zones": [], "verification_status": "pending", "verification_note": ""}
    """

    static let kycDocument = """
    {"id": 3, "doc_type": "student_id", "content_type": "image/jpeg", "size": 1024,
     "created_at": "2026-01-01T09:00:00+05:45"}
    """

    static let kycStatus = """
    {"status": "unsubmitted", "note": "", "submitted_at": null, "reviewed_at": null}
    """

    static let appVersion = """
    {"minimum_version": "1.0.0", "latest_version": "1.2.0", "store_url": "",
     "privacy_policy_url": "https://example.com/privacy"}
    """

    static func page(of item: String, next: String?) -> String {
        let nextValue = next.map { "\"\($0)\"" } ?? "null"
        return "{\"count\": 1, \"next\": \(nextValue), \"previous\": null, \"results\": [\(item)]}"
    }

    static func decode<Value: Decodable>(_ type: Value.Type, from json: String) throws -> Value {
        try JSONCoding.decoder().decode(type, from: Data(json.utf8))
    }
}
