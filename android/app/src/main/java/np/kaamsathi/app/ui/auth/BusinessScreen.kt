package np.kaamsathi.app.ui.auth

import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import np.kaamsathi.app.R
import np.kaamsathi.app.ui.common.AccountSection
import np.kaamsathi.app.ui.components.Message
import np.kaamsathi.app.ui.components.ScrollingColumn

/** Businesses post and manage shifts on the website. Here they only manage the account. */
@Composable
fun BusinessScreen(privacyPolicyUrl: String?) {
    ScrollingColumn(Modifier.safeDrawingPadding()) {
        Message(stringResource(R.string.business_title), stringResource(R.string.business_body))
        AccountSection(privacyPolicyUrl, canChangeName = false)
    }
}
