package np.kaamsathi.app.data.remote

import java.io.IOException
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.runBlocking
import np.kaamsathi.app.data.session.TokenManager
import okhttp3.Authenticator
import okhttp3.Call
import okhttp3.Dispatcher
import okhttp3.HttpUrl
import okhttp3.Interceptor
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.Route
import retrofit2.Retrofit
import retrofit2.converter.kotlinx.serialization.asConverterFactory

private const val AUTHORIZATION = "Authorization"
private const val CONNECT_SECONDS = 15L
private const val TRANSFER_SECONDS = 20L

// The whole call, with any token refresh inside it. A refresh alone must fit well within a call.
private const val PUBLIC_CALL_SECONDS = 30L
private const val CALL_SECONDS = 60L
private const val UPLOAD_CALL_SECONDS = 180L
private const val UPLOAD_TRANSFER_SECONDS = 60L

/**
 * The client for public calls, and the base for the others. Redirects are off: the API never
 * sends one, and following one could carry a request body to another host. Nothing is logged, in
 * any build.
 */
fun baseHttpClient(): OkHttpClient = OkHttpClient.Builder()
    .followRedirects(false)
    .followSslRedirects(false)
    .connectTimeout(CONNECT_SECONDS, TimeUnit.SECONDS)
    .readTimeout(TRANSFER_SECONDS, TimeUnit.SECONDS)
    .writeTimeout(TRANSFER_SECONDS, TimeUnit.SECONDS)
    .callTimeout(PUBLIC_CALL_SECONDS, TimeUnit.SECONDS)
    .build()

/**
 * Adds the access token to every call, and renews it when the server answers 401.
 *
 * It has its own dispatcher on purpose. OkHttp runs at most five calls per host, and calls that
 * wait for a refresh keep their slots. On a shared dispatcher the refresh could never start.
 */
fun OkHttpClient.withTokens(baseUrl: HttpUrl, tokens: TokenManager): OkHttpClient = newBuilder()
    .dispatcher(Dispatcher())
    .addInterceptor(AccessTokenInterceptor(baseUrl, tokens))
    .authenticator(TokenAuthenticator(baseUrl, tokens))
    .callTimeout(CALL_SECONDS, TimeUnit.SECONDS)
    .build()

/** Up to 5 MB over a slow mobile connection takes minutes, not seconds. */
fun OkHttpClient.forUploads(): OkHttpClient = newBuilder()
    .readTimeout(UPLOAD_TRANSFER_SECONDS, TimeUnit.SECONDS)
    .writeTimeout(UPLOAD_TRANSFER_SECONDS, TimeUnit.SECONDS)
    .callTimeout(UPLOAD_CALL_SECONDS, TimeUnit.SECONDS)
    .build()

/** Marks each call with the session it is made in, before it can wait in a queue. */
fun OkHttpClient.boundToSession(tokens: TokenManager): Call.Factory = Call.Factory { request ->
    val session = SessionTag(tokens.access.generation)
    newCall(request.newBuilder().tag(SessionTag::class.java, session).build())
}

fun retrofit(baseUrl: HttpUrl, calls: Call.Factory): Retrofit = Retrofit.Builder()
    .baseUrl(baseUrl)
    .callFactory(calls)
    .addConverterFactory(ApiJson.asConverterFactory("application/json".toMediaType()))
    .build()

private class SessionTag(val generation: Int)

private class AccessTokenInterceptor(
    private val baseUrl: HttpUrl,
    private val tokens: TokenManager,
) : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val request = chain.request()
        if (!request.url.sameOrigin(baseUrl)) return chain.proceed(request)
        val access = tokens.access
        if (request.generation() != access.generation) throw IOException("The session has ended")
        return chain.proceed(access.token?.let(request::withToken) ?: request)
    }
}

private class TokenAuthenticator(
    private val baseUrl: HttpUrl,
    private val tokens: TokenManager,
) : Authenticator {
    /** Runs on an OkHttp worker thread, so blocking here is fine. */
    override fun authenticate(route: Route?, response: Response): Request? {
        val alreadyRetried = response.priorResponse != null
        if (alreadyRetried || !response.request.url.sameOrigin(baseUrl)) return null
        val generation = response.request.generation() ?: return null
        val rejected = response.request.header(AUTHORIZATION)?.removePrefix("Bearer ")
        val token = runBlocking { tokens.refresh(generation, rejected) } ?: return null
        return response.request.withToken(token)
    }
}

private fun Request.generation() = tag(SessionTag::class.java)?.generation

private fun Request.withToken(token: String) =
    newBuilder().header(AUTHORIZATION, "Bearer $token").build()

private fun HttpUrl.sameOrigin(other: HttpUrl) =
    scheme == other.scheme && host == other.host && port == other.port
