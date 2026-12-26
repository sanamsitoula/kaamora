package np.kaamsathi.app.ui.student

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import np.kaamsathi.app.R
import np.kaamsathi.app.domain.model.StudentProfile
import np.kaamsathi.app.domain.model.VerificationStatus
import np.kaamsathi.app.domain.repository.ProfileRepository
import np.kaamsathi.app.ui.common.AccountSection
import np.kaamsathi.app.ui.common.Loader
import np.kaamsathi.app.ui.common.appViewModel
import np.kaamsathi.app.ui.common.label
import np.kaamsathi.app.ui.common.valueOrNull
import np.kaamsathi.app.ui.components.LinkRow
import np.kaamsathi.app.ui.components.LoadContent
import np.kaamsathi.app.ui.components.Note
import np.kaamsathi.app.ui.components.NotificationsAction
import np.kaamsathi.app.ui.components.Screen

class ProfileViewModel(profiles: ProfileRepository) : ViewModel() {
    val profile = Loader(viewModelScope, profiles::student)
}

@Composable
fun ProfileScreen(
    privacyPolicyUrl: String?,
    onEdit: () -> Unit,
    onAvailability: () -> Unit,
    onKyc: () -> Unit,
    onNotifications: () -> Unit,
) {
    val viewModel = appViewModel { app, _ -> ProfileViewModel(app.profiles) }
    val state by viewModel.profile.state.collectAsStateWithLifecycle()
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { viewModel.profile.refresh() }
    val canChangeName = state.valueOrNull?.identityLocked != true

    Screen(
        stringResource(R.string.profile_title),
        actions = { NotificationsAction(onNotifications) },
    ) { modifier ->
        LoadContent(
            state,
            viewModel.profile::refresh,
            modifier,
            footer = { AccountSection(privacyPolicyUrl, canChangeName) },
        ) { profile -> ProfileLinks(profile, onEdit, onAvailability, onKyc) }
    }
}

@Composable
private fun ProfileLinks(
    profile: StudentProfile,
    onEdit: () -> Unit,
    onAvailability: () -> Unit,
    onKyc: () -> Unit,
) {
    if (profile.verification != VerificationStatus.APPROVED) {
        Note(stringResource(R.string.verify_to_work))
    }
    LinkRow(
        stringResource(R.string.verification_title),
        onKyc,
        detail = stringResource(profile.verification.label()),
    )
    LinkRow(
        stringResource(R.string.about_you),
        onEdit,
        detail = profile.college.ifBlank { stringResource(R.string.about_you_empty) },
    )
    LinkRow(
        stringResource(R.string.availability_title),
        onAvailability,
        detail = stringResource(R.string.availability_detail),
    )
}
