package np.kaamsathi.app.ui.components

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable

/** Switches between lists inside one screen. */
@Composable
fun <T> SectionTabs(
    tabs: List<T>,
    current: T,
    label: @Composable (T) -> String,
    onSelect: (T) -> Unit,
) {
    PrimaryTabRow(
        selectedTabIndex = tabs.indexOf(current),
        containerColor = MaterialTheme.colorScheme.background,
    ) {
        tabs.forEach { tab ->
            Tab(
                selected = tab == current,
                onClick = { onSelect(tab) },
                text = { Text(label(tab)) },
                unselectedContentColor = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}
