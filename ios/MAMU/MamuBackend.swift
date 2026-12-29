import Foundation
import Combine

struct MamuWallpaper: Decodable, Identifiable {
    let id: String
    let title: String
    let description: String?
    let previewURL: String?
    let posterURL: String?
    let motionURL: String?
    let assetPath: String?
    let isPremium: Bool

    enum CodingKeys: String, CodingKey {
        case id, title, description
        case previewURL = "preview_url"
        case posterURL = "poster_url"
        case motionURL = "motion_url"
        case assetPath = "asset_path"
        case isPremium = "is_premium"
    }

    var thumbnail: URL? {
        URL(string: posterURL ?? previewURL ?? "")
    }
}

@MainActor
final class MamuBackend: ObservableObject {
    @Published var wallpapers: [MamuWallpaper] = []
    @Published var status = "Inaunganisha MAMU..."
    @Published var isLoading = false
    @Published var trialEndsAt: String?

    private let projectURL = URL(string: "https://atxnwuwdvpkatewpgzft.supabase.co")!
    private let publishableKey = "sb_publishable_gk9zQAkRyFWuVqRe-OS1MA_-xS5Hse5"
    private let defaults = UserDefaults.standard
    private let accessKey = "mamu.ios.access_token"
    private let refreshKey = "mamu.ios.refresh_token"
    private let expiryKey = "mamu.ios.expires_at"
    private let deviceKey = "mamu.ios.device_token"

    private struct TokenResponse: Decodable {
        let access_token: String
        let refresh_token: String
        let expires_in: Double?
    }

    func load() async {
        guard !isLoading else { return }
        isLoading = true
        defer { isLoading = false }
        do {
            let token = try await accessToken()
            let device = deviceToken()
            _ = try? await request("functions/v1/track-device", method: "POST", token: token, body: [
                "platform": "ios",
                "device_token": device,
                "app_version": "0.1.0",
                "timezone_name": TimeZone.current.identifier
            ])
            let trial = try? await request("functions/v1/start-trial", method: "POST", token: token, body: [
                "platform": "ios",
                "device_token": device,
                "app_version": "0.1.0"
            ])
            if let trial, let end = trial["trial_ends_at"] as? String {
                trialEndsAt = end
            }

            let paid = await hasActiveProSubscription(token: token)
            let trialActive = (trial?["status"] as? String) == "trial_active"
                && isFuture(trial?["trial_ends_at"] as? String)
            let catalogURL = "rest/v1/wallpapers?select=id,title,description,preview_url,poster_url,motion_url,asset_path,is_premium&is_published=eq.true&order=sort_order.asc"
            let data = try await requestData(catalogURL, method: "GET", token: token)
            let all = try JSONDecoder().decode([MamuWallpaper].self, from: data)
            if paid || trialActive {
                wallpapers = all
            } else {
                let freeIDs = Set(all.filter { !$0.isPremium }.prefix(30).map(\.id))
                wallpapers = all.filter { $0.isPremium || freeIDs.contains($0.id) }
            }
            status = wallpapers.isEmpty
                ? "Maktaba ya MAMU bado haina wallpapers zilizochapishwa. Video zitaonekana baada ya kupakiwa na kuidhinishwa na Admin."
                : "Maktaba imepakiwa: \(wallpapers.count) wallpapers. Chagua video ili kuitazama."
        } catch {
            status = "Imeshindikana kuunganisha MAMU: \(error.localizedDescription)"
        }
    }

    func playbackURL(for wallpaper: MamuWallpaper) async throws -> URL {
        if let raw = wallpaper.motionURL, let url = URL(string: raw), raw.hasPrefix("https://") {
            return url
        }
        guard let path = wallpaper.assetPath, !path.isEmpty else {
            throw NSError(domain: "MAMU", code: 404, userInfo: [NSLocalizedDescriptionKey: "Video ya wallpaper hii haijapatikana."])
        }
        let token = try await accessToken()
        let encodedPath = path.split(separator: "/").map {
            String($0).addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? String($0)
        }.joined(separator: "/")
        let result = try await request(
            "storage/v1/object/sign/mamu-motion/\(encodedPath)",
            method: "POST",
            token: token,
            body: ["expiresIn": 3600]
        )
        guard let signed = result["signedURL"] as? String, !signed.isEmpty else {
            throw NSError(domain: "MAMU", code: 403, userInfo: [NSLocalizedDescriptionKey: "Huna ruhusa ya video hii. Hakikisha jaribio au Pro yako bado inatumika."])
        }
        if signed.hasPrefix("https://"), let url = URL(string: signed) { return url }
        let normalized = signed.hasPrefix("/") ? signed : "/\(signed)"
        guard let url = URL(string: projectURL.absoluteString + "/storage/v1" + normalized) else {
            throw NSError(domain: "MAMU", code: 500, userInfo: [NSLocalizedDescriptionKey: "Kiungo cha video si sahihi."])
        }
        return url
    }

    private func hasActiveProSubscription(token: String) async -> Bool {
        do {
            let data = try await requestData(
                "rest/v1/subscriptions?select=plan_code,ends_at,status&status=eq.active&order=created_at.desc&limit=20",
                method: "GET",
                token: token
            )
            let rows = try JSONSerialization.jsonObject(with: data) as? [[String: Any]] ?? []
            if rows.contains(where: { row in
                let plan = row["plan_code"] as? String ?? ""
                let end = row["ends_at"] as? String
                return (plan == "pro_lifetime" && (end == nil || end?.isEmpty == true)) || isFuture(end)
            }) { return true }
        } catch { }
        return false
    }

    private func isFuture(_ value: String?) -> Bool {
        guard let value, !value.isEmpty else { return false }
        let formatter = ISO8601DateFormatter()
        return formatter.date(from: value)?.timeIntervalSinceNow ?? 0 > 0
    }

    private func deviceToken() -> String {
        if let existing = defaults.string(forKey: deviceKey) { return existing }
        let value = UUID().uuidString
        defaults.set(value, forKey: deviceKey)
        return value
    }

    private func accessToken() async throws -> String {
        if let access = defaults.string(forKey: accessKey),
           defaults.double(forKey: expiryKey) > Date().timeIntervalSince1970 + 120 {
            return access
        }
        if let refresh = defaults.string(forKey: refreshKey), !refresh.isEmpty {
            let refreshed = try await tokenRequest("auth/v1/token?grant_type=refresh_token", body: ["refresh_token": refresh])
            save(refreshed)
            return refreshed.access_token
        }
        let created = try await tokenRequest("auth/v1/signup", body: [:])
        save(created)
        return created.access_token
    }

    private func save(_ token: TokenResponse) {
        defaults.set(token.access_token, forKey: accessKey)
        defaults.set(token.refresh_token, forKey: refreshKey)
        defaults.set(Date().timeIntervalSince1970 + (token.expires_in ?? 3600), forKey: expiryKey)
    }

    private func tokenRequest(_ path: String, body: [String: Any]) async throws -> TokenResponse {
        let data = try await requestData(path, method: "POST", token: nil, body: body)
        return try JSONDecoder().decode(TokenResponse.self, from: data)
    }

    private func request(
        _ path: String,
        method: String,
        token: String,
        body: [String: Any]
    ) async throws -> [String: Any] {
        let data = try await requestData(path, method: method, token: token, body: body)
        return (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
    }

    private func requestData(
        _ path: String,
        method: String,
        token: String?,
        body: [String: Any]? = nil
    ) async throws -> Data {
        let url = URL(string: path, relativeTo: projectURL) ?? projectURL.appending(path: path)
        var request = URLRequest(url: url)
        request.httpMethod = method
        request.setValue(publishableKey, forHTTPHeaderField: "apikey")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if let token { request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        if let body { request.httpBody = try JSONSerialization.data(withJSONObject: body) }
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            let http = response as? HTTPURLResponse
            let detail = String(data: data, encoding: .utf8) ?? "Request failed"
            throw NSError(domain: "MAMU", code: http?.statusCode ?? -1, userInfo: [NSLocalizedDescriptionKey: detail])
        }
        return data
    }
}
