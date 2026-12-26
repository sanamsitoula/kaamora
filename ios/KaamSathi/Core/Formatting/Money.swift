import Foundation

/// Shows integer paisa as `NPR 1,250`. Display only: prices always come from the API.
enum Money {
    static func text(paisa: Int) -> String {
        let magnitude = paisa.magnitude
        let rupees = magnitude / 100
        let remainder = magnitude % 100
        let sign = paisa < 0 ? "-" : ""
        var amount = grouped(String(rupees))
        if remainder > 0 {
            amount += remainder < 10 ? ".0\(remainder)" : ".\(remainder)"
        }
        return "NPR \(sign)\(amount)"
    }

    private static func grouped(_ digits: String) -> String {
        var result = ""
        for (index, digit) in digits.enumerated() {
            let remaining = digits.count - index
            if index > 0 && remaining % 3 == 0 {
                result.append(",")
            }
            result.append(digit)
        }
        return result
    }
}
