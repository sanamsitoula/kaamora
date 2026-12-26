package np.kaamsathi.app.ui.customer

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import np.kaamsathi.app.R
import np.kaamsathi.app.domain.model.Booking
import np.kaamsathi.app.domain.repository.BookingRepository
import np.kaamsathi.app.ui.booking.BookingTicket
import np.kaamsathi.app.ui.common.PagedLoader
import np.kaamsathi.app.ui.common.appViewModel
import np.kaamsathi.app.ui.components.NotificationsAction
import np.kaamsathi.app.ui.components.PagedList
import np.kaamsathi.app.ui.components.Screen

class BookingsViewModel(bookings: BookingRepository) : ViewModel() {
    val list = PagedLoader(viewModelScope, Booking::id) { page -> bookings.bookings(page) }
}

@Composable
fun BookingsScreen(onOpen: (bookingId: Int) -> Unit, onNotifications: () -> Unit) {
    val viewModel = appViewModel { app, _ -> BookingsViewModel(app.bookings) }
    val state by viewModel.list.state.collectAsStateWithLifecycle()
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { viewModel.list.refresh() }

    Screen(
        stringResource(R.string.bookings_title),
        actions = { NotificationsAction(onNotifications) },
    ) { modifier ->
        PagedList(
            state = state,
            key = Booking::id,
            emptyTitle = stringResource(R.string.bookings_empty),
            emptyBody = stringResource(R.string.bookings_empty_body),
            onRefresh = { viewModel.list.refresh(byUser = true) },
            onLoadMore = viewModel.list::loadMore,
            modifier = modifier,
        ) { booking -> BookingTicket(booking, asStudent = false) { onOpen(booking.id) } }
    }
}
