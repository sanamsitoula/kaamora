import SwiftUI

/// Shows a `PagedListModel` with its loading, empty, error and loaded states.
struct PagedListView<Item: Decodable & Sendable & Identifiable, Row: View>: View {
    private let model: PagedListModel<Item>
    private let emptySymbol: String
    private let emptyTitle: String
    private let emptyMessage: String
    private let row: (Item) -> Row

    init(
        model: PagedListModel<Item>,
        emptySymbol: String,
        emptyTitle: String,
        emptyMessage: String,
        @ViewBuilder row: @escaping (Item) -> Row
    ) {
        self.model = model
        self.emptySymbol = emptySymbol
        self.emptyTitle = emptyTitle
        self.emptyMessage = emptyMessage
        self.row = row
    }

    var body: some View {
        ZStack {
            content
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(KSColor.background)
        .task {
            await model.refresh()
        }
    }

    @ViewBuilder
    private var content: some View {
        switch model.phase {
        case .loading:
            LoadingStateView()
        case .failed(let message):
            ErrorStateView(message: message) {
                await model.reload()
            }
        case .loaded:
            if model.items.isEmpty {
                EmptyStateView(symbol: emptySymbol, title: emptyTitle, message: emptyMessage) {
                    await model.reload()
                }
            } else {
                list
            }
        }
    }

    private var list: some View {
        List {
            if let notice = model.notice {
                MessageBanner(notice)
                    .listRowSeparator(.hidden)
                    .listRowBackground(Color.clear)
            }
            ForEach(model.items) { item in
                row(item)
                    .listRowSeparator(.hidden)
                    .listRowBackground(Color.clear)
            }
            if model.hasMore {
                moreButton
                    .listRowSeparator(.hidden)
                    .listRowBackground(Color.clear)
            }
        }
        .listStyle(.plain)
        .ksFormBackground()
        .refreshable {
            await model.reload()
        }
    }

    private var moreButton: some View {
        Button {
            Task { await model.loadMore() }
        } label: {
            BusyLabel(title: "Load more", isBusy: model.isLoadingMore)
        }
        .buttonStyle(SecondaryButtonStyle())
        .disabled(model.isLoadingMore)
    }
}
