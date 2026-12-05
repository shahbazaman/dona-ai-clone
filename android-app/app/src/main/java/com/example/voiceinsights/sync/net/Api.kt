package com.example.voiceinsights.sync.net

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import com.jakewharton.retrofit2.converter.kotlinx.serialization.asConverterFactory
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import retrofit2.Response
import retrofit2.Retrofit
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.POST
import java.util.concurrent.TimeUnit

@Serializable data class Envelope<T>(val success: Boolean, val data: T? = null, val error: ErrorBody? = null)
@Serializable data class ErrorBody(val code: String? = null, val message: String? = null)
@Serializable data class LoginReq(val email: String, val password: String)
@Serializable data class LoginRes(val accessToken: String)
@Serializable data class RegisterDeviceReq(val deviceName: String, val manufacturer: String?, val androidVersion: String?, val licenceCode: String? = null)
@Serializable data class RegisterDeviceRes(val deviceId: String, val deviceToken: String)
@Serializable data class SyncInitReq(val filename: String, val mimeType: String, val fileSize: Long, val checksum: String, val duration: Double? = null, val callDate: String? = null, val consentConfirmed: Boolean = true)
@Serializable data class UploadTarget(val url: String, val method: String = "PUT", val headers: Map<String, String> = emptyMap())
@Serializable data class SyncInitRes(val recordingId: String, val upload: UploadTarget)
@Serializable data class CompleteReq(val recordingId: String)
@Serializable data class CompleteRes(val recordingId: String, val status: String)
@Serializable data class MeRes(val deviceId: String)

interface Api {
    @POST("api/auth/login") suspend fun login(@Body b: LoginReq): Response<Envelope<LoginRes>>
    @POST("api/devices/register") suspend fun registerDevice(@Header("Authorization") bearer: String, @Body b: RegisterDeviceReq): Response<Envelope<RegisterDeviceRes>>
    @GET("api/mobile/me") suspend fun me(@Header("Authorization") device: String): Response<Envelope<MeRes>>
    @POST("api/mobile/sync/init") suspend fun init(@Header("Authorization") device: String, @Body b: SyncInitReq): Response<Envelope<SyncInitRes>>
    @POST("api/mobile/sync/complete") suspend fun complete(@Header("Authorization") device: String, @Body b: CompleteReq): Response<Envelope<CompleteRes>>
}

object Net {
    val json = Json { ignoreUnknownKeys = true; explicitNulls = false }
    /** Standard platform TLS validation only: no custom TrustManager, no hostname-verifier overrides, HTTPS enforced. */
    val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS).readTimeout(60, TimeUnit.SECONDS).writeTimeout(10, TimeUnit.MINUTES).build()

    fun requireHttps(url: String): String {
        require(url.startsWith("https://")) { "The server address must start with https://" }
        return url.trimEnd('/') + "/"
    }
    fun api(baseUrl: String): Api = Retrofit.Builder().baseUrl(requireHttps(baseUrl)).client(client)
        .addConverterFactory(json.asConverterFactory("application/json".toMediaType())).build().create(Api::class.java)
    /** The server answers 409 with the existing recording id when the same audio was already uploaded. */
    fun duplicateId(body: String?): String? = runCatching {
        json.parseToJsonElement(body ?: "").jsonObject["error"]?.jsonObject?.get("details")?.jsonObject?.get("recordingId")?.jsonPrimitive?.content
    }.getOrNull()
    fun errorMessage(body: String?): String? = runCatching { json.decodeFromString<Envelope<kotlinx.serialization.json.JsonElement>>(body ?: "").error?.message }.getOrNull()
}
