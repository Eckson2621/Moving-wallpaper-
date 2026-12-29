import SwiftUI
import AVKit

struct ContentView: View {
    @State private var player: AVPlayer?
    @State private var selectedMood = "Tanzania"
    private let moods = ["Tanzania", "Mapenzi", "Furaha", "Huzuni", "Historia", "Utalii", "Maadili"]

    var body: some View {
        ZStack {
            Color(red: 0.06, green: 0.04, blue: 0.11).ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    HStack {
                        Text("✦ MAMU").font(.system(size: 24, weight: .bold, design: .rounded))
                        Spacer()
                        Text("MOVING WALLPAPERS").font(.caption2).tracking(1.5).foregroundStyle(.purple.opacity(0.9))
                    }
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Feel every moment.").font(.system(size: 34, weight: .medium, design: .serif))
                        Text("Mandhari hai za Afrika, zinazotembea badala ya kubaki picha tuli.")
                            .font(.subheadline).foregroundStyle(.white.opacity(0.7))
                    }
                    Group {
                        if let player {
                            VideoPlayer(player: player)
                                .frame(height: 440)
                                .clipShape(RoundedRectangle(cornerRadius: 28))
                        } else {
                            ZStack {
                                LinearGradient(colors: [.indigo, .purple, .orange.opacity(0.7)], startPoint: .topLeading, endPoint: .bottomTrailing)
                                VStack(spacing: 12) {
                                    Image(systemName: "play.circle.fill").font(.system(size: 48))
                                    Text("MAMU Motion Preview").font(.headline)
                                    Text("Video ya mandhari itaonekana baada ya catalogue na signed-media sync kuunganishwa.")
                                        .font(.caption).multilineTextAlignment(.center).padding(.horizontal)
                                }
                            }
                            .frame(height: 440)
                            .clipShape(RoundedRectangle(cornerRadius: 28))
                        }
                    }
                    Text("Chagua hisia au mkusanyiko").font(.headline)
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack {
                            ForEach(moods, id: \.self) { mood in
                                Button(mood) { selectedMood = mood }
                                    .buttonStyle(.borderedProminent)
                                    .tint(selectedMood == mood ? .purple : .gray.opacity(0.35))
                            }
                        }
                    }
                    Text("Smart Auto italinganisha mandhari na muda, hali ya hewa na eneo baada ya huduma za eneo kuunganishwa. iPhone itakuomba uthibitishe kuweka Live Photo kupitia mfumo wa iOS.")
                        .font(.caption).foregroundStyle(.white.opacity(0.65))
                }
                .padding(20)
            }
        }
        .onAppear(perform: loadBundledMotion)
    }

    private func loadBundledMotion() {
        guard let url = Bundle.main.url(forResource: "sample-motion", withExtension: "mp4") else { return }
        let item = AVPlayerItem(url: url)
        let newPlayer = AVPlayer(playerItem: item)
        newPlayer.isMuted = true
        newPlayer.actionAtItemEnd = .none
        NotificationCenter.default.addObserver(forName: .AVPlayerItemDidPlayToEndTime, object: item, queue: .main) { _ in
            item.seek(to: .zero)
            newPlayer.play()
        }
        player = newPlayer
        newPlayer.play()
    }
}
