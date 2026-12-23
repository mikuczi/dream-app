import AVFoundation
import Speech

/// Turns live audio into text on the phone. Two engines, best first:
///  - ModernTranscriber: Apple's long-form speech model (iOS 26 and later)
///  - ClassicTranscriber: SFSpeechRecognizer, for older phones or languages not downloaded yet
/// No UIKit or Capacitor in this file, so it can also be run from a Mac command line for testing.
protocol LiveTranscriber: AnyObject {
    /// (settled text, text still being worked out)
    var onText: ((String, String) -> Void)? { get set }
    var name: String { get }
    func append(_ buffer: AVAudioPCMBuffer)
    func finish() async -> String
    func cancel()
}

func joinText(_ a: String, _ b: String) -> String {
    let x = a.trimmingCharacters(in: .whitespacesAndNewlines)
    let y = b.trimmingCharacters(in: .whitespacesAndNewlines)
    if x.isEmpty { return y }
    if y.isEmpty { return x }
    return x + " " + y
}

/// Converts whatever the microphone delivers into one fixed format.
final class BufferConverter {
    private var converter: AVAudioConverter?
    let output: AVAudioFormat

    init(to output: AVAudioFormat) { self.output = output }

    func convert(_ buffer: AVAudioPCMBuffer) -> AVAudioPCMBuffer? {
        if buffer.format == output { return buffer }
        if converter == nil || converter?.inputFormat != buffer.format {
            converter = AVAudioConverter(from: buffer.format, to: output)
            converter?.primeMethod = .none
        }
        guard let converter else { return nil }
        let capacity = AVAudioFrameCount((Double(buffer.frameLength) * output.sampleRate / buffer.format.sampleRate).rounded(.up)) + 32
        guard let out = AVAudioPCMBuffer(pcmFormat: output, frameCapacity: capacity) else { return nil }
        var used = false
        var error: NSError?
        let status = converter.convert(to: out, error: &error) { _, inputStatus in
            if used { inputStatus.pointee = .noDataNow; return nil }
            used = true
            inputStatus.pointee = .haveData
            return buffer
        }
        guard status != .error, error == nil, out.frameLength > 0 else { return nil }
        return out
    }
}

// MARK: - iOS 26+: Apple's long-form model

@available(iOS 26.0, macOS 26.0, *)
final class ModernTranscriber: LiveTranscriber {
    var onText: ((String, String) -> Void)?
    let name: String

    private let analyzer: SpeechAnalyzer
    private let converter: BufferConverter
    private let input: AsyncStream<AnalyzerInput>.Continuation
    private var reader: Task<Void, Never>?
    private let lock = NSLock()
    private var settled = ""
    private var working = ""

    /// Nil when this phone can't run the model for the language right now. If only the
    /// language download is missing it is fetched in the background for next time.
    static func make(locale: Locale) async -> ModernTranscriber? {
        if SpeechTranscriber.isAvailable, let l = await SpeechTranscriber.supportedLocale(equivalentTo: locale) {
            let module = SpeechTranscriber(locale: l, transcriptionOptions: [], reportingOptions: [.volatileResults], attributeOptions: [])
            if await isReady(module) {
                return await ModernTranscriber(module: module, name: "speech-model") { onResult in
                    for try await r in module.results { onResult(String(r.text.characters), r.isFinal) }
                }
            }
            return nil
        }
        // Languages the long-form model doesn't cover yet (Polish, for one) have a dictation model.
        if let l = await DictationTranscriber.supportedLocale(equivalentTo: locale) {
            let module = DictationTranscriber(locale: l, contentHints: [], transcriptionOptions: [.punctuation], reportingOptions: [.volatileResults], attributeOptions: [])
            if await isReady(module) {
                return await ModernTranscriber(module: module, name: "dictation-model") { onResult in
                    for try await r in module.results { onResult(String(r.text.characters), r.isFinal) }
                }
            }
        }
        return nil
    }

    /// The model may be on the phone but not yet claimed by this app, which takes a moment. The recorder
    /// keeps the audio meanwhile, so waiting costs nothing. A real download carries on in the background.
    private static func isReady(_ module: any SpeechModule) async -> Bool {
        if await AssetInventory.status(forModules: [module]) == .installed { return true }
        let install = Task.detached(priority: .userInitiated) { () -> Bool in
            do {
                try await AssetInventory.assetInstallationRequest(supporting: [module])?.downloadAndInstall()
                return await AssetInventory.status(forModules: [module]) == .installed
            } catch { return false }
        }
        return await withCheckedContinuation { (c: CheckedContinuation<Bool, Never>) in
            let once = Once(c)
            Task { once.resume(await install.value) }
            Task { try? await Task.sleep(nanoseconds: 4_000_000_000); once.resume(false) }
        }
    }

    private final class Once: @unchecked Sendable {
        private let lock = NSLock()
        private var c: CheckedContinuation<Bool, Never>?
        init(_ c: CheckedContinuation<Bool, Never>) { self.c = c }
        func resume(_ value: Bool) { lock.withLock { c?.resume(returning: value); c = nil } }
    }

    private init?(module: any SpeechModule, name: String,
                  read: @escaping (@escaping (String, Bool) -> Void) async throws -> Void) async {
        guard let format = await SpeechAnalyzer.bestAvailableAudioFormat(compatibleWith: [module]) else { return nil }
        let (stream, continuation) = AsyncStream<AnalyzerInput>.makeStream()
        self.name = name
        converter = BufferConverter(to: format)
        input = continuation
        analyzer = SpeechAnalyzer(modules: [module])
        do {
            try await analyzer.start(inputSequence: stream)
        } catch {
            return nil
        }
        reader = Task { [weak self] in
            try? await read { text, isFinal in self?.receive(text, isFinal: isFinal) }
        }
    }

    private func receive(_ text: String, isFinal: Bool) {
        let (s, w) = lock.withLock { () -> (String, String) in
            if isFinal { settled = joinText(settled, text); working = "" } else { working = text }
            return (settled, working)
        }
        onText?(s, w)
    }

    func append(_ buffer: AVAudioPCMBuffer) {
        guard let b = converter.convert(buffer) else { return }
        input.yield(AnalyzerInput(buffer: b))
    }

    func finish() async -> String {
        input.finish()
        try? await analyzer.finalizeAndFinishThroughEndOfInput()
        await reader?.value
        return lock.withLock { joinText(settled, working) }
    }

    func cancel() {
        input.finish()
        reader?.cancel()
        Task { await analyzer.cancelAndFinishNow() }
    }
}

// MARK: - SFSpeechRecognizer, kept running for as long as the person talks

final class ClassicTranscriber: LiveTranscriber {
    var onText: ((String, String) -> Void)?
    let name = "classic"

    private let recognizer: SFSpeechRecognizer
    private let queue = DispatchQueue(label: "dream.voice.recognizer")
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var run = 0
    private var failures = 0
    private var settled = ""
    private var working = ""
    private var changed = Date()
    private var closing = false
    private var done: CheckedContinuation<Void, Never>?

    init?(locale: Locale) {
        guard let r = SFSpeechRecognizer(locale: locale), r.isAvailable else { return nil }
        recognizer = r
        queue.sync { begin() }
    }

    private func begin() {
        run += 1
        let id = run
        let req = SFSpeechAudioBufferRecognitionRequest()
        req.shouldReportPartialResults = true
        req.taskHint = .dictation
        // Dreams stay on the phone whenever the phone can do it alone.
        req.requiresOnDeviceRecognition = recognizer.supportsOnDeviceRecognition
        if #available(iOS 16.0, macOS 13.0, *) { req.addsPunctuation = true }
        request = req
        task = recognizer.recognitionTask(with: req) { [weak self] result, error in
            self?.queue.async { self?.handle(result, error, id) }
        }
    }

    private func handle(_ result: SFSpeechRecognitionResult?, _ error: Error?, _ id: Int) {
        guard id == run else { return }
        if let result {
            failures = 0
            let text = result.bestTranscription.formattedString
            // After a long silence iOS closes with an empty result. It must not wipe what was said.
            if !text.isEmpty {
                // After a pause iOS may start the text again from nothing. Keep what was already said.
                let paused = Date().timeIntervalSince(changed) > 1.5
                if Self.restarted(from: working, to: text, afterPause: paused) { settled = joinText(settled, working) }
                if text != working { changed = Date() }
                working = text
                onText?(settled, working)
            }
        }
        if result?.isFinal == true || error != nil {
            settle()
            if closing {
                done?.resume(); done = nil
            } else {
                if error != nil { failures += 1 }
                if failures < 6 { begin() } // the microphone never stopped, so carry straight on
            }
        }
    }

    static func restarted(from old: String, to new: String, afterPause: Bool = false) -> Bool {
        let a = old.lowercased().split(whereSeparator: { !$0.isLetter && !$0.isNumber && $0 != "'" })
        let b = new.lowercased().split(whereSeparator: { !$0.isLetter && !$0.isNumber && $0 != "'" })
        // "Okay." … "I was flying": a word or two, then a pause, then something else
        if afterPause, (1...2).contains(a.count), let first = b.first, first != a[0] { return true }
        guard a.count >= 3, b.count < a.count else { return false }
        // Still the same sentence if it opens the same way.
        let same = zip(a, b).prefix(3).filter { $0 == $1 }.count
        return b.count * 2 <= a.count && same < min(2, b.count)
    }

    private func settle() {
        settled = joinText(settled, working)
        working = ""
        onText?(settled, "")
    }

    func append(_ buffer: AVAudioPCMBuffer) {
        queue.async { self.request?.append(buffer) }
    }

    func finish() async -> String {
        await withCheckedContinuation { (c: CheckedContinuation<Void, Never>) in
            queue.async {
                self.closing = true
                self.done = c
                self.request?.endAudio()
                // Never leave the person waiting on a recogniser that has gone quiet.
                self.queue.asyncAfter(deadline: .now() + 2.5) {
                    self.done?.resume(); self.done = nil
                }
            }
        }
        return queue.sync {
            run += 1
            task?.cancel()
            return joinText(settled, working)
        }
    }

    func cancel() {
        queue.async { self.closing = true; self.run += 1; self.task?.cancel(); self.request = nil }
    }
}
