package np.kaamsathi.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import np.kaamsathi.app.ui.navigation.KaamSathiRoot
import np.kaamsathi.app.ui.theme.KaamSathiTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        setContent {
            KaamSathiTheme { KaamSathiRoot() }
        }
    }
}
