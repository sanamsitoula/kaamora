package np.kaamsathi.app.data.remote

import okhttp3.MultipartBody
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.Multipart
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Part
import retrofit2.http.Path
import retrofit2.http.Query

/** Public calls: signing in, and what this server expects of the app. They run on a client that never sends or refreshes an access token. */
interface PublicApi {
    @GET("app-version/")
    suspend fun appVersion(@Query("platform") platform: String): AppVersionDto

    @POST("auth/otp/request/")
    suspend fun requestOtp(@Body body: OtpRequestBody): OtpRequestedDto

    @POST("auth/otp/verify/")
    suspend fun verifyOtp(@Body body: OtpVerifyBody): SessionDto

    @POST("auth/refresh/")
    suspend fun refresh(@Body body: RefreshBody): SessionDto

    @POST("auth/logout/")
    suspend fun logout(@Body body: RefreshBody)
}

interface KaamSathiApi {
    @GET("me/")
    suspend fun me(): UserDto

    @PATCH("me/")
    suspend fun updateMe(@Body body: NameBody): UserDto

    @POST("me/delete/")
    suspend fun deleteAccount(@Body body: DeleteAccountBody)

    @GET("catalog/services/")
    suspend fun services(): List<ServiceDto>

    @GET("catalog/categories/")
    suspend fun categories(): List<NamedDto>

    @GET("catalog/zones/")
    suspend fun zones(): List<NamedDto>

    @GET("bookings/")
    suspend fun bookings(
        @Query("page") page: Int,
        @Query("status") status: String?,
    ): PageDto<BookingDto>

    @GET("bookings/{id}/")
    suspend fun booking(@Path("id") id: Int): BookingDto

    @POST("bookings/quote/")
    suspend fun quote(@Body body: QuoteBody): QuoteDto

    @POST("bookings/")
    suspend fun createBooking(
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: BookingBody,
    ): BookingDto

    @POST("bookings/{id}/cancel/")
    suspend fun cancelBooking(@Path("id") id: Int, @Body body: NoteBody): BookingDto

    @POST("bookings/{id}/accept/")
    suspend fun acceptBooking(@Path("id") id: Int): BookingDto

    @POST("bookings/{id}/decline/")
    suspend fun declineBooking(@Path("id") id: Int, @Body body: NoteBody)

    @POST("bookings/{id}/check-in/")
    suspend fun checkInBooking(@Path("id") id: Int): BookingDto

    @POST("bookings/{id}/check-out/")
    suspend fun checkOutBooking(@Path("id") id: Int): BookingDto

    @POST("reviews/")
    suspend fun review(@Body body: ReviewBody)

    @GET("disputes/")
    suspend fun disputes(@Query("page_size") pageSize: Int): PageDto<DisputeDto>

    @POST("disputes/")
    suspend fun dispute(@Body body: DisputeBody): DisputeDto

    @GET("shifts/")
    suspend fun shifts(@Query("page") page: Int, @Query("zone") zone: Int?): PageDto<ShiftDto>

    @GET("shifts/{id}/")
    suspend fun shift(@Path("id") id: Int): ShiftDto

    @POST("shifts/{id}/apply/")
    suspend fun apply(@Path("id") id: Int): ApplicationDto

    @GET("applications/")
    suspend fun applications(@Query("page") page: Int): PageDto<ApplicationDto>

    @POST("applications/{id}/withdraw/")
    suspend fun withdraw(@Path("id") id: Int): ApplicationDto

    @POST("applications/{id}/check-in/")
    suspend fun checkInShift(@Path("id") id: Int): ApplicationDto

    @POST("applications/{id}/check-out/")
    suspend fun checkOutShift(@Path("id") id: Int): ApplicationDto

    @GET("payouts/")
    suspend fun payouts(@Query("page") page: Int): PageDto<PayoutDto>

    @GET("profiles/customer/")
    suspend fun customerProfile(): CustomerProfileDto

    @PATCH("profiles/customer/")
    suspend fun saveCustomerProfile(@Body body: CustomerProfileBody): CustomerProfileDto

    @GET("profiles/student/")
    suspend fun studentProfile(): StudentProfileDto

    @PATCH("profiles/student/")
    suspend fun saveStudentProfile(@Body body: StudentProfileBody): StudentProfileDto

    @GET("profiles/student/availability/")
    suspend fun availability(): List<AvailabilityDto>

    @POST("profiles/student/availability/")
    suspend fun addAvailability(@Body body: AvailabilityBody): AvailabilityDto

    @DELETE("profiles/student/availability/{id}/")
    suspend fun deleteAvailability(@Path("id") id: Int)

    @GET("kyc/status/")
    suspend fun kycStatus(): KycStatusDto

    @GET("kyc/documents/")
    suspend fun kycDocuments(): List<KycDocumentDto>

    @DELETE("kyc/documents/{id}/")
    suspend fun deleteDocument(@Path("id") id: Int)

    @POST("kyc/submit/")
    suspend fun submitKyc(): KycStatusDto

    @GET("notifications/")
    suspend fun notifications(@Query("page") page: Int): PageDto<NotificationDto>

    @POST("notifications/read-all/")
    suspend fun markAllNotificationsRead()
}

/** File uploads. They run on a client with longer time limits, for slow mobile connections. */
interface UploadApi {
    @Multipart
    @POST("kyc/documents/")
    suspend fun uploadDocument(
        @Part docType: MultipartBody.Part,
        @Part file: MultipartBody.Part,
    ): KycDocumentDto
}
