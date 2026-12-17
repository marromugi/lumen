import Foundation

/// The events that start on one day.
struct EventDay: Identifiable, Equatable {
  let day: Date
  let rows: [EventRow]
  var id: Date { day }

  /// Days come out in order and each day once, whatever the calendar's time zone.
  /// Within a day, rows keep the server's order.
  static func group(_ events: [Components.Schemas.Event], calendar: Calendar) throws(InvalidEvent) -> [EventDay] {
    var rowsByDay: [Date: [EventRow]] = [:]
    for event in events {
      let row = try EventRow(event, calendar: calendar)
      rowsByDay[row.day(calendar: calendar), default: []].append(row)
    }
    return rowsByDay.keys.sorted().map { EventDay(day: $0, rows: rowsByDay[$0, default: []]) }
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
  /// Never empty.
  let place: String?
  let when: When
}

extension EventRow {
  init(_ event: Components.Schemas.Event, calendar: Calendar) throws(InvalidEvent) {
    id = event.value2.id
    title = event.value1.title
    place = event.value1.place.flatMap { $0.trimmingCharacters(in: .whitespaces).isEmpty ? nil : $0 }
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

  /// What the row shows for its time, in `calendar`'s time zone.
  func time(locale: Locale, calendar: Calendar) -> String {
    switch when {
    case .timed(let start, let end):
      let clock = Date.FormatStyle(
        date: .omitted, time: .shortened, locale: locale, calendar: calendar, timeZone: calendar.timeZone)
      guard let end, end > start else { return start.formatted(clock) }
      // The system's same-day range reads 10時00分～11時00分 in Japanese, so a same-day range is joined here.
      guard calendar.isDate(start, inSameDayAs: end) else {
        let style = Date.IntervalFormatStyle(
          date: .numeric, time: .shortened, locale: locale, calendar: calendar, timeZone: calendar.timeZone)
        return (start..<end).formatted(style)
      }
      return "\(start.formatted(clock))～\(end.formatted(clock))"
    case .allDay(_, nil):
      return "終日"
    case .allDay(_, let last?):
      let day = last.formatted(
        Date.FormatStyle(locale: locale, calendar: calendar, timeZone: calendar.timeZone).month().day())
      return "終日（\(day) まで）"
    }
  }

  /// Reads `yyyy-MM-dd` and nothing looser: no other lengths, no rolling 02-30 over into March.
  private static func day(_ text: String, calendar: Calendar) throws(InvalidEvent) -> Date {
    let parts = text.split(separator: "-", omittingEmptySubsequences: false)
    guard parts.count == 3, parts.map(\.count) == [4, 2, 2],
      parts.allSatisfy({ $0.allSatisfy { $0.isNumber } }),
      let year = Int(parts[0]), let month = Int(parts[1]), let day = Int(parts[2])
    else { throw InvalidEvent(field: "date", value: text) }
    let wanted = DateComponents(year: year, month: month, day: day)
    guard let date = calendar.date(from: wanted),
      calendar.dateComponents([.year, .month, .day], from: date) == wanted
    else { throw InvalidEvent(field: "date", value: text) }
    return date
  }
}

struct InvalidEvent: Error, Equatable {
  let field: String
  let value: String
}
