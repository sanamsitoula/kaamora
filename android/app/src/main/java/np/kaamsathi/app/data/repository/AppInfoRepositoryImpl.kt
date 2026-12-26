package np.kaamsathi.app.data.repository

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import np.kaamsathi.app.data.remote.AppVersionDto
import np.kaamsathi.app.data.remote.PublicApi
import np.kaamsathi.app.data.remote.apiCall
import np.kaamsathi.app.domain.format.isOlderVersion
import np.kaamsathi.app.domain.model.AppInfo
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.domain.repository.AppInfoRepository
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull

private const val PLATFORM = "android"

class AppInfoRepositoryImpl(
    private val api: PublicApi,
    private val currentVersion: String,
) : AppInfoRepository {
    private val _info = MutableStateFlow<AppInfo?>(null)
    override val info: StateFlow<AppInfo?> = _info.asStateFlow()

    /** A failure changes nothing on purpose: this check must never keep anyone out of the app. */
    override suspend fun refresh() {
        val result = apiCall { api.appVersion(PLATFORM).toDomain() }
        if (result is Outcome.Success) _info.value = result.value
    }

    private fun AppVersionDto.toDomain() = AppInfo(
        updateRequired = isOlderVersion(currentVersion, minimumVersion),
        storeUrl = httpsOrNull(storeUrl),
        privacyPolicyUrl = httpsOrNull(privacyPolicyUrl),
    )
}

/** These links open outside the app, so anything but HTTPS is dropped. */
private fun httpsOrNull(url: String): String? = url.toHttpUrlOrNull()?.takeIf { it.isHttps }?.toString()
