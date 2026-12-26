package np.kaamsathi.app.data.repository

import java.time.LocalDate
import java.time.LocalTime
import np.kaamsathi.app.data.remote.AvailabilityBody
import np.kaamsathi.app.data.remote.CustomerProfileBody
import np.kaamsathi.app.data.remote.KaamSathiApi
import np.kaamsathi.app.data.remote.StudentProfileBody
import np.kaamsathi.app.data.remote.UploadApi
import np.kaamsathi.app.data.remote.apiCall
import np.kaamsathi.app.data.remote.toDomain
import np.kaamsathi.app.data.remote.toPage
import np.kaamsathi.app.domain.model.CustomerProfile
import np.kaamsathi.app.domain.model.DocType
import np.kaamsathi.app.domain.model.UploadFile
import np.kaamsathi.app.domain.repository.KycRepository
import np.kaamsathi.app.domain.repository.NotificationRepository
import np.kaamsathi.app.domain.repository.ProfileRepository
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.toRequestBody

class ProfileRepositoryImpl(private val api: KaamSathiApi) : ProfileRepository {
    override suspend fun customer() = apiCall { api.customerProfile().toDomain() }

    override suspend fun saveCustomer(profile: CustomerProfile) = apiCall {
        val body = CustomerProfileBody(profile.defaultAddress, profile.defaultZoneId)
        api.saveCustomerProfile(body).toDomain()
    }

    override suspend fun student() = apiCall { api.studentProfile().toDomain() }

    override suspend fun saveStudent(
        dateOfBirth: LocalDate?,
        college: String,
        bio: String,
        skillIds: Set<Int>,
        zoneIds: Set<Int>,
        identityLocked: Boolean,
    ) = apiCall {
        val body = StudentProfileBody(
            bio = bio,
            skills = skillIds.toList(),
            zones = zoneIds.toList(),
            dateOfBirth = dateOfBirth?.toString()?.takeUnless { identityLocked },
            college = college.takeUnless { identityLocked },
        )
        api.saveStudentProfile(body).toDomain()
    }

    override suspend fun availability() = apiCall { api.availability().map { it.toDomain() } }

    override suspend fun addAvailability(weekday: Int, start: LocalTime, end: LocalTime) = apiCall {
        api.addAvailability(AvailabilityBody(weekday, start.toString(), end.toString())).toDomain()
    }

    override suspend fun deleteAvailability(id: Int) = apiCall { api.deleteAvailability(id) }
}

class KycRepositoryImpl(
    private val api: KaamSathiApi,
    private val uploadApi: UploadApi,
) : KycRepository {
    override suspend fun status() = apiCall { api.kycStatus().toDomain() }
    override suspend fun documents() = apiCall { api.kycDocuments().map { it.toDomain() } }

    /** The file goes up without its own name, which can hold personal details. */
    override suspend fun upload(type: DocType, file: UploadFile) = apiCall {
        uploadApi.uploadDocument(
            docType = MultipartBody.Part.createFormData("doc_type", type.wire),
            file = MultipartBody.Part.createFormData(
                "file",
                "upload",
                file.bytes.toRequestBody(file.mimeType.toMediaType()),
            ),
        ).toDomain()
    }

    override suspend fun delete(documentId: Int) = apiCall { api.deleteDocument(documentId) }
    override suspend fun submit() = apiCall { api.submitKyc().toDomain() }
}

class NotificationRepositoryImpl(private val api: KaamSathiApi) : NotificationRepository {
    override suspend fun notifications(page: Int) =
        apiCall { api.notifications(page).toPage { it.toDomain() } }

    override suspend fun markAllRead() = apiCall { api.markAllNotificationsRead() }
}
