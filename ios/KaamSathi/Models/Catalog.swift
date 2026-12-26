import Foundation

struct Zone: Decodable, Sendable, Hashable, Identifiable {
    let id: Int
    let name: String
    let isActive: Bool?
}

struct ServiceCategory: Decodable, Sendable, Hashable, Identifiable {
    let id: Int
    let name: String
    let isActive: Bool?
}

struct CatalogService: Decodable, Sendable, Hashable, Identifiable {
    let id: Int
    let category: Int
    let categoryName: String
    let name: String
    let description: String?
    let hourlyRatePaisa: Int
    let minDurationMinutes: Int?
    let isHomeVisit: Bool?
    let isActive: Bool?
}
