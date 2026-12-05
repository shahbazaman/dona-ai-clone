package com.example.voiceinsights.sync

/** Pure helpers kept free of Android classes so they are unit-testable on the JVM. */
object AudioFilter {
    private val EXT = setOf("mp3", "wav", "m4a", "aac", "ogg", "flac", "amr", "3gp", "opus", "mp4")
    fun isAudio(name: String): Boolean = name.substringAfterLast('.', "").lowercase() in EXT
    fun mimeFor(name: String): String = when (name.substringAfterLast('.', "").lowercase()) {
        "mp3" -> "audio/mpeg"; "wav" -> "audio/wav"; "m4a", "mp4" -> "audio/mp4"; "aac" -> "audio/aac"
        "ogg", "opus" -> "audio/ogg"; "flac" -> "audio/flac"; "amr" -> "audio/amr"; "3gp" -> "audio/3gpp"
        else -> "application/octet-stream"
    }
    /** The server only accepts the formats in its allow-list; AMR/3GP/Opus would be rejected, so we skip them honestly. */
    val SERVER_SUPPORTED = setOf("mp3", "wav", "m4a", "aac", "ogg", "flac", "mp4")
    fun serverSupports(name: String) = name.substringAfterLast('.', "").lowercase() in SERVER_SUPPORTED
}

object Backoff {
    const val MAX_ATTEMPTS = 5
    fun shouldRetry(attempts: Int) = attempts < MAX_ATTEMPTS
}

/** Suggestions only. Folder names differ by manufacturer, Android version and dialer, so the user must always confirm. */
object ManufacturerHints {
    fun forManufacturer(manufacturer: String): String = when (manufacturer.lowercase()) {
        "samsung" -> "Samsung: enable Phone > Settings > Record calls. Recordings are usually in Internal storage > Recordings > Call (older: Call)."
        "xiaomi", "redmi", "poco" -> "Xiaomi/Redmi: Phone > Settings > Call recording. Look in MIUI/sound_recorder/call_rec or Recordings/Call."
        "vivo", "iqoo" -> "Vivo: recordings are usually in Record/Call or Recordings/Call. Some models hide call recording."
        "oppo", "realme" -> "Oppo/Realme: look in Music/Recordings/Call Recordings or Recordings/Call."
        "oneplus" -> "OnePlus: look in Recordings/Call Recordings or Music/Recordings/Call."
        else -> "Pick the folder where your phone app saves call recordings. If you cannot find one, your device may not record calls or may not expose them to apps; use the website's Upload page instead."
    }
}

fun humanSize(bytes: Long): String = when {
    bytes >= 1L shl 20 -> "%.1f MB".format(bytes / 1048576.0)
    bytes >= 1L shl 10 -> "%.0f KB".format(bytes / 1024.0)
    else -> "$bytes B"
}
