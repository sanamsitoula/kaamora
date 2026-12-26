import Foundation
import Observation

@MainActor
@Observable
final class SignInModel {
    enum Step: Equatable {
        case phone
        case code
        case signUp
    }

    static let codeLength = 6

    private(set) var step: Step = .phone
    private(set) var isBusy = false
    private(set) var failure: FormFailure?
    private(set) var debugCode: String?
    private(set) var info: String?
    var phone = ""
    var code = ""
    var fullName = ""
    var role: UserRole = .customer

    private let auth: any AuthServicing

    init(auth: any AuthServicing) {
        self.auth = auth
    }

    var canSendCode: Bool {
        !trimmedPhone.isEmpty && !isBusy
    }

    var canVerify: Bool {
        code.count == Self.codeLength && !isBusy
    }

    var canSignUp: Bool {
        !trimmedName.isEmpty && !isBusy
    }

    func keepOnlyCodeDigits() {
        let digits = code.filter { $0.isASCII && $0.isNumber }
        let trimmed = String(digits.prefix(Self.codeLength))
        if trimmed != code {
            code = trimmed
        }
    }

    func requestCode() async {
        guard canSendCode else {
            return
        }
        isBusy = true
        failure = nil
        info = nil
        defer { isBusy = false }
        do {
            let response = try await auth.requestCode(phone: trimmedPhone)
            code = ""
            debugCode = response.debugCode
            info = response.message
            step = .code
        } catch {
            record(APIError(error))
        }
    }

    /// Returns the user once signed in. Returns nil after an error, or when the phone is
    /// new and the app has to ask for an account type first.
    func verifyCode() async -> User? {
        guard canVerify else {
            return nil
        }
        return await verify(signUp: nil)
    }

    func finishSignUp() async -> User? {
        guard canSignUp else {
            return nil
        }
        return await verify(signUp: SignUpDetails(role: role, fullName: trimmedName))
    }

    func changePhone() {
        step = .phone
        clearCode()
    }

    func enterCodeAgain() {
        step = .code
        clearCode()
    }

    private func verify(signUp: SignUpDetails?) async -> User? {
        isBusy = true
        failure = nil
        info = nil
        defer { isBusy = false }
        do {
            let result = try await auth.verify(phone: trimmedPhone, code: code, signUp: signUp)
            clearCode()
            return result.user
        } catch {
            let apiError = APIError(error)
            if signUp == nil && apiError.fields["role"] != nil {
                step = .signUp
            } else {
                record(apiError)
            }
            return nil
        }
    }

    private func clearCode() {
        code = ""
        debugCode = nil
        failure = nil
        info = nil
    }

    private func record(_ error: APIError) {
        if error != .cancelled {
            failure = FormFailure(error)
        }
    }

    private var trimmedPhone: String {
        phone.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private var trimmedName: String {
        fullName.trimmingCharacters(in: .whitespacesAndNewlines)
    }
}
