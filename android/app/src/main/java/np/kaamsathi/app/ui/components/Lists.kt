package np.kaamsathi.app.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyItemScope
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import np.kaamsathi.app.R
import np.kaamsathi.app.ui.common.PagedState

/** A paginated list with every state it can be in. [header] stays above all of them. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun <T : Any> PagedList(
    state: PagedState<T>,
    key: (T) -> Any,
    emptyTitle: String,
    emptyBody: String,
    onRefresh: () -> Unit,
    onLoadMore: () -> Unit,
    modifier: Modifier = Modifier,
    header: LazyListScope.() -> Unit = {},
    row: @Composable LazyItemScope.(T) -> Unit,
) {
    PullToRefreshBox(state.isRefreshing, onRefresh, modifier.fillMaxSize()) {
        LazyColumn(
            Modifier.align(Alignment.TopCenter).widthIn(max = MaxContentWidth).fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            header()
            when {
                state.isLoading -> item(key = "loading") { LoadingState() }
                state.items.isEmpty() && state.error != null ->
                    item(key = "error") { ErrorState(state.error, onRefresh) }
                state.items.isEmpty() -> item(key = "empty") { EmptyState(emptyTitle, emptyBody) }
                else -> {
                    if (state.error != null) {
                        item(key = "banner") { ErrorBanner(state.error, onRetry = onRefresh) }
                    }
                    items(state.items, key = key, itemContent = row)
                    if (state.hasMore) {
                        item(key = "more") { LoadMore(state.isLoadingMore, onLoadMore) }
                    }
                }
            }
        }
    }
}

/** A button rather than endless scrolling, so TalkBack users can reach the end of a list. */
@Composable
private fun LoadMore(busy: Boolean, onLoadMore: () -> Unit) {
    Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
        SecondaryButton(stringResource(R.string.load_more), onLoadMore, busy = busy)
    }
}
