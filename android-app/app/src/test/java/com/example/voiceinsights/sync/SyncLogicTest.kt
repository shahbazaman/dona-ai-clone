package com.example.voiceinsights.sync

import com.example.voiceinsights.sync.net.Net
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.Assert.*
import org.junit.Test

class SyncLogicTest {
    @Test fun detectsAudioFilesCaseInsensitively() {
        assertTrue(AudioFilter.isAudio("Call_2026.M4A")); assertTrue(AudioFilter.isAudio("a.mp3"))
        assertFalse(AudioFilter.isAudio("notes.txt")); assertFalse(AudioFilter.isAudio("noextension")); assertFalse(AudioFilter.isAudio("evil.mp3.exe"))
    }
    @Test fun skipsFormatsTheServerRejects() {
        assertTrue(AudioFilter.serverSupports("x.wav")); assertFalse(AudioFilter.serverSupports("x.amr")); assertFalse(AudioFilter.serverSupports("x.3gp"))
    }
    @Test fun retryLimitStopsAfterFiveAttempts() { assertTrue(Backoff.shouldRetry(4)); assertFalse(Backoff.shouldRetry(5)) }
    @Test fun manufacturerHintsNeverPromiseAccess() {
        listOf("samsung", "Xiaomi", "vivo", "OPPO", "realme", "OnePlus", "Google").forEach { assertTrue(ManufacturerHints.forManufacturer(it).isNotBlank()) }
        assertTrue(ManufacturerHints.forManufacturer("Pixel").contains("website"))
    }
    @Test fun refusesPlainHttpServers() {
        assertThrows(IllegalArgumentException::class.java) { Net.requireHttps("http://example.com") }
        assertEquals("https://example.com/", Net.requireHttps("https://example.com//"))
    }
    @Test fun readsDuplicateRecordingIdFromServerError() {
        val body = """{"success":false,"error":{"code":"conflict","message":"dup","details":{"recordingId":"abc123"}}}"""
        assertEquals("abc123", Net.duplicateId(body)); assertNull(Net.duplicateId("garbage"))
        assertEquals("dup", Net.errorMessage(body))
    }
    @Test fun humanSizeFormats() { assertEquals("2.0 MB", humanSize(2 * 1048576L)); assertEquals("512 B", humanSize(512)) }
    @Test fun apiSendsDeviceAuthHeaderAndParsesEnvelope() {
        MockWebServer().use { s ->
            s.enqueue(MockResponse().setBody("""{"success":true,"data":{"deviceId":"d1"}}"""))
            val api = retrofit2.Retrofit.Builder().baseUrl(s.url("/")).client(Net.client)
                .addConverterFactory(com.jakewharton.retrofit2.converter.kotlinx.serialization.asConverterFactory("application/json".toMediaType(), Net.json)).build().create(com.example.voiceinsights.sync.net.Api::class.java)
            val r = kotlinx.coroutines.runBlocking { api.me("Device tok") }
            assertEquals("d1", r.body()?.data?.deviceId); assertEquals("Device tok", s.takeRequest().getHeader("Authorization"))
        }
    }
}
