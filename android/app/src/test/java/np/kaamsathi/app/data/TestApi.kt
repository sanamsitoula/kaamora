package np.kaamsathi.app.data

import java.util.concurrent.CopyOnWriteArrayList
import kotlinx.coroutines.CoroutineScope
import mockwebserver3.Dispatcher
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import mockwebserver3.RecordedRequest
import np.kaamsathi.app.data.remote.KaamSathiApi
import np.kaamsathi.app.data.remote.PublicApi
import np.kaamsathi.app.data.remote.UploadApi
import np.kaamsathi.app.data.remote.baseHttpClient
import np.kaamsathi.app.data.remote.boundToSession
import np.kaamsathi.app.data.remote.forUploads
import np.kaamsathi.app.data.remote.retrofit
import np.kaamsathi.app.data.remote.withTokens
import np.kaamsathi.app.data.repository.SessionRepositoryImpl
import np.kaamsathi.app.data.session.RefreshTokenStore
import np.kaamsathi.app.data.session.TokenManager
import okhttp3.OkHttpClient

class FakeTokenStore(@Volatile private var token: String? = null) : RefreshTokenStore {
    /** Every token written, in order. */
    val written = CopyOnWriteArrayList<String>()
    override fun read(): String? = token
    @Volatile
    var broken = false

    override fun write(token: String): Boolean {
        if (broken) return false
        written += token
        this.token = token
        return true
    }

    override fun clear() {
        token = null
    }
}

/** The real network stack against a local server. */
class TestApi(savedRefreshToken: String?) : AutoCloseable {
    val server = MockWebServer()
    val store = FakeTokenStore(savedRefreshToken)
    val requests = CopyOnWriteArrayList<RecordedRequest>()

    @Volatile
    var answer: (RecordedRequest) -> MockResponse = { json("{}", 404) }

    init {
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse {
                requests += request
                return answer(request)
            }
        }
        server.start()
    }

    private val baseUrl = server.url("/api/v1/")
    private val publicHttp = baseHttpClient()
    val publicApi: PublicApi = retrofit(baseUrl, publicHttp).create(PublicApi::class.java)
    val tokens = TokenManager(publicApi, store)
    val http: OkHttpClient = publicHttp.withTokens(baseUrl, tokens)
    val api: KaamSathiApi = retrofit(baseUrl, http.boundToSession(tokens)).create(KaamSathiApi::class.java)
    val uploadApi: UploadApi =
        retrofit(baseUrl, http.forUploads().boundToSession(tokens)).create(UploadApi::class.java)

    fun session(scope: CoroutineScope) = SessionRepositoryImpl(publicApi, api, tokens, scope)
    fun count(path: String) = requests.count { it.url.encodedPath.endsWith(path) }

    override fun close() = server.close()
}

fun json(body: String, code: Int = 200): MockResponse =
    MockResponse.Builder().code(code).addHeader("Content-Type", "application/json").body(body).build()

fun RecordedRequest.isFor(path: String) = url.encodedPath.endsWith(path)

const val USER_JSON =
    """{"id":1,"phone":"+9779800000002","full_name":"Asha","role":"customer","is_staff":false}"""
