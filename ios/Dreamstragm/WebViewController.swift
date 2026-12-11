import UIKit
import WebKit

/// Full-screen web view for the bundled app.
/// - Edge to edge: the page itself keeps clear of the notch and home bar with CSS safe-area insets.
/// - Backups the page downloads open the share sheet, so they can be saved to Files or sent.
/// - Links to other sites open in Safari; the petal rules page opens in place.
/// - Speak turns speech into text with Apple's speech recognition (SpeechBridge).
final class WebViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    private let schemeHandler = AppSchemeHandler()
    private let speech = SpeechBridge()
    private var webView: WKWebView!
    private var downloads: [ObjectIdentifier: URL] = [:]

    override func loadView() {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()   // dreams persist on this phone between launches
        config.setURLSchemeHandler(schemeHandler, forURLScheme: AppSchemeHandler.scheme)
        config.allowsInlineMediaPlayback = true
        // The page words a few things differently inside the app ("on this iPhone", not "in this browser").
        let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "1"
        config.applicationNameForUserAgent = "Mobile/15E148 Dreamstragm-iOS/\(version)"
        config.userContentController.add(speech, name: SpeechBridge.name)

        webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        speech.webView = webView
        webView.isOpaque = false
        webView.backgroundColor = UIColor(named: "LaunchBackground")
        webView.scrollView.backgroundColor = UIColor(named: "LaunchBackground")
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.allowsBackForwardNavigationGestures = false
        #if DEBUG
        webView.isInspectable = true   // Safari → Develop → Simulator, for debugging only
        #endif
        view = webView
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        webView.load(URLRequest(url: AppSchemeHandler.startURL))
    }

    // MARK: Navigation

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, preferences: WKWebpagePreferences,
                 decisionHandler: @escaping (WKNavigationActionPolicy, WKWebpagePreferences) -> Void) {
        if action.shouldPerformDownload { decisionHandler(.download, preferences); return }
        if let url = action.request.url, let scheme = url.scheme?.lowercased(), scheme != AppSchemeHandler.scheme, scheme != "about", scheme != "blob", scheme != "data" {
            UIApplication.shared.open(url)
            decisionHandler(.cancel, preferences); return
        }
        decisionHandler(.allow, preferences)
    }

    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        decisionHandler(response.canShowMIMEType ? .allow : .download)
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }

    /// target="_blank" links: open in this view (same app) or in Safari (other sites).
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url {
            if url.scheme == AppSchemeHandler.scheme { webView.load(action.request) } else { UIApplication.shared.open(url) }
        }
        return nil
    }

    /// If the page restarts its content process (memory pressure), reload instead of showing a blank screen.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        #if DEBUG
        if UserDefaults.standard.bool(forKey: "DSSelfCheck") { runSelfCheck() }
        #endif
    }

    #if DEBUG
    /// Debug builds only: `simctl launch --console <device> <bundle id> -DSSelfCheck YES` prints one JSON line.
    /// Checks storage across launches, bundled files, and that /api reaches the server (with a wrong access code:
    /// the server refuses it before any AI call, so nothing is billed).
    private func runSelfCheck() {
        let script = """
        const st = async (u, o) => { try { return (await fetch(u, o)).status } catch (e) { return String(e) } };
        const before = localStorage.getItem('ds-selfcheck');
        localStorage.setItem('ds-selfcheck', String(Date.now()));
        return JSON.stringify({
          origin: location.origin, keptFromLastLaunch: before !== null,
          page: document.title, i18n: typeof I18n, guideAI: typeof GuideAI, live: BAI.live,
          icon: await st('/icons/icon-192.png'), petals: await st('/petals.html'),
          shared: await st('/shared/1114/tidy.js'), missing: await st('/nope.js'), climb: await st('/%2E%2E/Info.plist'),
          wrongCode: await st('/api/access', { method: 'POST', headers: { 'X-Access-Code': 'definitely-wrong-code' } }),
          // Only with -DSCheckCode, against a local server that has that code and no OpenAI key.
          rightCode: code && await st('/api/access', { method: 'POST', headers: { 'X-Access-Code': code } }),
          emptyBody: code && await st('/api/jung', { method: 'POST', headers: { 'X-Access-Code': code } }),
          fullBody: code && await st('/api/jung', { method: 'POST', headers: { 'X-Access-Code': code, 'Content-Type': 'application/json' },
            body: JSON.stringify({ dream: 'I was swimming through a library.', messages: [{ role: 'user', content: 'What could the water be?' }] }) })
        });
        """
        let code = UserDefaults.standard.string(forKey: "DSCheckCode") ?? ""
        webView.callAsyncJavaScript(script, arguments: ["code": code], in: nil, in: .page) { result in
            switch result {
            case .success(let value): print("DSSelfCheck \(value ?? "nil")")
            case .failure(let error): print("DSSelfCheck failed: \(error)")
            }
        }
    }
    #endif

    // MARK: Downloads (backups)

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String,
                  completionHandler: @escaping (URL?) -> Void) {
        let name = suggestedFilename.isEmpty ? "dreamstragm-backup.json" : suggestedFilename
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
        try? FileManager.default.removeItem(at: url)
        downloads[ObjectIdentifier(download)] = url
        completionHandler(url)
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let url = downloads.removeValue(forKey: ObjectIdentifier(download)) else { return }
        let share = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        share.popoverPresentationController?.sourceView = view
        share.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.maxY - 80, width: 1, height: 1)
        present(share, animated: true)
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        downloads[ObjectIdentifier(download)] = nil
    }

    // MARK: Page dialogs

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping () -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping (Bool) -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        present(alert, animated: true)
    }
}
