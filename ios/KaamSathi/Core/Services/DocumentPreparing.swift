import CoreGraphics
import Foundation
import ImageIO
import UIKit

/// A file ready to upload: small enough and in a format the API accepts.
struct PreparedDocument: Equatable, Sendable {
    let data: Data
    let fileName: String
    let contentType: String
}

enum DocumentError: Error, Equatable {
    case unreadable
    case tooLarge

    var message: String {
        switch self {
        case .unreadable:
            return "This file could not be read. Choose a JPEG, PNG or HEIC photo."
        case .tooLarge:
            return "The file is larger than 5 MB. Choose a smaller one."
        }
    }
}

protocol DocumentPreparing: Sendable {
    func prepareImage(_ data: Data) async throws -> PreparedDocument
    func prepareFile(at url: URL) async throws -> PreparedDocument
}

/// Every picture is redrawn as JPEG, since the API takes only JPEG and PNG.
/// That also handles HEIC and drops location data before upload.
struct DocumentPreparer: DocumentPreparing {
    static let maximumBytes = 5 * 1024 * 1024
    private static let maximumSourceBytes = 50 * 1024 * 1024
    private static let maximumPixels = 2_400

    init() {}

    func prepareImage(_ data: Data) async throws -> PreparedDocument {
        try makeJPEG(from: data)
    }

    func prepareFile(at url: URL) async throws -> PreparedDocument {
        let hasAccess = url.startAccessingSecurityScopedResource()
        defer {
            if hasAccess {
                url.stopAccessingSecurityScopedResource()
            }
        }
        let values = try url.resourceValues(forKeys: [.fileSizeKey])
        if let size = values.fileSize, size > Self.maximumSourceBytes {
            throw DocumentError.tooLarge
        }
        let data = try Data(contentsOf: url)
        return try makeJPEG(from: data)
    }

    private func makeJPEG(from data: Data) throws -> PreparedDocument {
        guard let source = CGImageSourceCreateWithData(data as CFData, nil) else {
            throw DocumentError.unreadable
        }
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: Self.maximumPixels
        ]
        guard let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary)
        else {
            throw DocumentError.unreadable
        }
        guard let jpeg = UIImage(cgImage: image).jpegData(compressionQuality: 0.85) else {
            throw DocumentError.unreadable
        }
        guard jpeg.count <= Self.maximumBytes else {
            throw DocumentError.tooLarge
        }
        return PreparedDocument(data: jpeg, fileName: "document.jpg", contentType: "image/jpeg")
    }
}
