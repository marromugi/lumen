import Foundation
import OSLog

@MainActor
@Observable
final class EventListModel {
  enum State: Equatable {
    case loading
    case loaded([EventDay])
    case failed
  }

  /// How far ahead the list reaches, counted from the start of today.
  static let days = 30

  private(set) var state: State = .loading
  private let client: any APIProtocol
  private let calendar: Calendar
  private let logger = Logger(subsystem: "dev.marromugi.lumen", category: "events")

  init(client: any APIProtocol, calendar: Calendar = .current) {
    self.client = client
    self.calendar = calendar
  }

  /// Keeps what is shown while it loads, so a refresh does not blank the list.
  func load(now: Date) async {
    let from = calendar.startOfDay(for: now)
    guard let to = calendar.date(byAdding: .day, value: Self.days, to: from) else {
      preconditionFailure("adding \(Self.days) days to \(from) has no answer")
    }
    do {
      let events = try await client.listEvents(query: .init(from: from, to: to)).ok.body.json
      guard !Task.isCancelled else { return }
      state = .loaded(try EventDay.group(events, calendar: calendar))
    } catch {
      guard !Task.isCancelled else { return }
      logger.error("loading events failed: \(String(describing: error), privacy: .public)")
      state = .failed
    }
  }
}
