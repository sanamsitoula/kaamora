package np.kaamsathi.app

import android.app.Application
import np.kaamsathi.app.di.AppContainer

class KaamSathiApp : Application() {
    val container by lazy { AppContainer(this) }
}
