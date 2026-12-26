package np.kaamsathi.app.ui

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runTest
import np.kaamsathi.app.domain.model.ErrorKind
import np.kaamsathi.app.domain.model.Outcome
import np.kaamsathi.app.domain.model.Page
import np.kaamsathi.app.ui.common.LoadState
import np.kaamsathi.app.ui.common.Loader
import np.kaamsathi.app.ui.common.PagedLoader
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class LoadersTest {
    private val offline = failure(ErrorKind.NETWORK)

    @Test
    fun `a failed refresh keeps what was loaded`() = runTest {
        var answer: Outcome<Int> = offline
        val loader = Loader(this) { answer }
        loader.refresh()
        advanceUntilIdle()
        assertEquals(LoadState.Failed(offline.error), loader.state.value)

        answer = Outcome.Success(5)
        loader.refresh()
        assertEquals(LoadState.Loading, loader.state.value)
        advanceUntilIdle()
        answer = offline
        loader.refresh()
        advanceUntilIdle()

        assertEquals(LoadState.Loaded(5, offline.error), loader.state.value)
    }

    @Test
    fun `an older refresh cannot replace a newer value`() = runTest {
        val slow = CompletableDeferred<Outcome<Int>>()
        val loader = Loader(this) { slow.await() }
        loader.refresh()
        testScheduler.runCurrent()

        loader.show(2)
        slow.complete(Outcome.Success(1))
        advanceUntilIdle()

        assertEquals(LoadState.Loaded(2), loader.state.value)
    }

    @Test
    fun `a reload replaces a refresh that started before the change`() = runTest {
        val beforeChange = CompletableDeferred<Outcome<Int>>()
        val answers = ArrayDeque<suspend () -> Outcome<Int>>(
            listOf({ beforeChange.await() }, { Outcome.Success(2) }),
        )
        val loader = Loader(this) { answers.removeFirst()() }
        loader.refresh()
        testScheduler.runCurrent()

        loader.reload()
        beforeChange.complete(Outcome.Success(1))
        advanceUntilIdle()

        assertEquals(LoadState.Loaded(2), loader.state.value)
    }

    @Test
    fun `an older refresh does not undo an action on a row`() = runTest {
        data class Row(val id: Int, val done: Boolean)
        val beforeAction = CompletableDeferred<Unit>()
        var onServer = Row(1, done = false)
        val loader = PagedLoader(this, Row::id) {
            val read = onServer
            if (!read.done) beforeAction.await()
            Outcome.Success(Page(listOf(read), hasMore = false))
        }
        loader.refresh()
        testScheduler.runCurrent()

        onServer = Row(1, done = true)
        loader.replace(onServer)
        beforeAction.complete(Unit)
        advanceUntilIdle()

        assertEquals(listOf(Row(1, done = true)), loader.state.value.items)
        assertFalse(loader.state.value.isLoading)
    }

    @Test
    fun `pages add up, repeated rows show once, and a failure keeps the rows`() = runTest {
        val pages = mutableMapOf<Int, Outcome<Page<Int>>>(
            1 to Outcome.Success(Page(listOf(5, 4), hasMore = true)),
            2 to offline,
        )
        val loader = PagedLoader(this, { it }, pages::getValue)
        assertTrue(loader.state.value.isLoading)
        loader.refresh()
        advanceUntilIdle()
        loader.loadMore()
        advanceUntilIdle()
        assertEquals(listOf(5, 4), loader.state.value.items)
        assertEquals(offline.error, loader.state.value.error)

        pages[2] = Outcome.Success(Page(listOf(4, 3), hasMore = false))
        loader.loadMore()
        advanceUntilIdle()

        assertEquals(listOf(5, 4, 3), loader.state.value.items)
        assertFalse(loader.state.value.hasMore)
    }

    @Test
    fun `a refresh fetches every page that was on screen`() = runTest {
        val asked = mutableListOf<Int>()
        val loader = PagedLoader<Int>(this, { it }) { page ->
            asked += page
            Outcome.Success(Page(listOf(page), hasMore = page < 3))
        }
        loader.refresh()
        advanceUntilIdle()
        loader.loadMore()
        advanceUntilIdle()
        asked.clear()

        loader.refresh(byUser = true)
        assertTrue(loader.state.value.isRefreshing)
        advanceUntilIdle()

        assertEquals(listOf(1, 2), asked)
        assertEquals(listOf(1, 2), loader.state.value.items)
        assertFalse(loader.state.value.isRefreshing)
    }
}
