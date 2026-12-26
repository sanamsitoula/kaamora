package np.kaamsathi.app.ui.common

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import np.kaamsathi.app.R
import np.kaamsathi.app.domain.format.KathmanduTime
import np.kaamsathi.app.domain.model.Notification
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.domain.repository.NotificationRepository
import np.kaamsathi.app.ui.components.ErrorBanner
import np.kaamsathi.app.ui.components.PagedList
import np.kaamsathi.app.ui.components.Screen
import np.kaamsathi.app.ui.components.StatusText
import np.kaamsathi.app.ui.theme.TicketShape

class NotificationsViewModel(private val notifications: NotificationRepository) : ViewModel() {
    val list = PagedLoader(viewModelScope, Notification::id, notifications::notifications)

    private val _action = MutableStateFlow(ActionState())
    val action: StateFlow<ActionState> = _action.asStateFlow()

    fun markAllRead() {
        if (_action.value.busy) return
        _action.value = ActionState(busy = true)
        viewModelScope.launch {
            when (val result = notifications.markAllRead()) {
                is Outcome.Failure -> _action.value = ActionState(error = result.error)
                is Outcome.Success -> {
                    _action.value = ActionState()
                    list.refresh()
                }
            }
        }
    }
}

@Composable
fun NotificationsScreen(onBack: () -> Unit) {
    val viewModel = appViewModel { app, _ -> NotificationsViewModel(app.notifications) }
    val state by viewModel.list.state.collectAsStateWithLifecycle()
    val action by viewModel.action.collectAsStateWithLifecycle()
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { viewModel.list.refresh() }

    Screen(
        title = stringResource(R.string.notifications),
        onBack = onBack,
        actions = {
            if (state.items.any { !it.isRead }) {
                TextButton(viewModel::markAllRead, enabled = !action.busy) {
                    Text(stringResource(R.string.mark_all_read))
                }
            }
        },
    ) { modifier ->
        PagedList(
            state = state,
            key = Notification::id,
            emptyTitle = stringResource(R.string.notifications_empty),
            emptyBody = stringResource(R.string.notifications_empty_body),
            onRefresh = { viewModel.list.refresh(byUser = true) },
            onLoadMore = viewModel.list::loadMore,
            modifier = modifier,
            header = { action.error?.let { item(key = "action") { ErrorBanner(it) } } },
        ) { NotificationRow(it) }
    }
}

@Composable
private fun NotificationRow(notification: Notification) {
    Surface(
        Modifier.fillMaxWidth().semantics(mergeDescendants = true) {},
        shape = TicketShape,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            if (!notification.isRead) {
                StatusText(stringResource(R.string.unread), MaterialTheme.colorScheme.primary)
            }
            Text(notification.title, style = MaterialTheme.typography.titleMedium)
            if (notification.body.isNotBlank()) Text(notification.body)
            Text(
                KathmanduTime.dateTime(notification.createdAt),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}
