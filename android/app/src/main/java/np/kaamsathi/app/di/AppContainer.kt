package np.kaamsathi.app.di

import android.content.Context
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import np.kaamsathi.app.BuildConfig
import np.kaamsathi.app.data.files.ContentUploadReader
import np.kaamsathi.app.data.files.UploadReader
import np.kaamsathi.app.data.remote.KaamSathiApi
import np.kaamsathi.app.data.remote.PublicApi
import np.kaamsathi.app.data.remote.UploadApi
import np.kaamsathi.app.data.remote.baseHttpClient
import np.kaamsathi.app.data.remote.boundToSession
import np.kaamsathi.app.data.remote.forUploads
import np.kaamsathi.app.data.remote.retrofit
import np.kaamsathi.app.data.remote.withTokens
import np.kaamsathi.app.data.repository.AppInfoRepositoryImpl
import np.kaamsathi.app.data.repository.BookingRepositoryImpl
import np.kaamsathi.app.data.repository.CatalogRepositoryImpl
import np.kaamsathi.app.data.repository.DisputeRepositoryImpl
import np.kaamsathi.app.data.repository.KycRepositoryImpl
import np.kaamsathi.app.data.repository.NotificationRepositoryImpl
import np.kaamsathi.app.data.repository.ProfileRepositoryImpl
import np.kaamsathi.app.data.repository.SessionRepositoryImpl
import np.kaamsathi.app.data.repository.ShiftRepositoryImpl
import np.kaamsathi.app.data.session.KeystoreRefreshTokenStore
import np.kaamsathi.app.data.session.TokenManager
import np.kaamsathi.app.domain.repository.AppInfoRepository
import np.kaamsathi.app.domain.repository.BookingRepository
import np.kaamsathi.app.domain.repository.CatalogRepository
import np.kaamsathi.app.domain.repository.DisputeRepository
import np.kaamsathi.app.domain.repository.KycRepository
import np.kaamsathi.app.domain.repository.NotificationRepository
import np.kaamsathi.app.domain.repository.ProfileRepository
import np.kaamsathi.app.domain.repository.SessionRepository
import np.kaamsathi.app.domain.repository.ShiftRepository
import okhttp3.HttpUrl.Companion.toHttpUrl

/** Builds each long-lived object once. Created by the application class. */
class AppContainer(context: Context) {
    private val appScope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private val baseUrl = BuildConfig.API_BASE_URL.toHttpUrl()
    private val publicHttp = baseHttpClient()
    private val publicApi = retrofit(baseUrl, publicHttp).create(PublicApi::class.java)
    private val tokens = TokenManager(publicApi, KeystoreRefreshTokenStore(context))
    private val http = publicHttp.withTokens(baseUrl, tokens)
    private val api = retrofit(baseUrl, http.boundToSession(tokens)).create(KaamSathiApi::class.java)
    private val uploadApi =
        retrofit(baseUrl, http.forUploads().boundToSession(tokens)).create(UploadApi::class.java)

    val session: SessionRepository = SessionRepositoryImpl(publicApi, api, tokens, appScope)
    val appInfo: AppInfoRepository = AppInfoRepositoryImpl(publicApi, BuildConfig.VERSION_NAME)
    val catalog: CatalogRepository = CatalogRepositoryImpl(api)
    val bookings: BookingRepository = BookingRepositoryImpl(api)
    val disputes: DisputeRepository = DisputeRepositoryImpl(api)
    val shifts: ShiftRepository = ShiftRepositoryImpl(api)
    val profiles: ProfileRepository = ProfileRepositoryImpl(api)
    val kyc: KycRepository = KycRepositoryImpl(api, uploadApi)
    val notifications: NotificationRepository = NotificationRepositoryImpl(api)
    val uploads: UploadReader = ContentUploadReader(context)
}
