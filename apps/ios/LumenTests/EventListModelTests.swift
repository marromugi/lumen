import Foundation
import HTTPTypes
import OpenAPIRuntime
import Testing

@testable import Lumen

@MainActor
struct EventListModelTests {
  let tokyo: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    guard let zone = TimeZone(identifier: "Asia/Tokyo") else { preconditionFailure("Asia/Tokyo is a known zone") }
    calendar.timeZone = zone
    return calendar
  }()

  /// 2026-12-17 22:30 in Tokyo.
  let now = Date(timeIntervalSince1970: 1_797_514_200)

  func day(_ y: Int, _ m: Int, _ d: Int) -> Date {
    guard let date = tokyo.date(from: DateComponents(year: y, month: m, day: d)) else {
      preconditionFailure("\(y)-\(m)-\(d) is a valid day")
    }
    return date
  }

  @Test func asksForThirtyDaysFromTheStartOfToday() async throws {
    let transport = StubTransport(status: .ok, body: "[]")
    let model = EventListModel(client: Client.lumen(serverURL: server, transport: transport), calendar: tokyo)

    await model.load(now: now)

    let request = try #require(transport.requests.first)
    #expect(request.path == "/events?from=2026-12-16T15%3A00%3A00.000Z&to=2027-01-15T15%3A00%3A00.000Z")
    #expect(model.state == .loaded([]))
  }

  @Test func groupsEventsByTheDayTheyStart() async {
    let body = """
      [
        {"id":"a","title":"歯医者","place":"駅前","reminders":[],
         "when":{"type":"timed","start":"2026-12-18T01:00:00.000Z","end":"2026-12-18T02:00:00.000Z"}},
        {"id":"b","title":"買い物","reminders":[],
         "when":{"type":"timed","start":"2026-12-18T09:30:00.000Z"}},
        {"id":"c","title":"旅行","reminders":[{"type":"dayBefore","days":1,"time":"21:00"}],
         "when":{"type":"allDay","date":"2026-12-24","lastDate":"2026-12-25"}}
      ]
      """
    let model = EventListModel(
      client: Client.lumen(serverURL: server, transport: StubTransport(status: .ok, body: body)),
      calendar: tokyo
    )

    await model.load(now: now)

    let tenAM = day(2026, 12, 18).addingTimeInterval(10 * 3600)
    let half630PM = day(2026, 12, 18).addingTimeInterval(18.5 * 3600)
    #expect(
      model.state
        == .loaded([
          EventDay(
            day: day(2026, 12, 18),
            rows: [
              EventRow(id: "a", title: "歯医者", place: "駅前", when: .timed(start: tenAM, end: tenAM + 3600)),
              EventRow(id: "b", title: "買い物", place: nil, when: .timed(start: half630PM, end: nil)),
            ]),
          // b starts at 18:30 Tokyo on the 18th, so it joins the 18th rather than opening the 19th.
          EventDay(
            day: day(2026, 12, 24),
            rows: [
              EventRow(
                id: "c", title: "旅行", place: nil, when: .allDay(first: day(2026, 12, 24), last: day(2026, 12, 25)))
            ]),
        ]))
  }

  @Test func failsWhenTheServerAnswersWithAnError() async {
    let model = EventListModel(
      client: Client.lumen(serverURL: server, transport: StubTransport(status: .internalServerError, body: "{}")),
      calendar: tokyo
    )

    await model.load(now: now)

    #expect(model.state == .failed)
  }

  @Test func failsOnAnAllDayDateItCannotRead() async {
    let body = """
      [{"id":"a","title":"x","reminders":[],"when":{"type":"allDay","date":"Dec 24"}}]
      """
    let model = EventListModel(
      client: Client.lumen(serverURL: server, transport: StubTransport(status: .ok, body: body)),
      calendar: tokyo
    )

    await model.load(now: now)

    #expect(model.state == .failed)
  }
}

private let server: URL = {
  guard let url = URL(string: "http://lumen.test") else { preconditionFailure("the test server URL is valid") }
  return url
}()
