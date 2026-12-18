import Foundation
import OpenAPIRuntime
import OpenAPIURLSession

extension Client {
  static func lumen(serverURL: URL, transport: any ClientTransport = URLSessionTransport()) -> Client {
    Client(serverURL: serverURL, configuration: .init(dateTranscoder: ServerDates()), transport: transport)
  }
}

/// Reads instants with or without fractional seconds, and with any offset; writes them with milliseconds, as the
/// server does. The OpenAPI document says only `date-time`, so every one of those forms is a valid answer.
struct ServerDates: DateTranscoder {
  private static let style = Date.ISO8601FormatStyle(includingFractionalSeconds: true)

  func encode(_ date: Date) throws -> String {
    Self.style.format(date)
  }

  func decode(_ text: String) throws -> Date {
    try Self.style.parse(text)
  }
}

enum ServerURL {
  static func fromBundle(_ bundle: Bundle = .main) -> URL {
    guard let text = bundle.object(forInfoDictionaryKey: "LumenServerURL") as? String,
      let url = URL(string: text)
    else {
      preconditionFailure("Info.plist has no valid LumenServerURL; project.yml sets it from LUMEN_SERVER_URL")
    }
    return url
  }
}
