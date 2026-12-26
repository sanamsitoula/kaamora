import Foundation

/// A multipart body with text fields and a single file.
struct MultipartForm: Sendable {
    let boundary: String
    let data: Data

    init(
        fields: [String: String],
        fileField: String,
        document: PreparedDocument,
        boundary: String = "kaamsathi-" + UUID().uuidString
    ) {
        var body = Data()
        for name in fields.keys.sorted() {
            let value = fields[name] ?? ""
            body.append(Data("--\(boundary)\r\n".utf8))
            body.append(Data("Content-Disposition: form-data; name=\"\(name)\"\r\n\r\n".utf8))
            body.append(Data("\(value)\r\n".utf8))
        }
        let disposition = "Content-Disposition: form-data; name=\"\(fileField)\"; "
            + "filename=\"\(document.fileName)\"\r\n"
        body.append(Data("--\(boundary)\r\n".utf8))
        body.append(Data(disposition.utf8))
        body.append(Data("Content-Type: \(document.contentType)\r\n\r\n".utf8))
        body.append(document.data)
        body.append(Data("\r\n--\(boundary)--\r\n".utf8))
        self.boundary = boundary
        self.data = body
    }
}
