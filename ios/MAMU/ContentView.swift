import SwiftUI
import AVKit

struct ContentView: View {
    @StateObject private var backend = MamuBackend()
    @State private var player: AVPlayer?
    @State private var selectedWallpaperID: String?

    var body: some View {
        ZStack {
            Color(red: 0.06, green: 0.04, blue: 0.11).ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    HStack {
                        Text("✦ MAMU")
                            .font(.system(size: 25, weight: .bold, design: .rounded))
                        Spacer()
                        Text("MOVING WALLPAPERS")
                            .font(.caption2)
                            .tracking(1.4)
                            .foregroundStyle(.purple.opacity(0.9))
                    }

                    VStack(alignment: .leading, spacing: 8) {
                        Text("Feel every moment.")
                            .font(.system(size: 34, weight: .medium, design: .serif))
                        Text("Mandhari hai za Afrika zinazotembea. Chagua video, tazama preview, kisha tumia huduma za iPhone pale zitakapounganishwa.")
                            .font(.subheadline)
                            .foregroundStyle(.white.opacity(0.72))
                    }

                    Group {
                        if let player {
                            VideoPlayer(player: player)
                                .frame(height: 360)
                                .clipShape(RoundedRectangle(cornerRadius: 24))
                        } else {
                            ZStack {
                                LinearGradient(colors: [.indigo, .purple, .orange.opacity(0.7)], startPoint: .topLeading, endPoint: .bottomTrailing)
                                VStack(spacing: 10) {
                                    Image(systemName: "play.circle.fill").font(.system(size: 48))
                                    Text("MAMU Motion Preview").font(.headline)
                                    Text("Chagua wallpaper hapa chini ili kutazama video yake.")
                                        .font(.caption)
                                        .multilineTextAlignment(.center)
                                        .padding(.horizontal)
                                }
                            }
                            .frame(height: 300)
                            .clipShape(RoundedRectangle(cornerRadius: 24))
                        }
                    }

                    HStack {
                        Text("Maktaba ya MAMU").font(.title2.bold())
                        Spacer()
                        Button {
                            Task { await backend.load() }
                        } label: {
                            Image(systemName: "arrow.clockwise")
                        }
                        .disabled(backend.isLoading)
                    }

                    Text(backend.status)
                        .font(.caption)
                        .foregroundStyle(.white.opacity(0.7))
                        .textSelection(.enabled)

                    if backend.isLoading {
                        ProgressView("Inapakia wallpapers...")
                            .tint(.white)
                            .frame(maxWidth: .infinity)
                            .padding()
                    }

                    LazyVStack(spacing: 12) {
                        ForEach(backend.wallpapers) { wallpaper in
                            HStack(spacing: 14) {
                                AsyncImage(url: wallpaper.thumbnail) { phase in
                                    if let image = phase.image {
                                        image.resizable().scaledToFill()
                                    } else {
                                        RoundedRectangle(cornerRadius: 14)
                                            .fill(.white.opacity(0.08))
                                            .overlay(Image(systemName: "play.rectangle").foregroundStyle(.white.opacity(0.6)))
                                    }
                                }
                                .frame(width: 92, height: 116)
                                .clipShape(RoundedRectangle(cornerRadius: 14))

                                VStack(alignment: .leading, spacing: 7) {
                                    Text(wallpaper.title)
                                        .font(.headline)
                                        .lineLimit(2)
                                    Text(wallpaper.description ?? "MAMU African moving wallpaper")
                                        .font(.caption)
                                        .foregroundStyle(.white.opacity(0.65))
                                        .lineLimit(3)
                                    Text(wallpaper.isPremium ? "PRO" : "FREE")
                                        .font(.caption2.bold())
                                        .foregroundStyle(wallpaper.isPremium ? .orange : .green)
                                    Button {
                                        Task {
                                            do {
                                                let url = try await backend.playbackURL(for: wallpaper)
                                                player?.pause()
                                                let next = AVPlayer(url: url)
                                                next.isMuted = true
                                                player = next
                                                selectedWallpaperID = wallpaper.id
                                                next.play()
                                                backend.status = "Inacheza: \(wallpaper.title)"
                                            } catch {
                                                backend.status = error.localizedDescription
                                            }
                                        }
                                    } label: {
                                        Label(selectedWallpaperID == wallpaper.id ? "Cheza tena" : "Tazama video", systemImage: "play.fill")
                                            .font(.caption.bold())
                                    }
                                    .buttonStyle(.borderedProminent)
                                    .tint(.purple)
                                }
                                Spacer(minLength: 0)
                            }
                            .padding(12)
                            .background(.white.opacity(0.055), in: RoundedRectangle(cornerRadius: 18))
                        }
                    }

                    Text("iOS limitation: MAMU kwa sasa inaunganisha katalogi na video preview. Kutengeneza na kuhifadhi Apple Live Photo inayoweza kuwekwa Lock Screen, pamoja na majaribio ya kifaa halisi, ni hatua tofauti kabla ya kuitangaza kama iPhone Live Wallpaper.")
                        .font(.caption2)
                        .foregroundStyle(.white.opacity(0.55))
                        .padding(.top, 8)
                }
                .padding(20)
            }
        }
        .task { await backend.load() }
        .onDisappear { player?.pause() }
        .preferredColorScheme(.dark)
    }
}
