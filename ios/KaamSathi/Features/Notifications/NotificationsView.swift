import SwiftUI

struct NotificationsView: View {
    @State private var model: PagedListModel<AppNotification>
    @State private var isMarking = false
    @State private var failureMessage: String?

    private let service: any ActivityServicing

    init(service: any ActivityServicing) {
        self.service = service
        _model = State(initialValue: PagedListModel<AppNotification>(source: { page in
            try await service.notifications(page: page)
        }))
    }

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                if let failureMessage {
                    MessageBanner(failureMessage)
                        .padding(16)
                }
                PagedListView(
                    model: model,
                    emptySymbol: "bell",
                    emptyTitle: "No notifications yet",
                    emptyMessage: "News about your bookings and shifts appears here."
                ) { item in
                    NotificationRow(item: item)
                }
            }
            .background(KSColor.background)
            .navigationTitle("Notifications")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Mark all read") {
                        Task { await markAllRead() }
                    }
                    .disabled(isMarking || !mayHaveUnread)
                }
            }
        }
    }

    /// Unread items can also be on pages that are not loaded yet.
    private var mayHaveUnread: Bool {
        model.hasMore || model.items.contains { $0.isUnread }
    }

    private func markAllRead() async {
        isMarking = true
        failureMessage = nil
        defer { isMarking = false }
        do {
            try await service.markAllNotificationsRead()
            await model.refresh()
        } catch {
            failureMessage = APIError(error).message
        }
    }
}

private struct NotificationRow: View {
    let item: AppNotification

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(alignment: .firstTextBaseline) {
                Text(item.title)
                    .font(item.isUnread ? .headline : .body)
                    .foregroundStyle(KSColor.ink)
                Spacer()
                if item.isUnread {
                    Text("New")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(KSColor.primary)
                }
            }
            if !item.body.isEmpty {
                Text(item.body)
                    .foregroundStyle(KSColor.ink)
            }
            Text(KathmanduTime.dateTime(item.createdAt))
                .font(.subheadline.monospacedDigit())
                .foregroundStyle(KSColor.inkMuted)
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(KSColor.surface)
        .clipShape(RoundedRectangle(cornerRadius: KSMetric.ticketRadius))
        .accessibilityElement(children: .combine)
    }
}
