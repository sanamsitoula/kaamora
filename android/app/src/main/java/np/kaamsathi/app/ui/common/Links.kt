package np.kaamsathi.app.ui.common

import android.content.ActivityNotFoundException
import android.content.Intent
import android.widget.Toast
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import androidx.core.net.toUri
import np.kaamsathi.app.R

/** Opens a web page or store page in another app. */
@Composable
fun rememberLinkOpener(): (String) -> Unit = rememberStarter { url ->
    Intent(Intent.ACTION_VIEW, url.toUri())
}

/** Opens the phone app with the number filled in. The user still presses call. */
@Composable
fun rememberDialer(): (String) -> Unit = rememberStarter { phone ->
    Intent(Intent.ACTION_DIAL, "tel:$phone".toUri())
}

@Composable
private fun rememberStarter(intentFor: (String) -> Intent): (String) -> Unit {
    val context = LocalContext.current
    return remember(context) {
        { target ->
            try {
                context.startActivity(intentFor(target))
            } catch (_: ActivityNotFoundException) {
                Toast.makeText(context, R.string.no_app_for_link, Toast.LENGTH_LONG).show()
            }
        }
    }
}
