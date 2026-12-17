import SwiftUI

struct EventList: View {
  let model: EventListModel

  var body: some View {
    NavigationStack {
      content
        .navigationTitle("予定")
    }
    .task { await model.load(now: .now) }
  }

  @ViewBuilder
  private var content: some View {
    switch model.state {
    case .loading:
      ProgressView()
    case .failed:
      ContentUnavailableView {
        Label("予定を読み込めませんでした", systemImage: "exclamationmark.triangle")
      } description: {
        Text("サーバにつながっているか確かめてください。")
      } actions: {
        Button("もう一度読み込む") { Task { await model.load(now: .now) } }
      }
    case .loaded(let days) where days.isEmpty:
      ContentUnavailableView(
        "予定はありません",
        systemImage: "calendar",
        description: Text("今日から \(EventListModel.days) 日の間に予定はありません。")
      )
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

private struct EventRowView: View {
  let row: EventRow

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text(row.title)
      HStack(spacing: 8) {
        Text(time)
        if let place = row.place {
          Text("\(Image(systemName: "mappin")) \(place)")
        }
      }
      .font(.subheadline)
      .foregroundStyle(.secondary)
    }
    .alignmentGuide(.listRowSeparatorLeading) { $0[.leading] }
  }

  private var time: String {
    switch row.when {
    case .timed(let start, nil):
      start.formatted(date: .omitted, time: .shortened)
    case .timed(let start, let end?):
      (start..<max(start, end)).formatted(.interval.hour().minute())
    case .allDay(_, nil):
      "終日"
    case .allDay(_, let last?):
      "終日（\(last.formatted(.dateTime.month().day())) まで）"
    }
  }
}
