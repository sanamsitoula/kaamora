package np.kaamsathi.app.ui

import androidx.lifecycle.SavedStateHandle
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runTest
import np.kaamsathi.app.domain.model.ErrorKind
import np.kaamsathi.app.domain.model.OtpRequest
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.domain.model.Role
import np.kaamsathi.app.domain.model.User
import np.kaamsathi.app.ui.auth.AuthStep
import np.kaamsathi.app.ui.auth.AuthViewModel
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class AuthViewModelTest {
    @get:Rule
    val main = MainDispatcherRule()
    private val session = FakeSession()
    private val saved = SavedStateHandle()
    private val viewModel = AuthViewModel(session, saved)
    private val state get() = viewModel.state.value
    private val signedIn = Outcome.Success(User(1, "+9779800000002", "Asha", Role.STUDENT))

    @Test
    fun `a new phone is asked for role and name, and the same code is sent again`() = runTest {
        session.verifyAnswers += failure(ErrorKind.VALIDATION, "Choose.", "role")
        session.verifyAnswers += signedIn
        viewModel.onPhone(" 9800000002 ")
        viewModel.sendCode()
        advanceUntilIdle()
        assertEquals(AuthStep.CODE, state.step)

        viewModel.onCode("12 34-567")
        viewModel.verify()
        advanceUntilIdle()
        assertEquals(AuthStep.SIGN_UP, state.step)
        assertNull(state.action.error)

        viewModel.onRole(Role.STUDENT)
        viewModel.onFullName(" Asha ")
        viewModel.verify()
        advanceUntilIdle()

        assertEquals(
            listOf(
                listOf("9800000002", "123456", null, null),
                listOf("9800000002", "123456", Role.STUDENT, "Asha"),
            ),
            session.verified,
        )
        assertFalse(state.action.busy)
    }

    @Test
    fun `a wrong code is explained and typing clears the message`() = runTest {
        session.verifyAnswers += failure(ErrorKind.SIGNED_OUT, "Wrong code.")
        viewModel.sendCode()
        advanceUntilIdle()
        viewModel.onCode("000000")
        viewModel.verify()
        advanceUntilIdle()

        assertEquals("Wrong code.", state.action.error?.message)
        assertEquals(AuthStep.CODE, state.step)

        viewModel.onCode("00000")
        assertNull(state.action.error)
    }

    @Test
    fun `the debug code shows only when the server sent one`() = runTest {
        viewModel.sendCode()
        advanceUntilIdle()
        assertNull(state.debugCode)

        session.otpAnswer = Outcome.Success(OtpRequest(300, "424242"))
        viewModel.sendCode()
        advanceUntilIdle()
        assertEquals("424242", state.debugCode)
    }

    @Test
    fun `after process death the code step comes back without the code`() = runTest {
        viewModel.onPhone("9800000002")
        viewModel.sendCode()
        advanceUntilIdle()
        viewModel.onCode("123456")

        val restored = AuthViewModel(session, saved).state.value

        assertEquals(AuthStep.CODE, restored.step)
        assertEquals("9800000002", restored.phone)
        assertEquals("", restored.code)
        assertFalse(saved.keys().any { saved.get<Any>(it) == "123456" })
    }
}
