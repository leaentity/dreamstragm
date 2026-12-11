import SwiftUI

/// Dreamstragm for iPhone: the formal web app (Direction B), bundled and shown full screen.
/// Dreams stay on the phone (WebKit's storage for this app); only AI requests go to the server.
@main
struct DreamstragmApp: App {
    var body: some Scene {
        WindowGroup {
            WebContainer()
                // Edge to edge (the page pads for the notch itself), but not under the keyboard:
                // the page shrinks above it, as in Safari, so the field being typed in stays visible.
                .ignoresSafeArea(.container)
                .background(Color("LaunchBackground").ignoresSafeArea())
        }
    }
}

struct WebContainer: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> WebViewController { WebViewController() }
    func updateUIViewController(_ controller: WebViewController, context: Context) {}
}
