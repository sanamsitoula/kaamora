package np.kaamsathi.app.ui.navigation

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.compose.rememberNavController
import np.kaamsathi.app.R
import np.kaamsathi.app.domain.repository.SessionState
import np.kaamsathi.app.ui.common.appViewModel
import np.kaamsathi.app.ui.common.rememberLinkOpener
import np.kaamsathi.app.ui.components.ErrorState
import np.kaamsathi.app.ui.components.LoadingState
import np.kaamsathi.app.ui.components.Message
import np.kaamsathi.app.ui.components.PrimaryButton
import np.kaamsathi.app.ui.components.ScrollingColumn
import np.kaamsathi.app.ui.components.SecondaryButton

@Composable
fun KaamSathiRoot() {
    val viewModel = appViewModel { app, _ -> RootViewModel(app.session, app.appInfo) }
    val session by viewModel.session.collectAsStateWithLifecycle()
    val info by viewModel.info.collectAsStateWithLifecycle()
    // Created here so that the open screens come back after the session has been checked.
    val navController = rememberNavController()
    LifecycleEventEffect(Lifecycle.Event.ON_START) { viewModel.checkVersion() }

    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        val current = session
        when {
            info?.updateRequired == true -> UpdateRequired(info?.storeUrl)
            current is SessionState.Restoring -> CentredScreen { LoadingState() }
            current is SessionState.RestoreFailed -> CentredScreen {
                ErrorState(current.error, viewModel::restore) {
                    SecondaryButton(stringResource(R.string.sign_out), viewModel::signOut)
                }
            }
            else -> {
                val user = (current as? SessionState.SignedIn)?.user
                val root = if (user == null) Root.AUTH else rootFor(user.role)
                AppNavHost(navController, root, info?.privacyPolicyUrl)
            }
        }
    }
}

@Composable
private fun CentredScreen(content: @Composable () -> Unit) {
    Box(Modifier.fillMaxSize().safeDrawingPadding(), contentAlignment = Alignment.Center) {
        content()
    }
}

/** The server no longer accepts this version. There is nothing to do here but update. */
@Composable
private fun UpdateRequired(storeUrl: String?) {
    val openLink = rememberLinkOpener()
    ScrollingColumn(Modifier.safeDrawingPadding()) {
        Message(stringResource(R.string.update_title), stringResource(R.string.update_body)) {
            if (storeUrl != null) {
                PrimaryButton(stringResource(R.string.update_action), { openLink(storeUrl) })
            }
        }
    }
}
