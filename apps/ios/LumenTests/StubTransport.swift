import Foundation
import HTTPTypes
import OpenAPIRuntime
import Synchronization

/// Answers every request the same way, and keeps the requests.
/// With a gate, each answer waits until the gate opens.
final class StubTransport: ClientTransport {
  enum Answer {
    case response(HTTPResponse.Status, String)
    case failure(any Error & Sendable)
  }

  private let answer: Answer
  private let gate: Gate?
  private let sent = Mutex<[HTTPRequest]>([])

  init(status: HTTPResponse.Status, body: String, gate: Gate? = nil) {
    answer = .response(status, body)
    self.gate = gate
  }

  init(failure: any Error & Sendable) {
    answer = .failure(failure)
    gate = nil
  }

  var requests: [HTTPRequest] { sent.withLock { $0 } }

  func send(_ request: HTTPRequest, body: HTTPBody?, baseURL: URL, operationID: String) async throws -> (
    HTTPResponse, HTTPBody?
  ) {
    sent.withLock { $0.append(request) }
    await gate?.pass()
    switch answer {
    case .response(let status, let text):
      return (HTTPResponse(status: status, headerFields: [.contentType: "application/json"]), HTTPBody(text))
    case .failure(let error):
      throw error
    }
  }
}

/// Holds requests back until `open`, and lets a test wait until one has arrived.
actor Gate {
  private var isOpen = false
  private var held: [CheckedContinuation<Void, Never>] = []
  private var arrivals: [CheckedContinuation<Void, Never>] = []
  private var arrived = 0

  func pass() async {
    arrived += 1
    arrivals.forEach { $0.resume() }
    arrivals = []
    guard !isOpen else { return }
    await withCheckedContinuation { held.append($0) }
  }

  func waitForArrival(count: Int) async {
    while arrived < count {
      await withCheckedContinuation { arrivals.append($0) }
    }
  }

  func open() {
    isOpen = true
    held.forEach { $0.resume() }
    held = []
  }
}
