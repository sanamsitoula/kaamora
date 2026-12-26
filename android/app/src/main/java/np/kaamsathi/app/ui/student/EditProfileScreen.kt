package np.kaamsathi.app.ui.student

import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.LocalDate
import np.kaamsathi.app.R
import np.kaamsathi.app.domain.format.KathmanduTime
import np.kaamsathi.app.domain.model.Category
import np.kaamsathi.app.domain.model.Zone
import np.kaamsathi.app.ui.common.ActionState
import np.kaamsathi.app.ui.common.appViewModel
import np.kaamsathi.app.ui.components.DateDialog
import np.kaamsathi.app.ui.components.FormErrorBanner
import np.kaamsathi.app.ui.components.FormField
import np.kaamsathi.app.ui.components.LoadContent
import np.kaamsathi.app.ui.components.MultiChoice
import np.kaamsathi.app.ui.components.Note
import np.kaamsathi.app.ui.components.PickerField
import np.kaamsathi.app.ui.components.PrimaryButton
import np.kaamsathi.app.ui.components.Screen
import np.kaamsathi.app.ui.components.SectionTitle

private const val MAX_COLLEGE = 150
private const val MAX_BIO = 600
private val EarliestBirth = LocalDate.of(1940, 1, 1)

@Composable
fun EditProfileScreen(onBack: () -> Unit) {
    val viewModel =
        appViewModel { app, saved -> EditProfileViewModel(app.profiles, app.catalog, saved) }
    val options by viewModel.options.state.collectAsStateWithLifecycle()
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(state.saved) { if (state.saved) onBack() }

    Screen(stringResource(R.string.about_you), onBack) { modifier ->
        LoadContent(options, viewModel.options::refresh, modifier) { loaded ->
            state.form?.let { form ->
                IdentityFields(form, loaded.profile.identityLocked, state.action, viewModel)
                WorkFields(form, loaded, state.action, viewModel)
                FormErrorBanner(state.action.error, "date_of_birth", "college", "bio")
                PrimaryButton(
                    stringResource(R.string.save_profile),
                    { viewModel.save(loaded.profile.identityLocked) },
                    busy = state.action.busy,
                )
            }
        }
    }
}

@Composable
private fun IdentityFields(
    form: ProfileForm,
    locked: Boolean,
    action: ActionState,
    viewModel: EditProfileViewModel,
) {
    var picking by rememberSaveable { mutableStateOf(false) }
    val birth = form.dateOfBirth?.let(LocalDate::parse)
    if (locked) Note(stringResource(R.string.identity_locked))
    PickerField(
        label = stringResource(R.string.date_of_birth),
        value = birth?.let(KathmanduTime::birthDate),
        placeholder = stringResource(R.string.choose_date),
        onClick = { picking = true },
        error = action.error?.field("date_of_birth"),
        enabled = !locked,
    )
    FormField(
        value = form.college,
        onValueChange = { college -> viewModel.edit { it.copy(college = college) } },
        label = stringResource(R.string.college),
        maxLength = MAX_COLLEGE,
        error = action.error?.field("college"),
        enabled = !locked,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
    )
    if (picking) {
        DateDialog(
            initial = birth,
            range = EarliestBirth..KathmanduTime.today(),
            onPick = { date ->
                viewModel.edit { it.copy(dateOfBirth = date.toString()) }
                picking = false
            },
            onDismiss = { picking = false },
        )
    }
}

@Composable
private fun WorkFields(
    form: ProfileForm,
    options: ProfileOptions,
    action: ActionState,
    viewModel: EditProfileViewModel,
) {
    FormField(
        value = form.bio,
        onValueChange = { bio -> viewModel.edit { it.copy(bio = bio) } },
        label = stringResource(R.string.bio),
        maxLength = MAX_BIO,
        minLines = 3,
        error = action.error?.field("bio"),
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
    )
    SectionTitle(stringResource(R.string.skills))
    if (options.categories.isEmpty()) Text(stringResource(R.string.nothing_to_choose))
    MultiChoice(options.categories, { it.id in form.skillIds }, Category::name) { skill ->
        viewModel.edit { it.copy(skillIds = it.skillIds.toggle(skill.id)) }
    }
    SectionTitle(stringResource(R.string.areas))
    if (options.zones.isEmpty()) Text(stringResource(R.string.nothing_to_choose))
    MultiChoice(options.zones, { it.id in form.zoneIds }, Zone::name) { zone ->
        viewModel.edit { it.copy(zoneIds = it.zoneIds.toggle(zone.id)) }
    }
}

private fun Set<Int>.toggle(id: Int) = if (id in this) this - id else this + id
