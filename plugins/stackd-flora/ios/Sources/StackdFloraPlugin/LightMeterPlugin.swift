import AVFoundation
import Capacitor
import ImageIO

/// Reports how the front camera exposes, about ten times a second, while a sheet
/// of paper covers it. The app works out the light from that (src/engine/light.ts).
///
///   requestPermissions()  asks for the camera; iOS only shows the question once
///   start()               turns the camera on, then sends "sample" events
///   stop()                turns it off
///
/// Each frame is dropped as soon as its average brightness is known. No picture is
/// kept, stored or sent.
@objc(LightMeterPlugin)
public class LightMeterPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LightMeterPlugin"
    public let jsName = "LightMeter"
    // A method missing from this list is never answered: the app would wait for good.
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "checkPermissions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestPermissions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise)
    ]

    private let session = AVCaptureSession()
    /// Everything below, and every frame, is handled on this one queue.
    private let queue = DispatchQueue(label: "com.stackd.flora.light")
    private var camera: AVCaptureDevice?
    private var lastSent = 0.0

    // MARK: - Permission

    @objc override public func checkPermissions(_ call: CAPPluginCall) {
        call.resolve(["camera": Self.permission])
    }

    @objc override public func requestPermissions(_ call: CAPPluginCall) {
        AVCaptureDevice.requestAccess(for: .video) { _ in
            call.resolve(["camera": Self.permission])
        }
    }

    private static var permission: String {
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized: return "granted"
        case .notDetermined: return "prompt"
        default: return "denied"
        }
    }

    // MARK: - Start and stop

    @objc func start(_ call: CAPPluginCall) {
        queue.async {
            do {
                try self.prepare()
            } catch {
                call.reject("The front camera is not available.", "NO_CAMERA", error)
                return
            }
            self.session.startRunning()
            call.resolve(["model": Self.model])
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        queue.async {
            self.session.stopRunning()
            call.resolve()
        }
    }

    private struct NoCamera: Error {}

    /// Connects the camera the first time; later starts reuse it.
    private func prepare() throws {
        if camera != nil { return }
        // The front camera of an iPhone 17 is an ultra wide one. Older iPhones have a wide one.
        let kinds: [AVCaptureDevice.DeviceType] = [.builtInWideAngleCamera, .builtInUltraWideCamera]
        let found = AVCaptureDevice.DiscoverySession(deviceTypes: kinds, mediaType: .video, position: .front)
        guard let front = found.devices.first else { throw NoCamera() }
        let input = try AVCaptureDeviceInput(device: front)
        let output = AVCaptureVideoDataOutput()
        output.videoSettings = [
            kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarFullRange
        ]
        output.setSampleBufferDelegate(self, queue: queue)

        session.beginConfiguration()
        defer { session.commitConfiguration() }
        guard session.canAddInput(input), session.canAddOutput(output) else { throw NoCamera() }
        session.addInput(input)
        session.addOutput(output)
        // The smallest picture will do: only its average brightness is used.
        if session.canSetSessionPreset(.vga640x480) { session.sessionPreset = .vga640x480 }
        camera = front
    }

    /// Such as "iPhone17,1". Every model needs its own comparison with a lux meter.
    private static let model: String = {
        var info = utsname()
        uname(&info)
        return withUnsafeBytes(of: &info.machine) { bytes in
            String(decoding: bytes.prefix { $0 != 0 }, as: UTF8.self)
        }
    }()
}

// MARK: - Frames

extension LightMeterPlugin: AVCaptureVideoDataOutputSampleBufferDelegate {
    public func captureOutput(
        _ output: AVCaptureOutput, didOutput frame: CMSampleBuffer, from connection: AVCaptureConnection
    ) {
        let time = CMSampleBufferGetPresentationTimeStamp(frame).seconds
        guard let camera, time - lastSent >= 0.1 else { return }

        let exposure = camera.exposureDuration.seconds
        let iso = Double(camera.iso)
        let offset = Double(camera.exposureTargetOffset)
        // A number that is not finite would end the app when it is sent as JSON.
        guard time.isFinite, exposure.isFinite, exposure > 0, iso > 0, offset.isFinite else { return }

        lastSent = time
        var sample: [String: Any] = [
            "at": time * 1000,
            "aperture": Double(camera.lensAperture),
            "exposure": exposure,
            "iso": iso,
            "offset": offset,
            "adjusting": camera.isAdjustingExposure
        ]
        if let brightness = Self.brightness(of: frame) { sample["brightness"] = brightness }
        if let luma = Self.luma(of: frame) { sample["luma"] = luma }
        notifyListeners("sample", data: sample)
    }

    /// The camera's own brightness value, in stops, from the frame's EXIF data.
    private static func brightness(of frame: CMSampleBuffer) -> Double? {
        let exif = CMGetAttachment(frame, key: kCGImagePropertyExifDictionary, attachmentModeOut: nil) as? [String: Any]
        let value = exif?[kCGImagePropertyExifBrightnessValue as String] as? NSNumber
        guard let stops = value?.doubleValue, stops.isFinite else { return nil }
        return stops
    }

    /// The average brightness of the frame, 0 to 1, from every 8th pixel each way.
    private static func luma(of frame: CMSampleBuffer) -> Double? {
        guard let picture = CMSampleBufferGetImageBuffer(frame) else { return nil }
        CVPixelBufferLockBaseAddress(picture, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(picture, .readOnly) }
        guard let base = CVPixelBufferGetBaseAddressOfPlane(picture, 0) else { return nil }

        let pixels = base.assumingMemoryBound(to: UInt8.self)
        let rowBytes = CVPixelBufferGetBytesPerRowOfPlane(picture, 0)
        var sum = 0
        var count = 0
        for y in stride(from: 0, to: CVPixelBufferGetHeightOfPlane(picture, 0), by: 8) {
            for x in stride(from: 0, to: CVPixelBufferGetWidthOfPlane(picture, 0), by: 8) {
                sum += Int(pixels[y * rowBytes + x])
                count += 1
            }
        }
        return count > 0 ? Double(sum) / Double(count) / 255 : nil
    }
}
