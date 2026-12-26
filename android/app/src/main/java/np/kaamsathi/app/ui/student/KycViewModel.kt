package np.kaamsathi.app.ui.student

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import np.kaamsathi.app.data.files.ReadResult
import np.kaamsathi.app.data.files.UploadReader
import np.kaamsathi.app.domain.model.DocType
import np.kaamsathi.app.domain.model.KycDocument
import np.kaamsathi.app.domain.model.KycStatus
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.domain.model.map
import np.kaamsathi.app.domain.model.then
import np.kaamsathi.app.domain.repository.KycRepository
import np.kaamsathi.app.ui.common.ActionState
import np.kaamsathi.app.ui.common.Loader

data class Kyc(val status: KycStatus, val documents: List<KycDocument>)

enum class KycWork { NONE, UPLOADING, DELETING, SUBMITTING }

data class KycActions(
    val work: KycWork = KycWork.NONE,
    val action: ActionState = ActionState(),
    /** Set when the picked file never left the phone. */
    val rejected: ReadResult.Rejected? = null,
)

class KycViewModel(
    private val kyc: KycRepository,
    private val reader: UploadReader,
    private val saved: SavedStateHandle,
) : ViewModel() {
    val state = Loader(viewModelScope, ::load)

    /** Saved, because Android may end the app while the photo picker is open. */
    val docType: StateFlow<DocType> = saved.getStateFlow(DOC_TYPE, DocType.CITIZENSHIP)
    private val _actions = MutableStateFlow(KycActions())
    val actions: StateFlow<KycActions> = _actions.asStateFlow()

    private suspend fun load(): Outcome<Kyc> = coroutineScope {
        val documents = async { kyc.documents() }
        kyc.status().then { status -> documents.await().map { Kyc(status, it) } }
    }

    fun chooseType(type: DocType) {
        saved[DOC_TYPE] = type
    }

    /** [uri] is null when the user left the picker without choosing. */
    fun upload(uri: String?) {
        if (uri == null) return
        act(KycWork.UPLOADING) {
            when (val read = reader.read(uri)) {
                is ReadResult.Ready -> kyc.upload(docType.value, read.file)
                is ReadResult.Rejected -> {
                    _actions.value = KycActions(rejected = read)
                    null
                }
            }
        }
    }

    fun delete(document: KycDocument) = act(KycWork.DELETING) { kyc.delete(document.id) }
    fun submit() = act(KycWork.SUBMITTING) { kyc.submit() }

    /** [call] returns null when it has already explained itself. */
    private fun act(work: KycWork, call: suspend () -> Outcome<*>?) {
        if (_actions.value.action.busy) return
        _actions.value = KycActions(work, ActionState(busy = true))
        viewModelScope.launch {
            when (val result = call()) {
                null -> Unit
                is Outcome.Failure -> {
                    if (result.error.meansStaleData) state.reload()
                    _actions.value = KycActions(action = ActionState(error = result.error))
                }
                is Outcome.Success -> {
                    state.reload()
                    _actions.value = KycActions()
                }
            }
        }
    }

    private companion object {
        const val DOC_TYPE = "doc_type"
    }
}
