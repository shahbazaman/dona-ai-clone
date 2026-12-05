package com.example.voiceinsights.sync.data

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Stores secrets (device token) encrypted with an AES-256-GCM key that lives in the Android Keystore
 * (hardware-backed where available) and never leaves it. Nothing is written in plaintext.
 */
class SecureStore(context: Context) {
    private val prefs = context.getSharedPreferences("secure", Context.MODE_PRIVATE)

    private fun key(): SecretKey {
        val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (ks.getKey(ALIAS, null) as? SecretKey)?.let { return it }
        val gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        gen.init(KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build())
        return gen.generateKey()
    }

    fun put(name: String, value: String?) {
        if (value == null) { prefs.edit().remove(name).apply(); return }
        val c = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, key()) }
        val blob = c.iv + c.doFinal(value.toByteArray())
        prefs.edit().putString(name, Base64.encodeToString(blob, Base64.NO_WRAP)).apply()
    }

    fun get(name: String): String? = runCatching {
        val blob = Base64.decode(prefs.getString(name, null) ?: return null, Base64.NO_WRAP)
        val c = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, blob.copyOfRange(0, 12))) }
        String(c.doFinal(blob.copyOfRange(12, blob.size)))
    }.getOrNull()

    fun clear() = prefs.edit().clear().apply()
    private companion object { const val ALIAS = "voice_insights_device_key" }
}

/** Non-secret settings (server URL, chosen folder, pause switch). */
class Settings(context: Context) {
    private val p = context.getSharedPreferences("settings", Context.MODE_PRIVATE)
    var serverUrl: String get() = p.getString("server", "") ?: ""; set(v) = p.edit().putString("server", v.trim().trimEnd('/')).apply()
    var folderUri: String? get() = p.getString("folder", null); set(v) = p.edit().putString("folder", v).apply()
    var syncEnabled: Boolean get() = p.getBoolean("enabled", true); set(v) = p.edit().putBoolean("enabled", v).apply()
    var wifiOnly: Boolean get() = p.getBoolean("wifi_only", true); set(v) = p.edit().putBoolean("wifi_only", v).apply()
    /** Files modified before this time are ignored, so choosing a folder never silently uploads years of history. */
    var syncFromMs: Long get() = p.getLong("from", Long.MAX_VALUE); set(v) = p.edit().putLong("from", v).apply()
    var consentAccepted: Boolean get() = p.getBoolean("consent", false); set(v) = p.edit().putBoolean("consent", v).apply()
    var deviceId: String? get() = p.getString("device_id", null); set(v) = p.edit().putString("device_id", v).apply()
}
