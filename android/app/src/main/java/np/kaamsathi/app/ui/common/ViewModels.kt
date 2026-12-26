package np.kaamsathi.app.ui.common

import androidx.compose.runtime.Composable
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.createSavedStateHandle
import androidx.lifecycle.viewmodel.compose.viewModel
import np.kaamsathi.app.KaamSathiApp
import np.kaamsathi.app.di.AppContainer

/** Creates a ViewModel from the app's container, scoped to the current screen. */
@Composable
inline fun <reified VM : ViewModel> appViewModel(
    crossinline create: (AppContainer, SavedStateHandle) -> VM,
): VM = viewModel {
    create((this[APPLICATION_KEY] as KaamSathiApp).container, createSavedStateHandle())
}
