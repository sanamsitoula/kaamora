package np.kaamsathi.app.ui.common

import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import np.kaamsathi.app.domain.model.AppError
import np.kaamsathi.app.domain.model.Outcome

sealed interface LoadState<out T> {
    data object Loading : LoadState<Nothing>
    data class Failed(val error: AppError) : LoadState<Nothing>

    /** [refreshError] is set when newer data could not be fetched and [value] may be old. */
    data class Loaded<T>(val value: T, val refreshError: AppError? = null) : LoadState<T>
}

val <T> LoadState<T>.valueOrNull: T? get() = (this as? LoadState.Loaded)?.value

/** A button's work: at most one at a time per screen, with the last failure kept for display. */
data class ActionState(val busy: Boolean = false, val error: AppError? = null)

/** Loads one thing, and keeps showing it while it is fetched again. */
class Loader<T>(private val scope: CoroutineScope, private val fetch: suspend () -> Outcome<T>) {
    private val _state = MutableStateFlow<LoadState<T>>(LoadState.Loading)
    val state: StateFlow<LoadState<T>> = _state.asStateFlow()
    private var job: Job? = null

    fun refresh() {
        if (job?.isActive != true) start()
    }

    /**
     * For after a change: drops a refresh that may have read the data before the change, fetches
     * again, and returns when that is done.
     */
    suspend fun reload() {
        job?.cancel()
        start().join()
    }

    private fun start(): Job {
        if (_state.value is LoadState.Failed) _state.value = LoadState.Loading
        return scope.launch {
            when (val result = fetch()) {
                is Outcome.Success -> _state.value = LoadState.Loaded(result.value)
                is Outcome.Failure -> _state.update { it.afterFailure(result.error) }
            }
        }.also { job = it }
    }

    /** Shows [value], which is newer than anything a running refresh could bring. */
    fun show(value: T) {
        job?.cancel()
        _state.value = LoadState.Loaded(value)
    }

    private fun LoadState<T>.afterFailure(error: AppError): LoadState<T> =
        if (this is LoadState.Loaded) copy(refreshError = error) else LoadState.Failed(error)
}
