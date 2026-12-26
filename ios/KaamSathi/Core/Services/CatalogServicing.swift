import Foundation

protocol CatalogServicing: Sendable {
    func services() async throws -> [CatalogService]
    func categories() async throws -> [ServiceCategory]
    func zones() async throws -> [Zone]
}

struct LiveCatalogService: CatalogServicing {
    let api: any APIRequesting

    func services() async throws -> [CatalogService] {
        let all = try await api.send(APIRequest<[CatalogService]>.get("catalog/services/"))
        return all.filter { $0.isActive != false }
    }

    func categories() async throws -> [ServiceCategory] {
        let all = try await api.send(APIRequest<[ServiceCategory]>.get("catalog/categories/"))
        return all.filter { $0.isActive != false }
    }

    func zones() async throws -> [Zone] {
        let all = try await api.send(APIRequest<[Zone]>.get("catalog/zones/"))
        return all.filter { $0.isActive != false }
    }
}
