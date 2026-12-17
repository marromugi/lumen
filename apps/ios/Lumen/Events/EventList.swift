import SwiftUI

struct EventList: View {
  let model: EventListModel
  @Environment(\.scenePhase) private var scenePhase

  var body: some View {
    NavigationStack {
      content
        .navigationTitle("予定")
    }
    // Loads on launch, and again each time the app comes back, so the first day stays today.
    .task(id: scenePhase) {
      guard scenePhase == .active else { return }
      await model.load(now: .now)
    }
  }

  @ViewBuilder
  private var content: some View {
    switch model.state {
    case .loading:
      ProgressView()
    case .failed(let failure):
      ContentUnavailableView {
        Label(failure.title, systemImage: "exclamationmark.triangle")
      } description: {
        Text(failure.advice)
      } actions: {
        Button("もう一度読み込む") { Task { await model.load(now: .now) } }
      }
    case .loaded(let days) where days.isEmpty:
      // A ScrollView, so the empty screen can still be pulled to refresh.
      ScrollView {
        ContentUnavailableView(
          "予定はありません",
          systemImage: "calendar",
          description: Text("今日から \(EventListModel.days) 日の間に予定はありません。")
        )
        .containerRelativeFrame(.vertical)
      }
      .refreshable { await model.load(now: .now) }
    case .loaded(let days):
      List(days) { day in
        Section(day.day.formatted(.dateTime.month().day().weekday())) {
          ForEach(day.rows) { EventRowView(row: $0) }
        }
      }
      .refreshable { await model.load(now: .now) }
    }
  }
}

extension EventListModel.LoadFailure {
  fileprivate var title: String {
    switch self {
    case .unreachable: "サーバにつながりません"
    case .unreadable: "予定を読み込めませんでした"
    }
  }

  fileprivate var advice: String {
    switch self {
    case .unreachable: "サーバが動いているか、接続先が正しいか確かめてください。"
    case .unreadable: "サーバでエラーが起きたか、アプリとサーバの版が合っていません。"
    }
  }
}

private struct EventRowView: View {
  let row: EventRow

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text(row.title)
      HStack(spacing: 8) {
        Text(row.time(locale: .autoupdatingCurrent, calendar: .autoupdatingCurrent))
        if let place = row.place {
          Text("\(Image(systemName: "mappin")) \(place)")
        }
      }
      .font(.subheadline)
      .foregroundStyle(.secondary)
    }
    .alignmentGuide(.listRowSeparatorLeading) { $0[.leading] }
  }
}
