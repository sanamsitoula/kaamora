package np.kaamsathi.app.ui.student

import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Column
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.StateFlow
import np.kaamsathi.app.R
import np.kaamsathi.app.domain.model.Booking
import np.kaamsathi.app.domain.model.BookingStatus
import np.kaamsathi.app.domain.repository.BookingRepository
import np.kaamsathi.app.ui.booking.BookingTicket
import np.kaamsathi.app.ui.common.PagedLoader
import np.kaamsathi.app.ui.common.appViewModel
import np.kaamsathi.app.ui.components.NotificationsAction
import np.kaamsathi.app.ui.components.PagedList
import np.kaamsathi.app.ui.components.Screen
import np.kaamsathi.app.ui.components.SectionTabs

enum class GigTab(
    @param:StringRes val label: Int,
    @param:StringRes val emptyTitle: Int,
    @param:StringRes val emptyBody: Int,
    val statuses: Set<BookingStatus>,
) {
    OFFERED(
        R.string.gigs_offered,
        R.string.gigs_offered_empty,
        R.string.gigs_offered_empty_body,
        setOf(BookingStatus.ASSIGNED),
    ),
    UPCOMING(
        R.string.gigs_upcoming,
        R.string.gigs_upcoming_empty,
        R.string.gigs_upcoming_empty_body,
        setOf(BookingStatus.IN_PROGRESS, BookingStatus.ACCEPTED),
    ),
    PAST(
        R.string.gigs_past,
        R.string.gigs_past_empty,
        R.string.gigs_past_empty_body,
        setOf(BookingStatus.COMPLETED, BookingStatus.CANCELLED),
    ),
}

class GigsViewModel(bookings: BookingRepository, private val saved: SavedStateHandle) : ViewModel() {
    val tab: StateFlow<GigTab> = saved.getStateFlow(TAB, GigTab.OFFERED)
    private val lists = GigTab.entries.associateWith { tab ->
        PagedLoader(viewModelScope, Booking::id) { bookings.bookings(it, tab.statuses) }
    }

    fun list(tab: GigTab): PagedLoader<Booking> = lists.getValue(tab)

    fun select(tab: GigTab) {
        saved[TAB] = tab
        list(tab).refresh()
    }

    private companion object {
        const val TAB = "tab"
    }
}

@Composable
fun GigsScreen(onOpen: (bookingId: Int) -> Unit, onNotifications: () -> Unit) {
    val viewModel = appViewModel { app, saved -> GigsViewModel(app.bookings, saved) }
    val tab by viewModel.tab.collectAsStateWithLifecycle()
    val list = viewModel.list(tab)
    val state by list.state.collectAsStateWithLifecycle()
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { viewModel.list(viewModel.tab.value).refresh() }

    Screen(
        stringResource(R.string.gigs_title),
        actions = { NotificationsAction(onNotifications) },
    ) { modifier ->
        Column(modifier) {
            SectionTabs(GigTab.entries, tab, { stringResource(it.label) }, viewModel::select)
            PagedList(
                state = state,
                key = Booking::id,
                emptyTitle = stringResource(tab.emptyTitle),
                emptyBody = stringResource(tab.emptyBody),
                onRefresh = { list.refresh(byUser = true) },
                onLoadMore = list::loadMore,
            ) { booking -> BookingTicket(booking, asStudent = true) { onOpen(booking.id) } }
        }
    }
}
