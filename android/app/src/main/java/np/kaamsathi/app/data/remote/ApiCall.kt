package np.kaamsathi.app.data.remote

import java.io.IOException
import java.io.InterruptedIOException
import java.time.format.DateTimeParseException
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import np.kaamsathi.app.domain.model.AppError
import np.kaamsathi.app.domain.model.ErrorKind
import np.kaamsathi.app.domain.model.Outcome
import retrofit2.HttpException

val ApiJson = Json { ignoreUnknownKeys = true }

/** The access token could not be renewed for a reason that does not end the session. */
class RefreshFailedException(val error: AppError, cause: Exception) : IOException(cause)

fun HttpException.toAppError(): AppError = parseError(code(), response()?.errorBody()?.string())

/** Runs a Retrofit call and turns every expected failure into an [AppError]. */
suspend fun <T> apiCall(block: suspend () -> T): Outcome<T> = try {
    Outcome.Success(block())
} catch (e: HttpException) {
    Outcome.Failure(e.toAppError())
} catch (e: RefreshFailedException) {
    Outcome.Failure(e.error)
} catch (_: InterruptedIOException) {
    Outcome.Failure(AppError(ErrorKind.TIMEOUT))
} catch (_: IOException) {
    Outcome.Failure(AppError(ErrorKind.NETWORK))
} catch (_: SerializationException) {
    Outcome.Failure(AppError(ErrorKind.UNEXPECTED))
} catch (_: DateTimeParseException) {
    Outcome.Failure(AppError(ErrorKind.UNEXPECTED))
}

/** Reads `{"error": {"code", "message", "fields"}}`. Anything else, such as an HTML page from a
 * proxy, gives an error without a message. */
fun parseError(httpCode: Int, body: String?): AppError {
    val error = try {
        (ApiJson.parseToJsonElement(body.orEmpty()) as? JsonObject)?.get("error") as? JsonObject
    } catch (_: SerializationException) {
        null
    }
    return AppError(
        kind = kindOf(httpCode),
        message = error.text("message"),
        fields = (error?.get("fields") as? JsonObject).orEmpty().mapValues { messages(it.value) },
        code = error.text("code"),
    )
}

private fun JsonObject?.text(name: String): String? =
    (this?.get(name) as? JsonPrimitive)?.contentOrNull?.takeIf(String::isNotBlank)

private fun kindOf(httpCode: Int): ErrorKind = when (httpCode) {
    400 -> ErrorKind.VALIDATION
    401 -> ErrorKind.SIGNED_OUT
    403 -> ErrorKind.FORBIDDEN
    404 -> ErrorKind.NOT_FOUND
    409 -> ErrorKind.CONFLICT
    429 -> ErrorKind.RATE_LIMITED
    503 -> ErrorKind.BUSY
    in 500..599 -> ErrorKind.SERVER
    else -> ErrorKind.UNEXPECTED
}

/** Field errors are normally a list of strings, but nested input can nest them. */
private fun messages(element: JsonElement): List<String> = when (element) {
    is JsonPrimitive -> listOfNotNull(element.contentOrNull)
    is JsonArray -> element.flatMap(::messages)
    is JsonObject -> element.values.flatMap(::messages)
}
