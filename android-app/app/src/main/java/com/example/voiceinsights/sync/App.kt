package com.example.voiceinsights.sync

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import com.example.voiceinsights.sync.data.AppDb
import com.example.voiceinsights.sync.data.SecureStore
import com.example.voiceinsights.sync.data.Settings

class App : Application() {
    lateinit var secure: SecureStore; lateinit var settings: Settings; lateinit var db: AppDb
    override fun onCreate() {
        super.onCreate()
        secure = SecureStore(this); settings = Settings(this); db = AppDb.get(this)
        if (Build.VERSION.SDK_INT >= 26) getSystemService(NotificationManager::class.java)
            .createNotificationChannel(NotificationChannel(CHANNEL, "Sync problems", NotificationManager.IMPORTANCE_DEFAULT))
    }
    companion object { const val CHANNEL = "sync_problems" }
}
