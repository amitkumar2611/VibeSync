import Foundation
import Capacitor
import Photos

final class StudioViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(StudioExport())
    }
}

@objc(StudioExport)
public final class StudioExport: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "StudioExport"
    public let jsName = "StudioExport"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "begin", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "append", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finish", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise)
    ]

    private let folder = FileManager.default.temporaryDirectory.appendingPathComponent("exports", isDirectory: true)
    private var working: URL?
    private var ready: URL?
    private var expected = 0
    private var written = 0
    private var stream: FileHandle?

    public override func load() {
        let manager = FileManager.default
        let urls = (try? manager.contentsOfDirectory(at: folder, includingPropertiesForKeys: [.contentModificationDateKey])) ?? []
        for url in urls {
            if let values = try? url.resourceValues(forKeys: [.contentModificationDateKey]),
               let date = values.contentModificationDate, date.timeIntervalSinceNow < -86400 {
                try? manager.removeItem(at: url)
            }
        }
    }

    @objc func begin(_ call: CAPPluginCall) {
        guard let size = call.getInt("size"), size > 0, size <= 128 * 1024 * 1024 else {
            call.reject("Choose a shorter clip.")
            return
        }
        let ext = call.getBool("mp4") == true ? "mp4" : "webm"
        let file = folder.appendingPathComponent("VibeSync-\(UUID().uuidString).\(ext)")
        do {
            try stream?.close()
            stream = nil
            if let old = working { try? FileManager.default.removeItem(at: old) }
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try Data().write(to: file, options: .completeFileProtection)
            stream = try FileHandle(forWritingTo: file)
            working = file
            ready = nil
            expected = size
            written = 0
            call.resolve()
        } catch { call.reject("Can't create the export. Check storage.") }
    }

    @objc func append(_ call: CAPPluginCall) {
        guard let text = call.getString("data"), !text.isEmpty, text.utf8.count <= 524288,
              let data = Data(base64Encoded: text), written + data.count <= expected,
              let handle = stream else {
            call.reject("Invalid export data.")
            return
        }
        do {
            try handle.write(contentsOf: data)
            written += data.count
            call.resolve()
        } catch { call.reject("Unable to write the edit.") }
    }

    @objc func finish(_ call: CAPPluginCall) {
        guard let file = working, let handle = stream, written == expected else {
            call.reject("Incomplete export.")
            return
        }
        do {
            try handle.close()
            stream = nil
            working = nil
            ready = file
            call.resolve(["uri": file.absoluteString])
        } catch { call.reject("Unable to finish the edit.") }
    }

    @objc func save(_ call: CAPPluginCall) {
        guard let file = ready else {
            call.reject("Export the video first.")
            return
        }
        PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
            guard status == .authorized || status == .limited else {
                call.reject("Allow Add Photos Only in Settings or use Share to save to Files.")
                return
            }
            PHPhotoLibrary.shared().performChanges({
                PHAssetCreationRequest.forAsset().addResource(with: .video, fileURL: file, options: nil)
            }) { success, _ in
                if success { call.resolve() }
                else { call.reject("Photos could not save this format. Try Share to Files.") }
            }
        }
    }
}
