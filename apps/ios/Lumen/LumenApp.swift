import SwiftUI

@main
struct LumenApp: App {
  @State private var events = EventListModel(client: Client.lumen(serverURL: ServerURL.fromBundle()))

  var body: some Scene {
    WindowGroup {
      EventList(model: events)
    }
  }
}
