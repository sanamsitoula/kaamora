package np.kaamsathi.app.ui.customer

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import np.kaamsathi.app.R
import np.kaamsathi.app.domain.model.CustomerProfile
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.domain.model.Zone
import np.kaamsathi.app.domain.model.map
import np.kaamsathi.app.domain.model.then
import np.kaamsathi.app.domain.repository.CatalogRepository
import np.kaamsathi.app.domain.repository.ProfileRepository
import np.kaamsathi.app.ui.common.AccountSection
import np.kaamsathi.app.ui.common.ActionState
import np.kaamsathi.app.ui.common.Loader
import np.kaamsathi.app.ui.common.appViewModel
import np.kaamsathi.app.ui.components.DropdownField
import np.kaamsathi.app.ui.components.FormErrorBanner
import np.kaamsathi.app.ui.components.FormField
import np.kaamsathi.app.ui.components.LoadContent
import np.kaamsathi.app.ui.components.NotificationsAction
import np.kaamsathi.app.ui.components.PrimaryButton
import np.kaamsathi.app.ui.components.Screen
import np.kaamsathi.app.ui.components.SectionTitle

private const val MAX_ADDRESS = 255

data class CustomerAccount(val profile: CustomerProfile, val zones: List<Zone>)

class AccountViewModel(
    private val profiles: ProfileRepository,
    private val catalog: CatalogRepository,
) : ViewModel() {
    val account = Loader(viewModelScope, ::load)
    private val _action = MutableStateFlow(ActionState())
    val action: StateFlow<ActionState> = _action.asStateFlow()

    init {
        account.refresh()
    }

    private suspend fun load(): Outcome<CustomerAccount> = coroutineScope {
        val zones = async { catalog.zones() }
        profiles.customer().then { profile -> zones.await().map { CustomerAccount(profile, it) } }
    }

    fun save(address: String, zoneId: Int?, zones: List<Zone>) {
        if (_action.value.busy) return
        _action.value = ActionState(busy = true)
        viewModelScope.launch {
            when (val result = profiles.saveCustomer(CustomerProfile(address.trim(), zoneId))) {
                is Outcome.Failure -> _action.value = ActionState(error = result.error)
                is Outcome.Success -> {
                    _action.value = ActionState()
                    account.show(CustomerAccount(result.value, zones))
                }
            }
        }
    }
}

@Composable
fun AccountScreen(privacyPolicyUrl: String?, onNotifications: () -> Unit) {
    val viewModel = appViewModel { app, _ -> AccountViewModel(app.profiles, app.catalog) }
    val state by viewModel.account.state.collectAsStateWithLifecycle()
    val action by viewModel.action.collectAsStateWithLifecycle()

    Screen(
        stringResource(R.string.account_title),
        actions = { NotificationsAction(onNotifications) },
    ) { modifier ->
        LoadContent(
            state,
            viewModel.account::refresh,
            modifier,
            footer = { AccountSection(privacyPolicyUrl) },
        ) { account -> DefaultsForm(account, action, viewModel) }
    }
}

/** Fills in every new booking. */
@Composable
private fun DefaultsForm(
    account: CustomerAccount,
    action: ActionState,
    viewModel: AccountViewModel,
) {
    val savedProfile = account.profile
    // Keyed on the saved values, so that after a save the form shows what the server kept.
    var address by rememberSaveable(savedProfile.defaultAddress) {
        mutableStateOf(savedProfile.defaultAddress)
    }
    var zoneId by rememberSaveable(savedProfile.defaultZoneId) {
        mutableStateOf(savedProfile.defaultZoneId)
    }
    SectionTitle(stringResource(R.string.usual_place))
    DropdownField(
        label = stringResource(R.string.area),
        options = account.zones,
        selected = account.zones.firstOrNull { it.id == zoneId },
        text = { it.name },
        onSelect = { zoneId = it.id },
        error = action.error?.field("default_zone"),
    )
    FormField(
        value = address,
        onValueChange = { address = it },
        label = stringResource(R.string.address),
        maxLength = MAX_ADDRESS,
        error = action.error?.field("default_address"),
    )
    FormErrorBanner(action.error, "default_zone", "default_address")
    val changed = address.trim() != savedProfile.defaultAddress || zoneId != savedProfile.defaultZoneId
    PrimaryButton(
        stringResource(R.string.save_place),
        { viewModel.save(address, zoneId, account.zones) },
        busy = action.busy,
        enabled = changed,
    )
}
