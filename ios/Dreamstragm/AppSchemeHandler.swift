import Foundation
import WebKit

/// Serves the bundled web app at dreamstragm://app/ and forwards /api/ requests to the Dreamstragm server.
///
/// - Files come from the app bundle's `web` folder (copied from explore/b and explore/shared at build time),
///   so the app opens offline and needs no server for anything but AI.
/// - `/api/…` goes to the server in Info.plist (`DSServerURL`) with the same method, body, Content-Type and
///   access code, and the server's own origin as Origin (see `forward`).
final class AppSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "dreamstragm"
    static let startURL = URL(string: "\(scheme)://app/")!

    private let root: URL
    private let server: URL
    private let origin: String
    private let session: URLSession
    /// Requests still wanted by the page; a stopped one must not be answered.
    private var running: [ObjectIdentifier: URLSessionDataTask?] = [:]

    override init() {
        root = (Bundle.main.resourceURL ?? URL(fileURLWithPath: "/")).appendingPathComponent("web", isDirectory: true).standardizedFileURL
        var configured = Bundle.main.object(forInfoDictionaryKey: "DSServerURL") as? String
        #if DEBUG
        // Debug builds can point at a local server: launch with -DSServerURL http://127.0.0.1:5182
        if let local = UserDefaults.standard.string(forKey: "DSServerURL") { configured = local }
        #endif
        server = URL(string: configured ?? "") ?? URL(string: "https://dreamstragm.onrender.com")!
        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest = 160   // a picture can take up to the server's 150 s
        config.requestCachePolicy = .reloadIgnoringLocalCacheData
        session = URLSession(configuration: config)
        origin = "\(server.scheme ?? "https")://\(server.host ?? "")" + (server.port.map { ":\($0)" } ?? "")
        super.init()
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else {
            task.didFailWithError(URLError(.badURL)); return
        }
        let id = ObjectIdentifier(task)
        running[id] = .some(nil)
        if url.path.hasPrefix("/api/") { forward(task, id: id, url: url) } else { serveFile(task, id: id, url: url) }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
        let id = ObjectIdentifier(task)
        if let request = running[id] { request?.cancel() }
        running[id] = nil
    }

    // MARK: Bundled files

    private func serveFile(_ task: WKURLSchemeTask, id: ObjectIdentifier, url: URL) {
        var path = url.path
        if path.isEmpty || path.hasSuffix("/") { path += "index.html" }
        let file = root.appendingPathComponent(String(path.drop(while: { $0 == "/" }))).standardizedFileURL
        // Only files inside the web folder, never a path that climbs out of it.
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file) else {
            respond(task, id: id, url: url, status: 404, type: "text/plain; charset=utf-8", data: Data("Not found".utf8)); return
        }
        respond(task, id: id, url: url, status: 200, type: Self.mimeType(for: file.pathExtension), data: data)
    }

    static func mimeType(for ext: String) -> String {
        switch ext.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "js": return "text/javascript; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "webmanifest": return "application/manifest+json"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "ttf": return "font/ttf"
        default: return "application/octet-stream"
        }
    }

    // MARK: AI requests

    private func forward(_ task: WKURLSchemeTask, id: ObjectIdentifier, url: URL) {
        var parts = URLComponents(url: server, resolvingAgainstBaseURL: false)!
        parts.path = url.path
        parts.query = URLComponents(url: url, resolvingAgainstBaseURL: false)?.query
        guard let target = parts.url else { task.didFailWithError(URLError(.badURL)); running[id] = nil; return }

        var request = URLRequest(url: target)
        request.httpMethod = task.request.httpMethod ?? "GET"
        request.httpBody = task.request.httpBody ?? Self.read(task.request.httpBodyStream)
        for name in ["Content-Type", "Accept", "X-Access-Code"] {
            if let value = task.request.value(forHTTPHeaderField: name) { request.setValue(value, forHTTPHeaderField: name) }
        }
        // The guide endpoints only accept same-origin requests. The page's own origin is dreamstragm://app,
        // so the app, which makes this request itself, names the server's origin. The access code still decides.
        request.setValue(origin, forHTTPHeaderField: "Origin")

        let dataTask = session.dataTask(with: request) { [weak self] data, response, error in
            DispatchQueue.main.async {
                guard let self, self.running[id] != nil else { return }
                if let error {
                    self.running[id] = nil
                    task.didFailWithError(error)
                    return
                }
                let http = response as? HTTPURLResponse
                self.respond(task, id: id, url: url, status: http?.statusCode ?? 502,
                             type: http?.value(forHTTPHeaderField: "Content-Type") ?? "application/octet-stream", data: data ?? Data())
            }
        }
        running[id] = dataTask
        dataTask.resume()
    }

    private static func read(_ stream: InputStream?) -> Data? {
        guard let stream else { return nil }
        stream.open(); defer { stream.close() }
        var data = Data(), buffer = [UInt8](repeating: 0, count: 16_384)
        while stream.hasBytesAvailable {
            let count = stream.read(&buffer, maxLength: buffer.count)
            if count <= 0 { break }
            data.append(buffer, count: count)
        }
        return data
    }

    private func respond(_ task: WKURLSchemeTask, id: ObjectIdentifier, url: URL, status: Int, type: String, data: Data) {
        guard running[id] != nil else { return }
        running[id] = nil
        let headers = ["Content-Type": type, "Content-Length": String(data.count), "Cache-Control": "no-store"]
        let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers)!
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }
}
