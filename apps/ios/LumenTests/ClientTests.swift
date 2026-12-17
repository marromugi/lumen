import Foundation
import OpenAPIRuntime
import Testing

@testable import Lumen

struct ClientTests {
  @Test func readsHealth() async throws {
    let transport = StubTransport(status: .ok, body: #"{"status":"ok"}"#)

    let health = try await Client.lumen(serverURL: testServer, transport: transport).getHealth().ok.body.json

    #expect(health.status == .ok)
    #expect(transport.requests.map(\.path) == ["/health"])
  }

  @Test(arguments: [
    "2026-12-18T01:00:00.000Z",
    "2026-12-18T01:00:00Z",
    "2026-12-18T10:00:00+09:00",
    "2026-12-18T10:00:00.000+09:00",
  ])
  func readsInstantsWithOrWithoutFractions(text: String) throws {
    #expect(try ServerDates().decode(text) == Date(timeIntervalSince1970: 1_797_555_600))
  }

  @Test func writesInstantsWithMilliseconds() throws {
    #expect(try ServerDates().encode(Date(timeIntervalSince1970: 1_797_555_600.25)) == "2026-12-18T01:00:00.250Z")
  }

  @Test func refusesTextThatIsNoInstant() {
    #expect(throws: (any Error).self) { try ServerDates().decode("2026-12-18") }
  }
}

let testServer: URL = {
  guard let url = URL(string: "http://lumen.test") else { preconditionFailure("the test server URL is valid") }
  return url
}()
