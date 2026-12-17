import Foundation

/// The events that start on one day, in the order the server sent them.
struct EventDay: Identifiable, Equatable {
  let day: Date
  let rows: [EventRow]
  var id: Date { day }

  /// Keeps the server's order, which is by start.
  static func group(_ events: [Components.Schemas.Event], calendar: Calendar) throws(InvalidEvent) -> [EventDay] {
    var days: [EventDay] = []
    for event in events {
      let row = try EventRow(event, calendar: calendar)
      let day = row.day(calendar: calendar)
      if let last = days.last, last.day == day {
        days[days.count - 1] = EventDay(day: day, rows: last.rows + [row])
      } else {
        days.append(EventDay(day: day, rows: [row]))
      }
    }
    return days
  }
}

struct EventRow: Identifiable, Equatable {
  enum When: Equatable {
    case timed(start: Date, end: Date?)
    /// Each day is the start of that day in the calendar the row was made with.
    case allDay(first: Date, last: Date?)
  }

  let id: String
  let title: String
  let place: String?
  let when: When
}

extension EventRow {
  init(_ event: Components.Schemas.Event, calendar: Calendar) throws(InvalidEvent) {
    id = event.value2.id
    title = event.value1.title
    place = event.value1.place
    switch event.value1.when {
    case .timed(let timed):
      when = .timed(start: timed.start, end: timed.end)
    case .allDay(let allDay):
      when = .allDay(
        first: try Self.day(allDay.date, calendar: calendar),
        last: try allDay.lastDate.map { text throws(InvalidEvent) in try Self.day(text, calendar: calendar) }
      )
    }
  }

  func day(calendar: Calendar) -> Date {
    switch when {
    case .timed(let start, _): calendar.startOfDay(for: start)
    case .allDay(let first, _): first
    }
  }

  private static func day(_ text: String, calendar: Calendar) throws(InvalidEvent) -> Date {
    let parts = text.split(separator: "-").compactMap { Int($0) }
    guard parts.count == 3,
      let date = calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2]))
    else { throw InvalidEvent(field: "date", value: text) }
    return date
  }
}

struct InvalidEvent: Error, Equatable {
  let field: String
  let value: String
}
