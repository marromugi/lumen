import Foundation
import OpenAPIRuntime
import OpenAPIURLSession

extension Client {
  /// The server writes every instant with `toISOString`, which always carries milliseconds.
  static func lumen(serverURL: URL, transport: any ClientTransport = URLSessionTransport()) -> Client {
    Client(
      serverURL: serverURL,
      configuration: .init(dateTranscoder: .iso8601WithFractionalSeconds),
      transport: transport
    )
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
