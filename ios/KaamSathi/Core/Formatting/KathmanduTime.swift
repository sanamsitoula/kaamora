import Foundation

/// Every time in the app is shown in Nepal time, whatever zone the phone is set to.
enum KathmanduTime {
    static let timeZone: TimeZone = TimeZone(identifier: "Asia/Kathmandu")
        ?? TimeZone(secondsFromGMT: 20_700)
        ?? TimeZone.current

    static let calendar: Calendar = {
        var calendar = Calendar(identifier: .gregorian)
        calendar.locale = Locale(identifier: "en_US_POSIX")
        calendar.timeZone = timeZone
        return calendar
    }()

    private static let weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    private static let monthNames = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    ]

    // MARK: Showing

    static func weekday(_ date: Date) -> String {
        weekdayNames[calendar.component(.weekday, from: date) - 1]
    }

    static func day(_ date: Date) -> String {
        String(calendar.component(.day, from: date))
    }

    static func month(_ date: Date) -> String {
        monthNames[calendar.component(.month, from: date) - 1]
    }

    /// "10:00"
    static func time(_ date: Date) -> String {
        let hour = calendar.component(.hour, from: date)
        let minute = calendar.component(.minute, from: date)
        return "\(twoDigits(hour)):\(twoDigits(minute))"
    }

    /// "Sat 3 Jan, 10:00"
    static func dateTime(_ date: Date) -> String {
        "\(weekday(date)) \(day(date)) \(month(date)), \(time(date))"
    }

    /// "Sat 3 Jan, 10:00 to 12:00", with the second date only when the day changes.
    static func range(from start: Date, to end: Date) -> String {
        let sameDay = calendar.isDate(start, inSameDayAs: end)
        let endText = sameDay ? time(end) : dateTime(end)
        return "\(dateTime(start)) to \(endText)"
    }

    /// "1 h 30 min"
    static func duration(minutes: Int) -> String {
        let hours = minutes / 60
        let rest = minutes % 60
        if hours == 0 {
            return "\(rest) min"
        }
        return rest == 0 ? "\(hours) h" : "\(hours) h \(rest) min"
    }

    // MARK: API values

    /// Reads an ISO 8601 time with an offset. Django adds microseconds, which are dropped.
    static func parseTimestamp(_ text: String) -> Date? {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime]
        return formatter.date(from: withoutFraction(text))
    }

    /// Reads "2004-05-17" as midnight in Nepal.
    static func parseDay(_ text: String) -> Date? {
        let parts = text.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else {
            return nil
        }
        return calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2]))
    }

    /// Writes "2004-05-17".
    static func dayValue(_ date: Date) -> String {
        let parts = calendar.dateComponents([.year, .month, .day], from: date)
        let month = twoDigits(parts.month ?? 1)
        let day = twoDigits(parts.day ?? 1)
        return "\(parts.year ?? 0)-\(month)-\(day)"
    }

    /// Shows "09:30:00" from the API as "09:30".
    static func shortTime(_ value: String) -> String {
        String(value.prefix(5))
    }

    static func todayAt(hour: Int, minute: Int = 0, now: Date = Date()) -> Date {
        calendar.date(bySettingHour: hour, minute: minute, second: 0, of: now) ?? now
    }

    static func adding(days: Int, to date: Date) -> Date {
        calendar.date(byAdding: .day, value: days, to: date) ?? date
    }

    private static func withoutFraction(_ text: String) -> String {
        guard let dot = text.firstIndex(of: ".") else {
            return text
        }
        let afterDot = text[text.index(after: dot)...]
        let offset = afterDot.drop(while: { $0.isNumber })
        return String(text[..<dot]) + String(offset)
    }

    private static func twoDigits(_ value: Int) -> String {
        value < 10 ? "0\(value)" : "\(value)"
    }
}
