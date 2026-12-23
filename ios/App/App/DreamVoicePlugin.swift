import AVFoundation
import Capacitor
import Speech
import UIKit

/// Records a dream: keeps the audio, reports how loud the voice is, and writes down the words live.
@objc(DreamVoicePlugin)
public class DreamVoicePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "DreamVoicePlugin"
    public let jsName = "DreamVoice"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "languages", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancel", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openSettings", returnType: CAPPluginReturnPromise)
    ]

    private static let format = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: 16_000, channels: 1, interleaved: false)!
    private static let maxSeconds = 20.0 * 60

    /// Everything the audio thread touches lives on this queue.
    private let queue = DispatchQueue(label: "dream.voice")
    private var engine: AVAudioEngine?
    private var transcriber: LiveTranscriber?
    private var file: AVAudioFile?
    private var fileURL: URL?
    private var frames: AVAudioFramePosition = 0
    private var active = false
    private var session = 0
    private var observers: [NSObjectProtocol] = []
    #if DEBUG
    private var testTimer: DispatchSourceTimer?
    #endif

    // MARK: Languages

    /// The person's own phone languages that can be written down, best first.
    @objc func languages(_ call: CAPPluginCall) {
        let supported = Set(SFSpeechRecognizer.supportedLocales().map { $0.identifier.replacingOccurrences(of: "_", with: "-") })
        var seen = Set<String>(), out: [[String: String]] = []
        for id in Locale.preferredLanguages {
            let code = Locale(identifier: id).languageCode ?? String(id.prefix(2))
            guard !seen.contains(code) else { continue }
            // "de-DE" as set, else the language's own region ("en-DE" isn't a speech locale, "en-US" is)
            let own = ["en": "en-US", "pt": "pt-PT", "zh": "zh-CN", "uk": "uk-UA", "cs": "cs-CZ", "da": "da-DK", "sv": "sv-SE", "ja": "ja-JP", "ko": "ko-KR", "el": "el-GR", "he": "he-IL", "hi": "hi-IN", "nb": "nb-NO", "vi": "vi-VN", "ca": "ca-ES", "ar": "ar-SA"]
            let choices = [id, own[code], "\(code)-\(code.uppercased())"].compactMap { $0 } + supported.filter { $0.hasPrefix(code + "-") }.sorted()
            guard let match = choices.first(where: supported.contains) else { continue }
            seen.insert(code)
            let label = Locale(identifier: code).localizedString(forLanguageCode: code)?.localizedCapitalized ?? code
            out.append(["id": match, "label": label])
        }
        call.resolve(["languages": out])
    }

    // MARK: Start

    @objc func start(_ call: CAPPluginCall) {
        let language = call.getString("language") ?? "en-US"
        let keepAudio = call.getBool("keepAudio") ?? true
        askPermission { [weak self] problem in
            guard let self else { return }
            if let problem { call.reject(problem, problem); return }
            self.queue.async { self.begin(call, language: language, keepAudio: keepAudio) }
        }
    }

    private func askPermission(_ done: @escaping (String?) -> Void) {
        #if DEBUG
        if testAudio != nil { SFSpeechRecognizer.requestAuthorization { _ in done(nil) }; return }
        #endif
        AVAudioSession.sharedInstance().requestRecordPermission { granted in
            guard granted else { return done("mic_denied") }
            // Speech permission is only for the live words. Without it the audio is still recorded.
            SFSpeechRecognizer.requestAuthorization { _ in done(nil) }
        }
    }

    private func begin(_ call: CAPPluginCall, language: String, keepAudio: Bool) {
        teardown()
        session += 1
        let id = session
        frames = 0
        active = true

        if keepAudio {
            let url = FileManager.default.temporaryDirectory.appendingPathComponent("dream-\(UUID().uuidString).m4a")
            file = try? AVAudioFile(forWriting: url, settings: [
                AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 16_000,
                AVNumberOfChannelsKey: 1, AVEncoderBitRateKey: 32_000
            ], commonFormat: .pcmFormatFloat32, interleaved: false)
            fileURL = url
        }

        do {
            try openMicrophone()
        } catch {
            teardown()
            call.reject(error.localizedDescription, "no_microphone")
            return
        }
        observe()
        DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled = true }

        // Audio is already being kept while the speech model gets ready, and is handed over once it is.
        let locale = Locale(identifier: language)
        let preparing = Task { () -> LiveTranscriber? in
            if #available(iOS 26.0, *), let modern = await ModernTranscriber.make(locale: locale) { return modern }
            guard SFSpeechRecognizer.authorizationStatus() == .authorized else { return nil }
            return ClassicTranscriber(locale: locale)
        }
        self.preparing = preparing
        Task { [weak self] in
            let engine = await preparing.value
            engine?.onText = { settled, working in
                self?.notifyListeners("text", data: ["text": settled, "partial": working])
            }
            self?.queue.async {
                guard let self, self.session == id, self.active else {
                    // Stopped already: stop() finishes with this engine itself. Cancelled: nobody needs it.
                    if self?.claimed != id { engine?.cancel() }
                    call.resolve(["engine": "none", "language": language])
                    return
                }
                self.waiting.forEach { engine?.append($0) }
                self.waiting = []
                self.transcriber = engine
                self.preparing = nil
                call.resolve(["engine": engine?.name ?? "none", "language": language])
            }
        }
    }

    /// Audio from the first moments, before the speech model is ready. Nothing said is lost.
    private var waiting: [AVAudioPCMBuffer] = []
    private var preparing: Task<LiveTranscriber?, Never>?
    private var claimed = 0

    private func openMicrophone() throws {
        #if DEBUG
        if let url = testAudio { try playTestAudio(url); return }
        #endif
        let audio = AVAudioSession.sharedInstance()
        try audio.setCategory(.record, mode: .default)
        try audio.setActive(true)
        let engine = AVAudioEngine()
        let input = engine.inputNode
        let format = input.outputFormat(forBus: 0)
        guard format.sampleRate > 0, format.channelCount > 0 else {
            throw NSError(domain: "DreamVoice", code: 1, userInfo: [NSLocalizedDescriptionKey: "No microphone is available."])
        }
        let converter = BufferConverter(to: Self.format)
        input.installTap(onBus: 0, bufferSize: 2048, format: format) { [weak self] buffer, _ in
            guard let self, let b = converter.convert(buffer) else { return }
            self.queue.async { self.take(b) }
        }
        engine.prepare()
        try engine.start()
        self.engine = engine
    }

    private func take(_ buffer: AVAudioPCMBuffer) {
        guard active else { return }
        try? file?.write(from: buffer)
        if let transcriber { transcriber.append(buffer) } else if preparing != nil { waiting.append(buffer) }
        frames += AVAudioFramePosition(buffer.frameLength)
        notifyListeners("level", data: ["level": Self.level(buffer), "seconds": Double(frames) / Self.format.sampleRate])
        if Double(frames) / Self.format.sampleRate > Self.maxSeconds { notifyListeners("ended", data: ["reason": "too_long"]) }
    }

    /// 0 (silence) to 1 (loud), on a scale where a quiet morning voice already moves things.
    private static func level(_ buffer: AVAudioPCMBuffer) -> Double {
        guard let data = buffer.floatChannelData?[0], buffer.frameLength > 0 else { return 0 }
        var sum: Float = 0
        for i in 0..<Int(buffer.frameLength) { sum += data[i] * data[i] }
        let db = 20 * log10(max(sqrt(sum / Float(buffer.frameLength)), 0.000_01))
        return Double(min(max((db + 52) / 40, 0), 1))
    }

    // MARK: Calls, Siri, headphones

    private func observe() {
        let center = NotificationCenter.default
        observers.append(center.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: nil) { [weak self] note in
            guard let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
                  let type = AVAudioSession.InterruptionType(rawValue: raw) else { return }
            self?.queue.async {
                guard let self, self.active else { return }
                if type == .began { self.notifyListeners("ended", data: ["reason": "interrupted"]) }
            }
        })
        if let engine {
            // Plugging in headphones changes the input: reopen it and keep going in the same recording.
            observers.append(center.addObserver(forName: .AVAudioEngineConfigurationChange, object: engine, queue: nil) { [weak self] _ in
                self?.queue.async {
                    guard let self, self.active else { return }
                    self.engine?.inputNode.removeTap(onBus: 0)
                    self.engine?.stop()
                    self.engine = nil
                    self.observers.forEach(center.removeObserver)
                    self.observers = []
                    do { try self.openMicrophone(); self.observe() } catch { self.notifyListeners("ended", data: ["reason": "no_microphone"]) }
                }
            })
        }
    }

    // MARK: Stop

    @objc func stop(_ call: CAPPluginCall) {
        queue.async {
            guard self.active else { call.resolve(["text": "", "seconds": 0]); return }
            let seconds = Double(self.frames) / Self.format.sampleRate
            let transcriber = self.transcriber
            let preparing = self.preparing
            let waiting = self.waiting
            let url = self.fileURL
            if preparing != nil { self.claimed = self.session }
            self.transcriber = nil
            self.closeInput()
            self.file = nil // closes the file
            self.fileURL = nil
            Task {
                var engine = transcriber
                if engine == nil { // a very short recording: the model wasn't ready yet
                    engine = await preparing?.value
                    waiting.forEach { engine?.append($0) }
                }
                let text = await engine?.finish() ?? ""
                var out: [String: Any] = ["text": text, "seconds": seconds]
                if let url, let data = try? Data(contentsOf: url), !data.isEmpty {
                    out["audio"] = data.base64EncodedString()
                    out["mimeType"] = "audio/mp4"
                }
                if let url { try? FileManager.default.removeItem(at: url) }
                call.resolve(out)
            }
        }
    }

    @objc func cancel(_ call: CAPPluginCall) {
        queue.async { self.teardown(); call.resolve() }
    }

    private func closeInput() {
        active = false
        #if DEBUG
        testTimer?.cancel(); testTimer = nil
        #endif
        engine?.inputNode.removeTap(onBus: 0)
        engine?.stop()
        engine = nil
        waiting = []
        preparing = nil
        observers.forEach(NotificationCenter.default.removeObserver)
        observers = []
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled = false }
    }

    private func teardown() {
        transcriber?.cancel()
        transcriber = nil
        closeInput()
        file = nil
        if let fileURL { try? FileManager.default.removeItem(at: fileURL) }
        fileURL = nil
    }

    @objc func openSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
            call.resolve()
        }
    }

    // MARK: Simulator testing

    #if DEBUG
    /// Debug builds only: set DREAM_VOICE_FILE to an audio file and it plays the part of the microphone.
    private var testAudio: URL? {
        ProcessInfo.processInfo.environment["DREAM_VOICE_FILE"].map { URL(fileURLWithPath: $0) }
    }

    private func playTestAudio(_ url: URL) throws {
        let source = try AVAudioFile(forReading: url)
        let converter = BufferConverter(to: Self.format)
        let chunk = AVAudioFrameCount(source.processingFormat.sampleRate * 0.05)
        let timer = DispatchSource.makeTimerSource(queue: queue)
        timer.schedule(deadline: .now(), repeating: 0.05)
        timer.setEventHandler { [weak self] in
            guard let self, let b = AVAudioPCMBuffer(pcmFormat: source.processingFormat, frameCapacity: chunk) else { return }
            if source.framePosition < source.length { try? source.read(into: b, frameCount: chunk) }
            if b.frameLength == 0 { // the file is over: silence, like someone who stopped talking
                b.frameLength = chunk
                for c in 0..<Int(b.format.channelCount) { memset(b.floatChannelData![c], 0, Int(chunk) * 4) }
            }
            if let out = converter.convert(b) { self.take(out) }
        }
        timer.resume()
        testTimer = timer
    }
    #endif
}

/// Registers the app's own plugins on top of the ones from npm.
class DreamViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(DreamVoicePlugin())
    }
}
