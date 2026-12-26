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
import np.kaamsathi.app.domain.model.Page

data class PagedState<T>(
    val items: List<T> = emptyList(),
    /** True until the first answer arrives. */
    val isLoading: Boolean = true,
    /** True while the user has asked for newer data. Automatic refreshes stay quiet. */
    val isRefreshing: Boolean = false,
    val isLoadingMore: Boolean = false,
    val hasMore: Boolean = false,
    val error: AppError? = null,
)

/** Loads a paginated list, one page at a time. */
class PagedLoader<T>(
    private val scope: CoroutineScope,
    private val idOf: (T) -> Int,
    private val fetch: suspend (page: Int) -> Outcome<Page<T>>,
) {
    private val _state = MutableStateFlow(PagedState<T>())
    val state: StateFlow<PagedState<T>> = _state.asStateFlow()
    private var job: Job? = null
    private var pagesLoaded = 0

    /** Fetches the pages already on screen again, so the scroll position still makes sense. */
    fun refresh(byUser: Boolean = false) {
        job?.cancel()
        _state.update {
            it.copy(
                isLoading = it.items.isEmpty() && (it.isLoading || it.error != null),
                isRefreshing = byUser,
                isLoadingMore = false,
            )
        }
        job = scope.launch { reload(pagesLoaded.coerceAtLeast(1)) }
    }

    fun loadMore() {
        if (job?.isActive == true || !_state.value.hasMore) return
        _state.update { it.copy(isLoadingMore = true, error = null) }
        job = scope.launch {
            when (val result = fetch(pagesLoaded + 1)) {
                is Outcome.Failure -> fail(result.error)
                is Outcome.Success -> {
                    pagesLoaded++
                    show(_state.value.items + result.value.items, result.value.hasMore)
                }
            }
        }
    }

    /** Starts over, for example when a filter changes. */
    fun reset() {
        job?.cancel()
        pagesLoaded = 0
        _state.value = PagedState()
        refresh()
    }

    /** Shows [item], the result of an action, in place of its older version. */
    fun replace(item: T) {
        _state.update { state ->
            state.copy(items = state.items.map { if (idOf(it) == idOf(item)) item else it })
        }
        // A refresh that is still running may have read the row before the action.
        val current = _state.value
        if (job?.isActive == true && !current.isLoadingMore) refresh(current.isRefreshing)
    }

    private suspend fun reload(pages: Int) {
        var items = emptyList<T>()
        for (page in 1..pages) {
            when (val result = fetch(page)) {
                is Outcome.Failure -> return fail(result.error)
                is Outcome.Success -> {
                    items = items + result.value.items
                    if (page == pages || !result.value.hasMore) {
                        pagesLoaded = page
                        return show(items, result.value.hasMore)
                    }
                }
            }
        }
    }

    /** Rows move between pages while new ones arrive, so the same row can come twice. */
    private fun show(items: List<T>, hasMore: Boolean) {
        _state.value =
            PagedState(items = items.distinctBy(idOf), isLoading = false, hasMore = hasMore)
    }

    private fun fail(error: AppError) = _state.update {
        it.copy(isLoading = false, isRefreshing = false, isLoadingMore = false, error = error)
    }
}
