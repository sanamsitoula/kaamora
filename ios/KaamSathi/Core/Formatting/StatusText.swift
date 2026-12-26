import Foundation

enum StatusTone: Sendable {
    case neutral
    case waiting
    case confirmed
    case active
    case problem
}

/// Status words and their tone. Colour never carries the meaning alone.
struct StatusText: Equatable, Sendable {
    let words: String
    let tone: StatusTone

    static func booking(_ status: BookingStatus, isStudent: Bool) -> StatusText {
        switch status {
        case .requested:
            return StatusText(words: "Finding a student", tone: .waiting)
        case .assigned:
            let words = isStudent ? "Offered to you" : "Waiting for student"
            return StatusText(words: words, tone: .waiting)
        case .accepted:
            return StatusText(words: "Confirmed", tone: .confirmed)
        case .inProgress:
            return StatusText(words: "In progress", tone: .active)
        case .completed:
            return StatusText(words: "Completed", tone: .neutral)
        case .cancelled:
            return StatusText(words: "Cancelled", tone: .problem)
        case .unknown:
            return StatusText(words: "Updated", tone: .neutral)
        }
    }

    static func application(_ application: ShiftApplication) -> StatusText {
        switch application.status {
        case .applied:
            return StatusText(words: "Applied", tone: .waiting)
        case .approved:
            return approved(application)
        case .rejected:
            return StatusText(words: "Not selected", tone: .neutral)
        case .withdrawn:
            return StatusText(words: "Withdrawn", tone: .neutral)
        case .noShow:
            return StatusText(words: "Marked as no-show", tone: .problem)
        case .completed:
            return StatusText(words: "Completed", tone: .neutral)
        case .cancelled:
            return StatusText(words: "Cancelled", tone: .problem)
        case .unknown:
            return StatusText(words: "Updated", tone: .neutral)
        }
    }

    static func verification(_ status: VerificationStatus) -> StatusText {
        switch status {
        case .unsubmitted:
            return StatusText(words: "Not sent yet", tone: .waiting)
        case .pending:
            return StatusText(words: "Being reviewed", tone: .active)
        case .approved:
            return StatusText(words: "Verified", tone: .confirmed)
        case .rejected:
            return StatusText(words: "Changes needed", tone: .problem)
        case .unknown:
            return StatusText(words: "Updated", tone: .neutral)
        }
    }

    static func payout(_ status: PayoutStatus) -> StatusText {
        switch status {
        case .pending:
            return StatusText(words: "Not paid yet", tone: .waiting)
        case .paid:
            return StatusText(words: "Paid", tone: .confirmed)
        case .void:
            return StatusText(words: "Cancelled, will not be paid", tone: .problem)
        case .unknown:
            return StatusText(words: "Updated", tone: .neutral)
        }
    }

    private static func approved(_ application: ShiftApplication) -> StatusText {
        if application.checkedOutAt != nil {
            return StatusText(words: "Checked out", tone: .neutral)
        }
        if application.checkedInAt != nil {
            return StatusText(words: "In progress", tone: .active)
        }
        return StatusText(words: "Confirmed", tone: .confirmed)
    }
}
