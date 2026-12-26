package np.kaamsathi.app.data.repository

import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import np.kaamsathi.app.data.remote.BookingBody
import np.kaamsathi.app.data.remote.DisputeBody
import np.kaamsathi.app.data.remote.KaamSathiApi
import np.kaamsathi.app.data.remote.NoteBody
import np.kaamsathi.app.data.remote.QuoteBody
import np.kaamsathi.app.data.remote.ReviewBody
import np.kaamsathi.app.data.remote.apiCall
import np.kaamsathi.app.data.remote.toCategory
import np.kaamsathi.app.data.remote.toDomain
import np.kaamsathi.app.data.remote.toPage
import np.kaamsathi.app.data.remote.toZone
import np.kaamsathi.app.domain.model.Booking
import np.kaamsathi.app.domain.model.BookingStatus
import np.kaamsathi.app.domain.model.ErrorKind
import np.kaamsathi.app.domain.model.NewBooking
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.domain.model.Page
import np.kaamsathi.app.domain.repository.BookingRepository
import np.kaamsathi.app.domain.repository.CatalogRepository
import np.kaamsathi.app.domain.repository.DisputeRepository
import np.kaamsathi.app.domain.repository.ShiftRepository

private const val FIRST_PAGE = 1
private const val MAX_PAGE_SIZE = 100

class CatalogRepositoryImpl(private val api: KaamSathiApi) : CatalogRepository {
    override suspend fun services() = apiCall { api.services().map { it.toDomain() } }
    override suspend fun categories() = apiCall { api.categories().map { it.toCategory() } }
    override suspend fun zones() = apiCall { api.zones().map { it.toZone() } }
}

class BookingRepositoryImpl(private val api: KaamSathiApi) : BookingRepository {
    /** The API filters by one status at a time, so several statuses mean several calls. */
    override suspend fun bookings(
        page: Int,
        statuses: Set<BookingStatus>,
    ): Outcome<Page<Booking>> {
        if (statuses.isEmpty()) return bookingPage(page, null)
        val answers = coroutineScope {
            statuses.map { async { bookingPage(page, it.wire) } }.awaitAll()
        }
        val pages = answers.map {
            when (it) {
                is Outcome.Success -> it.value
                is Outcome.Failure -> return it
            }
        }
        val items = pages.flatMap { it.items }.sortedByDescending { it.id }
        return Outcome.Success(Page(items, pages.any { it.hasMore }))
    }

    /** One status can run out of pages before another; past the end the API answers 404. */
    private suspend fun bookingPage(page: Int, status: String?): Outcome<Page<Booking>> {
        val answer = apiCall { api.bookings(page, status).toPage { it.toDomain() } }
        val pastTheEnd = page > FIRST_PAGE &&
            answer is Outcome.Failure && answer.error.kind == ErrorKind.NOT_FOUND
        return if (pastTheEnd) Outcome.Success(Page(emptyList(), hasMore = false)) else answer
    }

    override suspend fun booking(id: Int) = apiCall { api.booking(id).toDomain() }

    override suspend fun quote(serviceId: Int, durationMinutes: Int) =
        apiCall { api.quote(QuoteBody(serviceId, durationMinutes)).pricePaisa }

    override suspend fun create(booking: NewBooking, idempotencyKey: String) = apiCall {
        api.createBooking(
            idempotencyKey,
            BookingBody(
                service = booking.serviceId,
                durationMinutes = booking.durationMinutes,
                zone = booking.zoneId,
                address = booking.address,
                notes = booking.notes,
                startsAt = booking.startsAt.toString(),
            ),
        ).toDomain()
    }

    override suspend fun cancel(id: Int, note: String) =
        apiCall { api.cancelBooking(id, NoteBody(note)).toDomain() }

    override suspend fun accept(id: Int) = apiCall { api.acceptBooking(id).toDomain() }
    override suspend fun decline(id: Int, note: String) =
        apiCall { api.declineBooking(id, NoteBody(note)) }

    override suspend fun checkIn(id: Int) = apiCall { api.checkInBooking(id).toDomain() }
    override suspend fun checkOut(id: Int) = apiCall { api.checkOutBooking(id).toDomain() }
    override suspend fun review(bookingId: Int, rating: Int, comment: String) =
        apiCall { api.review(ReviewBody(bookingId, rating, comment)) }
}

class DisputeRepositoryImpl(private val api: KaamSathiApi) : DisputeRepository {
    override suspend fun disputes() =
        apiCall { api.disputes(MAX_PAGE_SIZE).results.map { it.toDomain() } }

    override suspend fun disputeBooking(bookingId: Int, reason: String) =
        apiCall { api.dispute(DisputeBody(reason, booking = bookingId)).toDomain() }

    override suspend fun disputeShift(shiftId: Int, reason: String) =
        apiCall { api.dispute(DisputeBody(reason, shift = shiftId)).toDomain() }
}

class ShiftRepositoryImpl(private val api: KaamSathiApi) : ShiftRepository {
    override suspend fun shifts(page: Int, zoneId: Int?) =
        apiCall { api.shifts(page, zoneId).toPage { it.toDomain() } }

    override suspend fun shift(id: Int) = apiCall { api.shift(id).toDomain() }
    override suspend fun apply(shiftId: Int) = apiCall { api.apply(shiftId).toDomain() }
    override suspend fun applications(page: Int) =
        apiCall { api.applications(page).toPage { it.toDomain() } }

    override suspend fun withdraw(applicationId: Int) =
        apiCall { api.withdraw(applicationId).toDomain() }

    override suspend fun checkIn(applicationId: Int) =
        apiCall { api.checkInShift(applicationId).toDomain() }

    override suspend fun checkOut(applicationId: Int) =
        apiCall { api.checkOutShift(applicationId).toDomain() }

    override suspend fun payouts(page: Int) = apiCall { api.payouts(page).toPage { it.toDomain() } }
}
