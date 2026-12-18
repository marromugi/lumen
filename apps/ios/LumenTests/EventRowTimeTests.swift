import Foundation
import Testing

@testable import Lumen

struct EventRowTimeTests {
  let tokyo = calendar("Asia/Tokyo")
  let japanese = Locale(identifier: "ja_JP")

  func row(_ when: EventRow.When) -> EventRow {
    EventRow(id: "a", title: "a", place: nil, when: when)
  }

  var tenAM: Date { day(2026, 12, 18, in: tokyo).addingTimeInterval(10 * 3600) }

  @Test func showsTheStartAlone() {
    #expect(row(.timed(start: tenAM, end: nil)).time(locale: japanese, calendar: tokyo) == "10:00")
  }

  @Test func showsTheStartAndTheEnd() {
    #expect(row(.timed(start: tenAM, end: tenAM + 3600)).time(locale: japanese, calendar: tokyo) == "10:00～11:00")
  }

  @Test func showsTheStartAloneWhenTheEndComesFirst() {
    #expect(row(.timed(start: tenAM, end: tenAM - 3600)).time(locale: japanese, calendar: tokyo) == "10:00")
  }

  @Test func showsTheDatesOfAnEventAcrossDays() {
    let text = row(.timed(start: tenAM, end: tenAM + 2 * 86400)).time(locale: japanese, calendar: tokyo)
    #expect(text.contains("12/18") && text.contains("12/20"))
  }

  @Test func showsAllDay() {
    #expect(
      row(.allDay(first: day(2026, 12, 24, in: tokyo), last: nil)).time(locale: japanese, calendar: tokyo) == "終日")
  }

  @Test func showsTheLastDayOfAnAllDayEventAcrossDays() {
    let text = row(.allDay(first: day(2026, 12, 24, in: tokyo), last: day(2026, 12, 25, in: tokyo)))
      .time(locale: japanese, calendar: tokyo)
    #expect(text == "終日（12月25日 まで）")
  }
}
