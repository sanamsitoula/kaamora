package np.kaamsathi.app.domain.model

/** The result of a call that can fail in a way the user should hear about. */
sealed interface Outcome<out T> {
    data class Success<T>(val value: T) : Outcome<T>
    data class Failure(val error: AppError) : Outcome<Nothing>
}

inline fun <T, R> Outcome<T>.map(transform: (T) -> R): Outcome<R> = when (this) {
    is Outcome.Success -> Outcome.Success(transform(value))
    is Outcome.Failure -> this
}

inline fun <T, R> Outcome<T>.then(next: (T) -> Outcome<R>): Outcome<R> = when (this) {
    is Outcome.Success -> next(value)
    is Outcome.Failure -> this
}

enum class ErrorKind {
    /** The server could not be reached, usually because the phone is offline. */
    NETWORK,

    /** The server was reached but did not answer in time. The request may have worked. */
    TIMEOUT,
    SIGNED_OUT,
    VALIDATION,
    FORBIDDEN,
    NOT_FOUND,
    CONFLICT,
    RATE_LIMITED,
    SERVER,

    /** The server is overloaded for a moment. Trying again soon should work. */
    BUSY,

    /** This phone could not keep the session safely. */
    STORAGE,
    UNEXPECTED,
}

/**
 * A failed call. [message] is the API's own wording and is null when the server gave none, in
 * which case the UI falls back to a sentence for [kind]. [fields] maps an input to its messages.
 */
data class AppError(
    val kind: ErrorKind,
    val message: String? = null,
    val fields: Map<String, List<String>> = emptyMap(),
    /** The API's name for the problem, for the few cases where [kind] is not exact enough. */
    val code: String? = null,
) {
    /** The thing acted on has changed or gone, so what is on screen is out of date. */
    val meansStaleData: Boolean get() = kind == ErrorKind.CONFLICT || kind == ErrorKind.NOT_FOUND

    /** An earlier try to book went through, and the form was changed since. */
    val isAlreadyBooked: Boolean get() = code == "idempotency_key_reused"

    fun field(name: String): String? = fields[name]?.firstOrNull()
}
