import Foundation
import Photos

enum LivePhotoLibraryWriter {
    enum SaveError: Error {
        case permissionDenied
        case missingLivePhotoPair
    }

    /// Saves a pre-paired Apple Live Photo. The still and video must already contain
    /// matching content identifiers and the required still-image-time metadata.
    static func save(photoURL: URL, pairedVideoURL: URL) async throws {
        guard FileManager.default.fileExists(atPath: photoURL.path),
              FileManager.default.fileExists(atPath: pairedVideoURL.path) else {
            throw SaveError.missingLivePhotoPair
        }

        let status = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
        guard status == .authorized || status == .limited else {
            throw SaveError.permissionDenied
        }

        try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Void, Error>) in
            PHPhotoLibrary.shared().performChanges {
                let request = PHAssetCreationRequest.forAsset()
                let options = PHAssetResourceCreationOptions()
                options.shouldMoveFile = false
                request.addResource(with: .photo, fileURL: photoURL, options: options)
                request.addResource(with: .pairedVideo, fileURL: pairedVideoURL, options: options)
            } completionHandler: { success, error in
                if success {
                    continuation.resume()
                } else {
                    continuation.resume(throwing: error ?? SaveError.missingLivePhotoPair)
                }
            }
        }
    }
}
