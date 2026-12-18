import Foundation
import Testing

@testable import Lumen

func calendar(_ zone: String) -> Calendar {
  var calendar = Calendar(identifier: .gregorian)
  guard let timeZone = TimeZone(identifier: zone) else { preconditionFailure("\(zone) is a known zone") }
  calendar.timeZone = timeZone
  return calendar
}

func day(_ y: Int, _ m: Int, _ d: Int, in calendar: Calendar) -> Date {
  guard let date = calendar.date(from: DateComponents(year: y, month: m, day: d)) else {
    preconditionFailure("\(y)-\(m)-\(d) is a valid day")
  }
  return date
}

/// One event, as the server writes it.
func event(_ id: String, _ when: String, place: String? = nil) -> String {
  let place = place.map { #","place":"\#($0)""# } ?? ""
  return #"{"id":"\#(id)","title":"\#(id)","reminders":[],"when":\#(when)\#(place)}"#
}

@MainActor
struct EventListModelTests {
  let tokyo = calendar("Asia/Tokyo")

  /// 2026-12-17 22:30 in Tokyo.
  let now = Date(timeIntervalSince1970: 1_797_514_200)

  func model(_ transport: StubTransport, calendar: Calendar? = nil) -> EventListModel {
    EventListModel(client: Client.lumen(serverURL: testServer, transport: transport), calendar: calendar ?? tokyo)
  }

  @Test func asksForThirtyDaysFromTheStartOfToday() async throws {
    let transport = StubTransport(status: .ok, body: "[]")
    let model = model(transport)

    await model.load(now: now)

    let request = try #require(transport.requests.first)
    #expect(request.path == "/events?from=2026-12-16T15%3A00%3A00.000Z&to=2027-01-15T15%3A00%3A00.000Z")
    #expect(model.state == .loaded([]))
  }

  @Test func groupsEventsByTheDayTheyStart() async {
    let body = """
      [\(event("a", #"{"type":"timed","start":"2026-12-18T01:00:00.000Z","end":"2026-12-18T02:00:00.000Z"}"#, place: "駅前")),
       \(event("b", #"{"type":"timed","start":"2026-12-18T09:30:00.000Z"}"#)),
       \(event("c", #"{"type":"allDay","date":"2026-12-24","lastDate":"2026-12-25"}"#))]
      """
    let model = model(StubTransport(status: .ok, body: body))

    await model.load(now: now)

    let tenAM = day(2026, 12, 18, in: tokyo).addingTimeInterval(10 * 3600)
    let half630PM = day(2026, 12, 18, in: tokyo).addingTimeInterval(18.5 * 3600)
    #expect(
      model.state
        == .loaded([
          EventDay(
            day: day(2026, 12, 18, in: tokyo),
            rows: [
              EventRow(id: "a", title: "a", place: "駅前", when: .timed(start: tenAM, end: tenAM + 3600)),
              EventRow(id: "b", title: "b", place: nil, when: .timed(start: half630PM, end: nil)),
            ]),
          EventDay(
            day: day(2026, 12, 24, in: tokyo),
            rows: [
              EventRow(
                id: "c", title: "c", place: nil,
                when: .allDay(first: day(2026, 12, 24, in: tokyo), last: day(2026, 12, 25, in: tokyo)))
            ]),
        ]))
  }

  /// The server sorts an all-day event by midnight in Japan, which is the day before west of Japan.
  @Test func keepsDaysInOrderWestOfJapan() async {
    let losAngeles = calendar("America/Los_Angeles")
    let body = """
      [\(event("allDay24", #"{"type":"allDay","date":"2026-12-24"}"#)),
       \(event("timed23", #"{"type":"timed","start":"2026-12-23T18:00:00.000Z"}"#)),
       \(event("timed24", #"{"type":"timed","start":"2026-12-24T17:00:00.000Z"}"#))]
      """
    let model = model(StubTransport(status: .ok, body: body), calendar: losAngeles)

    await model.load(now: now)

    guard case .loaded(let days) = model.state else {
      Issue.record("expected a list, got \(model.state)")
      return
    }
    #expect(days.map(\.day) == [day(2026, 12, 23, in: losAngeles), day(2026, 12, 24, in: losAngeles)])
    #expect(days.map { $0.rows.map(\.id) } == [["timed23"], ["allDay24", "timed24"]])
  }

  /// The OpenAPI document allows instants without fractional seconds, though the server writes them today.
  @Test func readsAStartWithoutFractionalSeconds() async {
    let body = "[\(event("a", #"{"type":"timed","start":"2026-12-18T01:00:00Z"}"#))]"
    let model = model(StubTransport(status: .ok, body: body))

    await model.load(now: now)

    let tenAM = day(2026, 12, 18, in: tokyo).addingTimeInterval(10 * 3600)
    #expect(
      model.state
        == .loaded([
          EventDay(
            day: day(2026, 12, 18, in: tokyo),
            rows: [EventRow(id: "a", title: "a", place: nil, when: .timed(start: tenAM, end: nil))])
        ]))
  }

  @Test(arguments: ["", "  "])
  func treatsABlankPlaceAsNone(place: String) async {
    let body = "[\(event("a", #"{"type":"allDay","date":"2026-12-24"}"#, place: place))]"
    let model = model(StubTransport(status: .ok, body: body))

    await model.load(now: now)

    guard case .loaded(let days) = model.state else {
      Issue.record("expected a list, got \(model.state)")
      return
    }
    #expect(days.first?.rows.first?.place == nil)
  }

  @Test func saysTheServerIsUnreachableWhenNothingAnswers() async {
    let model = model(StubTransport(failure: URLError(.cannotConnectToHost)))

    await model.load(now: now)

    #expect(model.state == .failed(.unreachable))
  }

  @Test func saysTheAnswerIsUnreadableWhenTheServerFails() async {
    let model = model(StubTransport(status: .internalServerError, body: "{}"))

    await model.load(now: now)

    #expect(model.state == .failed(.unreadable))
  }

  @Test(arguments: ["Dec 24", "2026-12-24-01", "2026-1-5", "2026-02-30", "2026-+1-05", "２０２６-12-24"])
  func refusesAnAllDayDateThatIsNotADay(date: String) async {
    let body = "[\(event("a", #"{"type":"allDay","date":"\#(date)"}"#))]"
    let model = model(StubTransport(status: .ok, body: body))

    await model.load(now: now)

    #expect(model.state == .failed(.unreadable))
  }

  @Test func keepsTheListWhileItReloads() async {
    let shown = StubTransport(status: .ok, body: "[\(event("a", #"{"type":"allDay","date":"2026-12-24"}"#))]")
    let gate = Gate()
    let model = EventListModel(
      client: ReplayClient(first: shown, then: StubTransport(status: .ok, body: "[]", gate: gate)), calendar: tokyo)
    await model.load(now: now)
    let before = model.state

    let reload = Task { await model.load(now: now) }
    await gate.waitForArrival(count: 1)
    #expect(model.state == before)

    await gate.open()
    await reload.value
    #expect(model.state == .loaded([]))
  }

  @Test func showsLoadingWhenItRetriesAfterAFailure() async {
    let gate = Gate()
    let model = EventListModel(
      client: ReplayClient(
        first: StubTransport(failure: URLError(.cannotConnectToHost)),
        then: StubTransport(status: .ok, body: "[]", gate: gate)),
      calendar: tokyo)
    await model.load(now: now)

    let retry = Task { await model.load(now: now) }
    await gate.waitForArrival(count: 1)
    #expect(model.state == .loading)

    await gate.open()
    await retry.value
    #expect(model.state == .loaded([]))
  }

  @Test func dropsTheAnswerOfACancelledLoad() async {
    let gate = Gate()
    let model = model(StubTransport(status: .ok, body: "[]", gate: gate))

    let load = Task { await model.load(now: now) }
    await gate.waitForArrival(count: 1)
    load.cancel()
    await gate.open()
    await load.value

    #expect(model.state == .loading)
  }

  @Test func dropsTheFailureOfACancelledLoad() async {
    let gate = Gate()
    let model = model(StubTransport(status: .internalServerError, body: "{}", gate: gate))

    let load = Task { await model.load(now: now) }
    await gate.waitForArrival(count: 1)
    load.cancel()
    await gate.open()
    await load.value

    #expect(model.state == .loading)
  }
}

/// Sends the first call to one transport and every later call to another.
struct ReplayClient: APIProtocol {
  let first: Client
  let then: Client
  private let calls = Counter()

  init(first: StubTransport, then: StubTransport) {
    self.first = Client.lumen(serverURL: testServer, transport: first)
    self.then = Client.lumen(serverURL: testServer, transport: then)
  }

  private var next: Client {
    get async { await calls.next() == 0 ? first : then }
  }

  func getHealth(_ input: Operations.getHealth.Input) async throws -> Operations.getHealth.Output {
    try await next.getHealth(input)
  }
  func listEvents(_ input: Operations.listEvents.Input) async throws -> Operations.listEvents.Output {
    try await next.listEvents(input)
  }
  func createEvent(_ input: Operations.createEvent.Input) async throws -> Operations.createEvent.Output {
    try await next.createEvent(input)
  }
  func getEvent(_ input: Operations.getEvent.Input) async throws -> Operations.getEvent.Output {
    try await next.getEvent(input)
  }
  func replaceEvent(_ input: Operations.replaceEvent.Input) async throws -> Operations.replaceEvent.Output {
    try await next.replaceEvent(input)
  }
  func cancelEvent(_ input: Operations.cancelEvent.Input) async throws -> Operations.cancelEvent.Output {
    try await next.cancelEvent(input)
  }
  func listNotifications(_ input: Operations.listNotifications.Input) async throws
    -> Operations.listNotifications.Output
  {
    try await next.listNotifications(input)
  }
}

actor Counter {
  private var count = 0
  func next() -> Int {
    defer { count += 1 }
    return count
  }
}
