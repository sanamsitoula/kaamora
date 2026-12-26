import XCTest
@testable import KaamSathi

private struct Row: Decodable, Sendable, Identifiable, Equatable {
    let id: Int
    let text: String
}

/// Serves two pages of one row each. Tests can change the text, fail, or hold page 2.
private actor RowServer {
    private var text = "old"
    private var isFailing = false
    private var isHoldingSecondPage = false
    private var held: CheckedContinuation<Void, Never>?

    func change(text: String) {
        self.text = text
    }

    func fail() {
        isFailing = true
    }

    func holdSecondPage() {
        isHoldingSecondPage = true
    }

    func isHolding() -> Bool {
        held != nil
    }

    func releaseSecondPage() {
        held?.resume()
        held = nil
    }

    func page(_ number: Int) async throws -> Page<Row> {
        if number == 2 && isHoldingSecondPage {
            await withCheckedContinuation { continuation in
                held = continuation
            }
        }
        if isFailing {
            throw APIError.offline
        }
        let next = number == 1 ? "page-2" : nil
        let rows = [Row(id: number, text: text)]
        return Page<Row>(count: 2, next: next, previous: nil, results: rows)
    }
}

@MainActor
final class PagedListTests: XCTestCase {
    private func makeList(_ server: RowServer) -> PagedListModel<Row> {
        PagedListModel<Row>(source: { number in
            try await server.page(number)
        })
    }

    func testComingBackKeepsThePagesAndShowsChanges() async {
        let server = RowServer()
        let list = makeList(server)
        await list.refresh()
        await list.loadMore()
        XCTAssertEqual(list.items.map { $0.id }, [1, 2])
        await server.change(text: "new")

        await list.refresh()

        XCTAssertEqual(list.items.map { $0.id }, [1, 2])
        XCTAssertEqual(list.items.map { $0.text }, ["new", "new"])
        XCTAssertFalse(list.hasMore)
    }

    func testFailedReloadDuringLoadMoreClearsTheSpinner() async {
        let server = RowServer()
        let list = makeList(server)
        await list.reload()
        await server.holdSecondPage()
        let loadingMore = Task { await list.loadMore() }
        while await !server.isHolding() {
            await Task.yield()
        }
        XCTAssertTrue(list.isLoadingMore)
        await server.fail()

        await list.reload()

        XCTAssertFalse(list.isLoadingMore)
        XCTAssertEqual(list.items.map { $0.id }, [1])
        XCTAssertEqual(list.notice, APIError.offline.message)
        await server.releaseSecondPage()
        await loadingMore.value
        XCTAssertFalse(list.isLoadingMore)
    }
}
