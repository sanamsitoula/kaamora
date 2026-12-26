package np.kaamsathi.app.ui.navigation

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import np.kaamsathi.app.domain.model.AppInfo
import np.kaamsathi.app.domain.repository.AppInfoRepository
import np.kaamsathi.app.domain.repository.SessionRepository
import np.kaamsathi.app.domain.repository.SessionState

/** Decides what the whole app shows: an update screen, sign-in, or one role's screens. */
class RootViewModel(
    private val sessions: SessionRepository,
    private val appInfo: AppInfoRepository,
) : ViewModel() {
    val session: StateFlow<SessionState> = sessions.state
    val info: StateFlow<AppInfo?> = appInfo.info

    init {
        restore()
    }

    fun restore() {
        viewModelScope.launch { sessions.restore() }
    }

    fun checkVersion() {
        viewModelScope.launch { appInfo.refresh() }
    }

    fun signOut() {
        viewModelScope.launch { sessions.signOut() }
    }
}
