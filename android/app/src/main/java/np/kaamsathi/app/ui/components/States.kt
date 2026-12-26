package np.kaamsathi.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import np.kaamsathi.app.R
import np.kaamsathi.app.domain.model.AppError
import np.kaamsathi.app.domain.model.ErrorKind
import np.kaamsathi.app.ui.common.LoadState
import np.kaamsathi.app.ui.common.text
import np.kaamsathi.app.ui.theme.TicketShape

val MaxContentWidth = 640.dp

@Composable
fun LoadingState(modifier: Modifier = Modifier) {
    val label = stringResource(R.string.loading)
    Box(modifier.fillMaxWidth().padding(48.dp), contentAlignment = Alignment.Center) {
        CircularProgressIndicator(Modifier.semantics { contentDescription = label })
    }
}

@Composable
fun ErrorState(
    error: AppError,
    onRetry: () -> Unit,
    modifier: Modifier = Modifier,
    extra: @Composable () -> Unit = {},
) {
    val offline = error.kind == ErrorKind.NETWORK
    Message(
        title = stringResource(if (offline) R.string.offline_title else R.string.error_title),
        body = error.text(),
        modifier = modifier.semantics { liveRegion = LiveRegionMode.Polite },
    ) {
        SecondaryButton(stringResource(R.string.try_again), onRetry)
        extra()
    }
}

@Composable
fun EmptyState(title: String, body: String, modifier: Modifier = Modifier) =
    Message(title, body, modifier)

/** A centred title, sentence and optional buttons, for screens with nothing else on them. */
@Composable
fun Message(
    title: String,
    body: String,
    modifier: Modifier = Modifier,
    actions: @Composable () -> Unit = {},
) {
    Column(
        modifier.fillMaxWidth().padding(horizontal = 24.dp, vertical = 48.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(title, style = MaterialTheme.typography.titleLarge, textAlign = TextAlign.Center)
        Text(
            body,
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center,
        )
        actions()
    }
}

/** An error beside content that is still useful. TalkBack reads it out when it appears. */
@Composable
fun ErrorBanner(error: AppError, modifier: Modifier = Modifier, onRetry: (() -> Unit)? = null) =
    ErrorBanner(error.text(), modifier, onRetry)

@Composable
fun ErrorBanner(message: String, modifier: Modifier = Modifier, onRetry: (() -> Unit)? = null) {
    Surface(
        modifier.fillMaxWidth().semantics { liveRegion = LiveRegionMode.Polite },
        shape = TicketShape,
        color = MaterialTheme.colorScheme.errorContainer,
        contentColor = MaterialTheme.colorScheme.onErrorContainer,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.error),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                message,
                Modifier.weight(1f).padding(12.dp),
                style = MaterialTheme.typography.bodyMedium,
            )
            if (onRetry != null) {
                TextButton(onRetry) { Text(stringResource(R.string.try_again)) }
            }
        }
    }
}

/** For forms: skips errors that already show beside one of the [shownFields]. */
@Composable
fun FormErrorBanner(error: AppError?, vararg shownFields: String) {
    if (error != null && shownFields.none { error.field(it) != null }) ErrorBanner(error)
}

/** A plain informational note. */
@Composable
fun Note(text: String, modifier: Modifier = Modifier) {
    Surface(
        modifier.fillMaxWidth(),
        shape = TicketShape,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Text(text, Modifier.padding(12.dp), style = MaterialTheme.typography.bodyMedium)
    }
}

/**
 * Shows [content] once loaded, and the loading and error states before that. [footer] is there in
 * every state, for things that must work without the data, such as signing out.
 */
@Composable
fun <T> LoadContent(
    state: LoadState<T>,
    onRetry: () -> Unit,
    modifier: Modifier = Modifier,
    footer: @Composable ColumnScope.() -> Unit = {},
    content: @Composable ColumnScope.(T) -> Unit,
) {
    ScrollingColumn(modifier) {
        when (state) {
            LoadState.Loading -> LoadingState()
            is LoadState.Failed -> ErrorState(state.error, onRetry)
            is LoadState.Loaded -> {
                state.refreshError?.let { ErrorBanner(it, onRetry = onRetry) }
                content(state.value)
            }
        }
        footer()
    }
}

/** The body of a form or detail screen: scrolls, avoids the keyboard, stays readable on tablets. */
@Composable
fun ScrollingColumn(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    Box(
        modifier.fillMaxSize().imePadding().verticalScroll(rememberScrollState()),
        contentAlignment = Alignment.TopCenter,
    ) {
        Column(
            Modifier.widthIn(max = MaxContentWidth).fillMaxWidth().padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
            content = content,
        )
    }
}
