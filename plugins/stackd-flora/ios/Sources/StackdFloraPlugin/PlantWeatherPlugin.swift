import Capacitor
import CoreLocation
import WeatherKit

/// Apple's weather for the place where your plants stand (src/native/weather.ts).
///
///   find(text)                               towns of that name
///   here()                                   where the phone is, roughly; iOS asks first
///   hours(latitude, longitude, from, to)     temperature and rain, hour by hour
///
/// It answers with one of three codes when it cannot: REFUSED (no permission for the
/// location), OFFLINE (no connection), SILENT (no answer from Apple).
@objc(PlantWeatherPlugin)
public class PlantWeatherPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PlantWeatherPlugin"
    public let jsName = "PlantWeather"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "find", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "here", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "hours", returnType: CAPPluginReturnPromise)
    ]

    /// Both are only touched on the main thread.
    private var manager: CLLocationManager?
    private var asking: CAPPluginCall?

    // MARK: - Places

    @objc func find(_ call: CAPPluginCall) {
        let geocoder = CLGeocoder()
        geocoder.geocodeAddressString(call.getString("text") ?? "") { marks, error in
            _ = geocoder // it stops when nothing holds it
            if let error, (error as? CLError)?.code != .geocodeFoundNoResult {
                Self.fail(call, error)
                return
            }
            call.resolve(["places": (marks ?? []).compactMap(Self.place)])
        }
    }

    private static func place(_ mark: CLPlacemark) -> [String: Any]? {
        guard let spot = mark.location?.coordinate,
              let name = mark.locality ?? mark.administrativeArea ?? mark.name ?? mark.country
        else { return nil }
        let area = [mark.administrativeArea, mark.country].compactMap { $0 }.filter { $0 != name }
        return [
            "name": ([name] + area).joined(separator: ", "),
            "latitude": spot.latitude,
            "longitude": spot.longitude
        ]
    }

    @objc func here(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.asking?.reject("Asked again.", "SILENT")
            self.asking = call
            if self.manager == nil {
                let manager = CLLocationManager()
                manager.desiredAccuracy = kCLLocationAccuracyReduced
                manager.delegate = self
                self.manager = manager
            }
            self.locate()
        }
    }

    private func locate() {
        guard let manager, let call = asking else { return }
        switch manager.authorizationStatus {
        case .notDetermined:
            manager.requestWhenInUseAuthorization()
        case .authorizedWhenInUse, .authorizedAlways:
            manager.requestLocation()
        default:
            asking = nil
            call.reject("Flora may not know where you are.", "REFUSED")
        }
    }

    // MARK: - Weather

    @objc func hours(_ call: CAPPluginCall) {
        guard let latitude = call.getDouble("latitude"), let longitude = call.getDouble("longitude"),
              let from = call.getDouble("from"), let to = call.getDouble("to")
        else {
            call.reject("A place and two moments are needed.", "SILENT")
            return
        }
        let location = CLLocation(latitude: latitude, longitude: longitude)
        let end = Date(timeIntervalSince1970: to / 1000)
        let first = Date(timeIntervalSince1970: from / 1000)
        Task {
            do {
                var at: [Double] = []
                var temperature: [Double] = []
                var rain: [Double] = []
                var start = first
                while start < end {
                    // Apple gives at most ten days at a time.
                    let stop = min(end, start.addingTimeInterval(10 * 86_400))
                    let part = try await WeatherService.shared.weather(
                        for: location, including: .hourly(startDate: start, endDate: stop))
                    for hour in part {
                        at.append(hour.date.timeIntervalSince1970 * 1000)
                        temperature.append(hour.temperature.converted(to: .celsius).value)
                        rain.append(hour.precipitationAmount.converted(to: .millimeters).value)
                    }
                    start = stop
                }
                let source = try await WeatherService.shared.attribution
                call.resolve([
                    "at": at,
                    "temperature": temperature,
                    "rain": rain,
                    "source": [
                        "light": source.combinedMarkLightURL.absoluteString,
                        "dark": source.combinedMarkDarkURL.absoluteString,
                        "legal": source.legalPageURL.absoluteString
                    ]
                ])
            } catch {
                Self.fail(call, error)
            }
        }
    }

    private static func fail(_ call: CAPPluginCall, _ error: Error) {
        let offline = (error as? CLError)?.code == .network || (error as? URLError) != nil
        call.reject(error.localizedDescription, offline ? "OFFLINE" : "SILENT", error)
    }
}

// MARK: - Location

extension PlantWeatherPlugin: CLLocationManagerDelegate {
    public func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        locate()
    }

    public func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let location = locations.last, let call = asking else { return }
        asking = nil
        let geocoder = CLGeocoder()
        geocoder.reverseGeocodeLocation(location) { marks, error in
            _ = geocoder
            if let place = marks?.first.flatMap(Self.place) {
                call.resolve(place)
            } else {
                Self.fail(call, error ?? CLError(.geocodeFoundNoResult))
            }
        }
    }

    public func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        guard let call = asking else { return }
        asking = nil
        Self.fail(call, error)
    }
}
