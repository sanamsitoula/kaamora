import Foundation
import Observation

/// Loads one or more paginated sources into a single list.
@MainActor
@Observable
final class PagedListModel<Item: Decodable & Sendable & Identifiable> {
    typealias Fetch = @Sendable (Int) async throws -> Page<Item>
    typealias Order = (Item, Item) -> Bool

    enum Phase: Equatable {
        case loading
        case failed(String)
        case loaded
    }

    private(set) var items: [Item] = []
    private(set) var phase: Phase = .loading
    private(set) var isLoadingMore = false
    /// A refresh or "load more" that failed while older items stay on screen.
    private(set) var notice: String?
    /// The next page of each source, or nil once that source has ended.
    private var nextPages: [Int?] = []
    /// How many pages of each source are on screen.
    private var loadedPages: [Int] = []
    private var loadID = 0

    private let sources: [Fetch]
    private let order: Order?

    init(sources: [Fetch], order: Order? = nil) {
        self.sources = sources
        self.order = order
    }

    convenience init(source: @escaping Fetch) {
        self.init(sources: [source])
    }

    var hasMore: Bool {
        nextPages.contains { $0 != nil }
    }

    /// Starts again from the first page.
    func reload() async {
        if items.isEmpty {
            phase = .loading
        }
        await load(pageCounts: sources.map { _ in 1 })
    }

    /// For a screen that comes back. Fetches the pages already shown again, so changes made
    /// elsewhere appear while the list keeps its length and scroll position.
    func refresh() async {
        if phase == .loaded {
            await load(pageCounts: loadedPages)
        } else {
            await reload()
        }
    }

    private func load(pageCounts: [Int]) async {
        loadID += 1
        let currentLoad = loadID
        // The new ID drops any "load more" still running, so nothing else clears its spinner.
        isLoadingMore = false
        do {
            var fresh: [Item] = []
            var counts: [Int] = []
            var next: [Int?] = []
            for (source, wanted) in zip(sources, pageCounts) {
                var number = 1
                var page = try await source(number)
                fresh.append(contentsOf: page.results)
                while page.hasMore && number < wanted {
                    number += 1
                    page = try await source(number)
                    fresh.append(contentsOf: page.results)
                }
                counts.append(number)
                next.append(page.hasMore ? number + 1 : nil)
            }
            guard currentLoad == loadID else {
                return
            }
            // A "load more" that began meanwhile used the old pages, so it must be dropped too.
            loadID += 1
            items = sorted(Self.unique(fresh))
            loadedPages = counts
            nextPages = next
            notice = nil
            isLoadingMore = false
            phase = .loaded
        } catch {
            guard currentLoad == loadID else {
                return
            }
            show(APIError(error))
        }
    }

    func loadMore() async {
        guard hasMore, !isLoadingMore else {
            return
        }
        let currentLoad = loadID
        isLoadingMore = true
        notice = nil
        do {
            var added: [Item] = []
            var pages = nextPages
            var counts = loadedPages
            for index in sources.indices {
                guard let number = pages[index] else {
                    continue
                }
                let page = try await sources[index](number)
                added.append(contentsOf: page.results)
                pages[index] = page.hasMore ? number + 1 : nil
                counts[index] = number
            }
            guard currentLoad == loadID else {
                return
            }
            items = sorted(Self.unique(items + added))
            nextPages = pages
            loadedPages = counts
            isLoadingMore = false
        } catch {
            guard currentLoad == loadID else {
                return
            }
            isLoadingMore = false
            show(APIError(error))
        }
    }

    private func show(_ error: APIError) {
        if error == .cancelled {
            return
        }
        if items.isEmpty {
            phase = .failed(error.message)
        } else {
            notice = error.message
        }
    }

    /// Pages shift when new rows arrive, so the same row can come back twice.
    private static func unique(_ list: [Item]) -> [Item] {
        var seen = Set<Item.ID>()
        return list.filter { seen.insert($0.id).inserted }
    }

    private func sorted(_ list: [Item]) -> [Item] {
        guard let order else {
            return list
        }
        return list.sorted(by: order)
    }
}
