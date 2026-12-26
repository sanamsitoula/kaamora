package np.kaamsathi.app.ui

import androidx.lifecycle.SavedStateHandle
import java.time.LocalDate
import java.time.LocalTime
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runTest
import np.kaamsathi.app.domain.model.CustomerProfile
import np.kaamsathi.app.domain.model.ErrorKind
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.ui.common.LoadState
import np.kaamsathi.app.ui.customer.NewBookingViewModel
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class NewBookingViewModelTest {
    @get:Rule
    val main = MainDispatcherRule()
    private val bookings = FakeBookings()
    private val profile = Outcome.Success(CustomerProfile("Road 1", 2))

    private fun TestScope.open(saved: SavedStateHandle = SavedStateHandle()) =
        NewBookingViewModel(1, FakeCatalog, FakeProfiles(profile), bookings, saved)
            .also { advanceUntilIdle() }

    private fun NewBookingViewModel.pickStart() {
        onDate(LocalDate.of(2026, 1, 3))
        onTime(LocalTime.of(10, 0))
    }

    private fun TestScope.submit(viewModel: NewBookingViewModel) {
        viewModel.submit()
        advanceUntilIdle()
    }

    @Test
    fun `starts with the usual place, the shortest time and the server's price`() = runTest {
        val state = open().state.value

        assertEquals("Road 1", state.form?.address)
        assertEquals(2, state.form?.zoneId)
        assertEquals(60, state.form?.durationMinutes)
        assertEquals(LoadState.Loaded(30_000L), state.quote)
    }

    @Test
    fun `quick changes of length ask for one price`() = runTest {
        val viewModel = open()
        bookings.quoted.clear()

        listOf(90, 120, 150).forEach(viewModel::onDuration)
        advanceUntilIdle()

        assertEquals(listOf(150), bookings.quoted)
    }

    @Test
    fun `an unfinished form is not sent`() = runTest {
        val viewModel = open()

        submit(viewModel)

        assertTrue(viewModel.state.value.showMissing)
        assertTrue(bookings.created.isEmpty())
    }

    @Test
    fun `picked times are sent as Nepal time and success opens the booking`() = runTest {
        val viewModel = open()
        viewModel.pickStart()

        submit(viewModel)
        submit(viewModel)

        assertEquals(start, bookings.created.single().first.startsAt)
        assertEquals(9, viewModel.state.value.createdId)
    }

    @Test
    fun `retries and changes keep the key, even after process death`() = runTest {
        val saved = SavedStateHandle()
        val viewModel = open(saved)
        viewModel.pickStart()
        bookings.createAnswer = failure(ErrorKind.TIMEOUT)

        submit(viewModel)
        submit(viewModel)
        viewModel.onNotes("Bring gloves")
        submit(viewModel)
        val restored = open(saved)
        assertEquals("Bring gloves", restored.state.value.form?.notes)
        submit(restored)

        assertEquals(4, bookings.created.size)
        assertEquals(1, bookings.created.map { it.second }.toSet().size)
    }

    @Test
    fun `the next booking gets another key`() = runTest {
        val saved = SavedStateHandle()
        repeat(2) {
            val viewModel = open(saved)
            viewModel.pickStart()
            submit(viewModel)
        }

        assertNotEquals(bookings.created[0].second, bookings.created[1].second)
    }

    @Test
    fun `a refusal shows the server's reason and makes no booking`() = runTest {
        val viewModel = open()
        viewModel.pickStart()
        bookings.createAnswer = failure(ErrorKind.CONFLICT, "Your earlier request went through.")

        submit(viewModel)

        val state = viewModel.state.value
        assertEquals("Your earlier request went through.", state.action.error?.message)
        assertEquals(ErrorKind.CONFLICT, state.action.error?.kind)
        assertNull(state.createdId)
    }
}
