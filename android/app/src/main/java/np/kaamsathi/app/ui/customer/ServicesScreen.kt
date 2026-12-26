package np.kaamsathi.app.ui.customer

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import np.kaamsathi.app.R
import np.kaamsathi.app.domain.format.formatPaisa
import np.kaamsathi.app.domain.model.Service
import np.kaamsathi.app.domain.repository.CatalogRepository
import np.kaamsathi.app.ui.common.Loader
import np.kaamsathi.app.ui.common.appViewModel
import np.kaamsathi.app.ui.common.durationText
import np.kaamsathi.app.ui.components.EmptyState
import np.kaamsathi.app.ui.components.LinkRow
import np.kaamsathi.app.ui.components.LoadContent
import np.kaamsathi.app.ui.components.NotificationsAction
import np.kaamsathi.app.ui.components.Screen
import np.kaamsathi.app.ui.components.SectionTitle

class ServicesViewModel(catalog: CatalogRepository) : ViewModel() {
    val services = Loader(viewModelScope, catalog::services)
}

@Composable
fun ServicesScreen(onOpen: (serviceId: Int) -> Unit, onNotifications: () -> Unit) {
    val viewModel = appViewModel { app, _ -> ServicesViewModel(app.catalog) }
    val state by viewModel.services.state.collectAsStateWithLifecycle()
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { viewModel.services.refresh() }

    Screen(
        stringResource(R.string.services_title),
        actions = { NotificationsAction(onNotifications) },
    ) { modifier ->
        LoadContent(state, viewModel.services::refresh, modifier) { services ->
            if (services.isEmpty()) {
                EmptyState(
                    stringResource(R.string.services_empty),
                    stringResource(R.string.services_empty_body),
                )
            }
            services.groupBy(Service::categoryName).forEach { (category, group) ->
                SectionTitle(category)
                group.forEach { ServiceRow(it) { onOpen(it.id) } }
            }
        }
    }
}

@Composable
private fun ServiceRow(service: Service, onClick: () -> Unit) {
    val rate = stringResource(
        R.string.service_rate,
        formatPaisa(service.hourlyRatePaisa),
        durationText(service.minDurationMinutes),
    )
    LinkRow(service.name, onClick, detail = rate)
}
