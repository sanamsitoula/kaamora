package np.kaamsathi.app.ui.student

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import java.time.LocalDate
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import np.kaamsathi.app.domain.model.Category
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.domain.model.StudentProfile
import np.kaamsathi.app.domain.model.Zone
import np.kaamsathi.app.domain.model.map
import np.kaamsathi.app.domain.model.then
import np.kaamsathi.app.domain.repository.CatalogRepository
import np.kaamsathi.app.domain.repository.ProfileRepository
import np.kaamsathi.app.ui.common.ActionState
import np.kaamsathi.app.ui.common.Loader

@Serializable
data class ProfileForm(
    val dateOfBirth: String?,
    val college: String,
    val bio: String,
    val skillIds: Set<Int>,
    val zoneIds: Set<Int>,
)

data class ProfileOptions(
    val profile: StudentProfile,
    val categories: List<Category>,
    val zones: List<Zone>,
)

data class EditProfileState(
    /** Null until the profile has loaded. */
    val form: ProfileForm? = null,
    val action: ActionState = ActionState(),
    val saved: Boolean = false,
)

class EditProfileViewModel(
    private val profiles: ProfileRepository,
    private val catalog: CatalogRepository,
    private val saved: SavedStateHandle,
) : ViewModel() {
    val options = Loader(viewModelScope, ::load)
    private val _state = MutableStateFlow(EditProfileState())
    val state: StateFlow<EditProfileState> = _state.asStateFlow()

    init {
        options.refresh()
    }

    private suspend fun load(): Outcome<ProfileOptions> = coroutineScope {
        val categories = async { catalog.categories() }
        val zones = async { catalog.zones() }
        profiles.student().then { profile ->
            categories.await().then { skills ->
                zones.await().map { areas ->
                    startForm(profile)
                    ProfileOptions(profile, skills, areas)
                }
            }
        }
    }

    private fun startForm(profile: StudentProfile) {
        val restored = saved.get<String>(FORM)?.let { Json.decodeFromString<ProfileForm>(it) }
        val form = restored ?: ProfileForm(
            dateOfBirth = profile.dateOfBirth?.toString(),
            college = profile.college,
            bio = profile.bio,
            skillIds = profile.skillIds,
            zoneIds = profile.zoneIds,
        )
        _state.update { it.copy(form = form) }
    }

    fun edit(change: (ProfileForm) -> ProfileForm) {
        val form = _state.value.form ?: return
        val changed = change(form)
        saved[FORM] = Json.encodeToString(changed)
        _state.update { it.copy(form = changed, action = it.action.copy(error = null)) }
    }

    fun save(identityLocked: Boolean) {
        val form = _state.value.form ?: return
        if (_state.value.action.busy) return
        _state.update { it.copy(action = ActionState(busy = true)) }
        viewModelScope.launch {
            val result = profiles.saveStudent(
                dateOfBirth = form.dateOfBirth?.let(LocalDate::parse),
                college = form.college.trim(),
                bio = form.bio.trim(),
                skillIds = form.skillIds,
                zoneIds = form.zoneIds,
                identityLocked = identityLocked,
            )
            when (result) {
                is Outcome.Failure ->
                    _state.update { it.copy(action = ActionState(error = result.error)) }
                is Outcome.Success -> _state.update { it.copy(saved = true) }
            }
        }
    }

    private companion object {
        const val FORM = "form"
    }
}
