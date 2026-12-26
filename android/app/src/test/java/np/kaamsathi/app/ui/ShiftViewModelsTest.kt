package np.kaamsathi.app.ui

import androidx.lifecycle.SavedStateHandle
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runTest
import np.kaamsathi.app.domain.model.ApplicationStatus
import np.kaamsathi.app.domain.model.ErrorKind
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.domain.model.Page
import np.kaamsathi.app.domain.model.Payout
import np.kaamsathi.app.domain.model.Shift
import np.kaamsathi.app.domain.model.ShiftApplication
import np.kaamsathi.app.domain.repository.ShiftRepository
import np.kaamsathi.app.ui.common.valueOrNull
import np.kaamsathi.app.ui.student.ApplicationAction
import np.kaamsathi.app.ui.student.ShiftTab
import np.kaamsathi.app.ui.student.ShiftViewModel
import np.kaamsathi.app.ui.student.ShiftsViewModel
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test

private fun shift(isOpen: Boolean = true) = Shift(
    id = 3,
    jobTitle = "Desk",
    description = "",
    businessName = "Himal",
    zoneName = "Thamel",
    address = null,
    isHomeVisit = false,
    startsAt = start,
    endsAt = start.plusSeconds(7_200),
    headcount = 1,
    approvedCount = 0,
    hourlyPayPaisa = 20_000,
    isOpen = isOpen,
)

private fun application(status: ApplicationStatus) =
    ShiftApplication(8, status, shift(), checkedInAt = null, checkedOutAt = null, paidMinutes = null)

private class FakeShifts : ShiftRepository {
    var current = shift()
    var mine = application(ApplicationStatus.APPROVED)
    var answer: Outcome<ShiftApplication> = failure(ErrorKind.CONFLICT, "Too late.")

    override suspend fun shifts(page: Int, zoneId: Int?) =
        Outcome.Success(Page(listOf(current), hasMore = false))

    override suspend fun shift(id: Int) = Outcome.Success(current)
    override suspend fun apply(shiftId: Int) = answer
    override suspend fun applications(page: Int) =
        Outcome.Success(Page(listOf(mine), hasMore = false))

    override suspend fun withdraw(applicationId: Int) = answer
    override suspend fun checkIn(applicationId: Int) = answer
    override suspend fun checkOut(applicationId: Int) = answer
    override suspend fun payouts(page: Int): Outcome<Page<Payout>> = error("not used")
}

@OptIn(ExperimentalCoroutinesApi::class)
class ShiftViewModelsTest {
    @get:Rule
    val main = MainDispatcherRule()
    private val shifts = FakeShifts()
    private val disputes = FakeDisputes()

    @Test
    fun `a refused application shows the reason and the shift as it is now`() = runTest {
        val viewModel = ShiftViewModel(3, shifts)
        viewModel.shift.refresh()
        advanceUntilIdle()
        shifts.current = shift(isOpen = false)

        viewModel.apply()
        advanceUntilIdle()

        assertEquals(false, viewModel.shift.state.value.valueOrNull?.isOpen)
        assertEquals("Too late.", viewModel.application.value.action.error?.message)
    }

    @Test
    fun `a refused action shows the reason and the list as it is now`() = runTest {
        val viewModel = openApplications()
        val shown = shifts.mine
        shifts.mine = application(ApplicationStatus.CANCELLED)

        viewModel.start(shown, ApplicationAction.CHECK_IN)
        advanceUntilIdle()

        assertEquals(ApplicationStatus.CANCELLED, viewModel.mine.state.value.items.single().status)
        assertEquals("Too late.", viewModel.work.value?.progress?.error?.message)
    }

    @Test
    fun `withdrawing asks first, then updates the row`() = runTest {
        val viewModel = openApplications()
        shifts.answer = Outcome.Success(application(ApplicationStatus.WITHDRAWN))

        viewModel.start(shifts.mine, ApplicationAction.WITHDRAW)
        advanceUntilIdle()
        assertEquals(true, viewModel.work.value?.confirming)
        assertEquals(ApplicationStatus.APPROVED, viewModel.mine.state.value.items.single().status)

        viewModel.confirm()
        advanceUntilIdle()
        assertNull(viewModel.work.value)
        assertEquals(ApplicationStatus.WITHDRAWN, viewModel.mine.state.value.items.single().status)
    }

    @Test
    fun `a reported problem shows on its shift`() = runTest {
        val viewModel = openApplications()

        viewModel.start(shifts.mine, ApplicationAction.DISPUTE)
        viewModel.confirm("Not paid")
        advanceUntilIdle()

        assertNull(viewModel.work.value)
        assertEquals("Not paid", viewModel.reported.value[3]?.single()?.reason)
    }

    private fun TestScope.openApplications() =
        ShiftsViewModel(shifts, FakeCatalog, disputes, SavedStateHandle()).also {
            it.select(ShiftTab.MINE)
            advanceUntilIdle()
        }
}
