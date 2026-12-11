import AVFoundation
import Speech
import WebKit

/// Speech becomes text for the page's Speak screen (explore/b/voice.js).
/// The page sends {cmd: "start", lang} and {cmd: "stop"}; text, the microphone level and errors go back
/// through `BVoice._native(...)`. Recognition runs on the iPhone when it can. Audio is never written or kept.
final class SpeechBridge: NSObject, WKScriptMessageHandler {
    static let name = "dsSpeech"
    weak var webView: WKWebView?

    private let engine = AVAudioEngine()
    // The microphone starts and stops off the main thread: Core Audio can block for a while.
    private let audioQueue = DispatchQueue(label: "dreamstragm.speech.audio")
    private var recognizer: SFSpeechRecognizer?
    private var task: SFSpeechRecognitionTask?
    private var running = false
    private var session = 0              // bumps on every start and stop, so late callbacks are ignored
    private var emptyRestarts = 0
    private var savedAudio: (AVAudioSession.Category, AVAudioSession.Mode, AVAudioSession.CategoryOptions)?

    // The microphone tap runs on an audio thread; the request it feeds is swapped on the main thread.
    private let lock = NSLock()
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var lastLevel = CFAbsoluteTimeGetCurrent()

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let cmd = body["cmd"] as? String else { return }
        switch cmd {
        case "start": start(lang: body["lang"] as? String ?? "en-US")
        case "stop": stop()
        default: break
        }
    }

    // MARK: Start and stop

    private func start(lang: String) {
        stop()
        let my = session
        SFSpeechRecognizer.requestAuthorization { status in
            DispatchQueue.main.async {
                guard my == self.session else { return }
                switch status {
                case .authorized:
                    AVAudioApplication.requestRecordPermission { granted in
                        DispatchQueue.main.async {
                            guard my == self.session else { return }
                            granted ? self.begin(lang: lang) : self.fail("denied")
                        }
                    }
                case .restricted: self.fail("restricted")
                default: self.fail("denied")
                }
            }
        }
    }

    private func begin(lang: String) {
        guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: lang)) else { return fail("lang") }
        guard recognizer.isAvailable else { return fail("unavailable") }
        self.recognizer = recognizer
        let my = session
        audioQueue.async {
            let problem = self.startAudio()
            DispatchQueue.main.async {
                guard my == self.session else { self.audioQueue.async { self.stopAudio() }; return }
                if let problem { return self.fail(problem) }
                self.running = true
                self.emptyRestarts = 0
                self.send(["type": "mode", "onDevice": recognizer.supportsOnDeviceRecognition])
                self.newTask()
            }
        }
    }

    private func stop() {
        session += 1
        running = false
        lock.lock(); request?.endAudio(); request = nil; lock.unlock()
        task?.cancel()
        task = nil
        audioQueue.async { self.stopAudio() }
    }

    private func fail(_ code: String) {
        stop()
        send(["type": "error", "code": code])
    }

    // MARK: Microphone (on audioQueue only)

    /// Returns an error code for the page, or nil when the microphone is running.
    private func startAudio() -> String? {
        let audio = AVAudioSession.sharedInstance()
        savedAudio = (audio.category, audio.mode, audio.categoryOptions)
        do {
            // Mix with the page's sleep sound rather than silencing it.
            try audio.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .mixWithOthers])
            try audio.setActive(true)
        } catch { return "nomic" }

        let input = engine.inputNode
        let format = input.outputFormat(forBus: 0)
        guard format.channelCount > 0, format.sampleRate > 0 else { return "nomic" }
        input.removeTap(onBus: 0)
        input.installTap(onBus: 0, bufferSize: 1024, format: format) { [weak self] buffer, _ in
            self?.heard(buffer)
        }
        engine.prepare()
        do { try engine.start() } catch { input.removeTap(onBus: 0); return "nomic" }
        return nil
    }

    private func stopAudio() {
        if engine.isRunning { engine.stop() }
        engine.inputNode.removeTap(onBus: 0)
        if let (category, mode, options) = savedAudio {
            try? AVAudioSession.sharedInstance().setCategory(category, mode: mode, options: options)
            savedAudio = nil
        }
    }

    // MARK: Recognition

    /// One recognition task. It ends by itself after a long pause (or a time limit); while still listening,
    /// a new one starts and the page keeps what the last one heard.
    private func newTask() {
        guard running, let recognizer else { return }
        let request = SFSpeechAudioBufferRecognitionRequest()
        request.shouldReportPartialResults = true
        request.addsPunctuation = true
        if recognizer.supportsOnDeviceRecognition { request.requiresOnDeviceRecognition = true }
        lock.lock(); self.request = request; lock.unlock()

        let my = session
        var heardAny = false
        task = recognizer.recognitionTask(with: request) { [weak self] result, error in
            DispatchQueue.main.async {
                guard let self, my == self.session, self.running else { return }
                if let result {
                    heardAny = true
                    self.emptyRestarts = 0
                    self.send(["type": "text", "text": result.bestTranscription.formattedString, "final": result.isFinal])
                    if result.isFinal { self.newTask() }
                    return
                }
                guard error != nil else { return }
                // A pause with no speech ends a task: start another. Repeated empty endings mean it can't listen.
                self.send(["type": "segment"])
                if !heardAny { self.emptyRestarts += 1 }
                if self.emptyRestarts > 3 { self.fail(self.recognizer?.isAvailable == false ? "unavailable" : "failed") }
                else { self.newTask() }
            }
        }
    }

    /// Feeds the microphone to recognition and sends a light level about 12 times a second. Nothing is stored.
    private func heard(_ buffer: AVAudioPCMBuffer) {
        lock.lock(); request?.append(buffer); lock.unlock()
        let now = CFAbsoluteTimeGetCurrent()
        guard now - lastLevel > 0.08, let samples = buffer.floatChannelData?[0], buffer.frameLength > 0 else { return }
        lastLevel = now
        var sum: Float = 0
        for i in 0..<Int(buffer.frameLength) { sum += samples[i] * samples[i] }
        let level = min(1, sqrt(sum / Float(buffer.frameLength)) * 6)
        DispatchQueue.main.async { if self.running { self.send(["type": "level", "v": level]) } }
    }

    private func send(_ message: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: message),
              let json = String(data: data, encoding: .utf8) else { return }
        webView?.evaluateJavaScript("window.BVoice && BVoice._native(\(json))")
    }
}
