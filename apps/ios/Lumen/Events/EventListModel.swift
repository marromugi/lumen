import Foundation
import OSLog
import OpenAPIRuntime

@MainActor
@Observable
final class EventListModel {
  enum State: Equatable {
    case loading
    case loaded([EventDay])
    case failed(LoadFailure)
  }

  enum LoadFailure: Equatable {
    /// No answer came back from the server.
    case unreachable
    /// The server answered, but not with a list the app can show.
    case unreadable
  }

  /// How far ahead the list reaches, counted from the start of today.
  static let days = 30

  private(set) var state: State = .loading
  private let client: any APIProtocol
  private let calendar: Calendar
  private let logger = Logger(subsystem: "dev.marromugi.lumen", category: "events")

  /// `calendar` defaults to one that follows the phone's time zone as it changes.
  init(client: any APIProtocol, calendar: Calendar = .autoupdatingCurrent) {
    self.client = client
    self.calendar = calendar
  }

  /// A list already shown stays while it reloads; a failure gives way to loading.
  func load(now: Date) async {
    if case .failed = state { state = .loading }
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
      state = .failed(Self.failure(error))
    }
  }

  private static func failure(_ error: any Error) -> LoadFailure {
    if let error = error as? ClientError, error.underlyingError is URLError { return .unreachable }
    return .unreadable
  }
}
