import Foundation
import HTTPTypes
import OpenAPIRuntime
import Synchronization

/// Answers every request with one status and body, and keeps the requests.
final class StubTransport: ClientTransport {
  private struct Answer {
    var status: HTTPResponse.Status
    var body: String
    var requests: [HTTPRequest] = []
  }

  private let answer: Mutex<Answer>

  init(status: HTTPResponse.Status, body: String) {
    answer = Mutex(Answer(status: status, body: body))
  }

  var requests: [HTTPRequest] { answer.withLock { $0.requests } }

  func send(_ request: HTTPRequest, body: HTTPBody?, baseURL: URL, operationID: String) async throws -> (
    HTTPResponse, HTTPBody?
  ) {
    let (status, text) = answer.withLock {
      $0.requests.append(request)
      return ($0.status, $0.body)
    }
    return (HTTPResponse(status: status, headerFields: [.contentType: "application/json"]), HTTPBody(text))
  }
}
