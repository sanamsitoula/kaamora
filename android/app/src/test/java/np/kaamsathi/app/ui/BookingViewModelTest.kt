package np.kaamsathi.app.ui

import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runTest
import np.kaamsathi.app.domain.model.BookingStatus
import np.kaamsathi.app.domain.model.Dispute
import np.kaamsathi.app.domain.model.ErrorKind
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.ui.booking.BookingDialog
import np.kaamsathi.app.ui.booking.BookingViewModel
import np.kaamsathi.app.ui.common.valueOrNull
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class BookingViewModelTest {
    @get:Rule
    val main = MainDispatcherRule()
    private val bookings = FakeBookings()
    private val disputes = FakeDisputes()

    private fun TestScope.open() = BookingViewModel(1, bookings, disputes).also {
        it.detail.refresh()
        advanceUntilIdle()
    }

    private val BookingViewModel.shown get() = detail.state.value.valueOrNull

    @Test
    fun `an action shows the booking as it is afterwards`() = runTest {
        bookings.current = Outcome.Success(aBooking(status = BookingStatus.ASSIGNED))
        val viewModel = open()
        bookings.current = Outcome.Success(aBooking(status = BookingStatus.ACCEPTED))

        viewModel.accept()
        advanceUntilIdle()

        assertEquals(BookingStatus.ACCEPTED, viewModel.shown?.booking?.status)
        assertFalse(viewModel.actions.value.action.busy)
    }

    @Test
    fun `a refusal keeps the dialog open with the server's reason`() = runTest {
        val viewModel = open()
        bookings.actionAnswer = failure(ErrorKind.CONFLICT, "Too early to check out.")
        viewModel.open(BookingDialog.CHECK_OUT)

        viewModel.checkOut()
        advanceUntilIdle()

        val actions = viewModel.actions.value
        assertEquals(BookingDialog.CHECK_OUT, actions.dialog)
        assertEquals("Too early to check out.", actions.action.error?.message)
    }

    @Test
    fun `a refusal because the booking changed shows its new state and the reason`() = runTest {
        bookings.current = Outcome.Success(aBooking(status = BookingStatus.ASSIGNED))
        val viewModel = open()
        bookings.current = Outcome.Success(aBooking(status = BookingStatus.CANCELLED))
        bookings.actionAnswer = failure(ErrorKind.CONFLICT, "It was cancelled.")

        viewModel.accept()
        advanceUntilIdle()

        assertEquals(BookingStatus.CANCELLED, viewModel.shown?.booking?.status)
        assertEquals("It was cancelled.", viewModel.actions.value.action.error?.message)
    }

    @Test
    fun `declining leaves the booking, which the student can no longer see`() = runTest {
        val viewModel = open()

        viewModel.decline("Ill")
        advanceUntilIdle()

        assertTrue(viewModel.actions.value.declined)
    }

    @Test
    fun `shows only disputes about this booking, and works without them`() = runTest {
        disputes.answer = Outcome.Success(
            listOf(
                Dispute(1, 1, null, "Late", isResolved = false, resolution = ""),
                Dispute(2, null, 1, "A shift", isResolved = false, resolution = ""),
            ),
        )
        assertEquals(listOf(1), open().shown?.disputes?.map { it.id })

        disputes.answer = failure(ErrorKind.SERVER)
        val withoutDisputes = open()
        assertEquals(1, withoutDisputes.shown?.booking?.id)
        assertNull(withoutDisputes.shown?.disputes)
    }

    @Test
    fun `a report appears once it is sent`() = runTest {
        val viewModel = open()
        viewModel.open(BookingDialog.DISPUTE)

        viewModel.dispute("Nobody came")
        advanceUntilIdle()

        assertNull(viewModel.actions.value.dialog)
        assertEquals("Nobody came", viewModel.shown?.disputes?.single()?.reason)
    }

    @Test
    fun `a confirmed booking cannot be cancelled from its start time`() {
        val before = start.minusSeconds(1)

        assertTrue(aBooking(status = BookingStatus.ACCEPTED).customerCanCancel(before))
        assertFalse(aBooking(status = BookingStatus.ACCEPTED).customerCanCancel(start))
        assertTrue(aBooking(status = BookingStatus.REQUESTED).customerCanCancel(start))
        assertTrue(aBooking(status = BookingStatus.ASSIGNED).customerCanCancel(start))
        assertFalse(aBooking(status = BookingStatus.IN_PROGRESS).customerCanCancel(before))
    }
}
