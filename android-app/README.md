# Android companion app

Kotlin, Jetpack Compose, WorkManager, Room, Retrofit/OkHttp, Storage Access Framework, Android Keystore.

## Build
1. Install Android Studio (Ladybug or newer) with JDK 17.
2. **File → Open** → select the `android-app` folder. Let Gradle sync (it creates `gradlew` and the wrapper jar; this ZIP contains only the wrapper properties).
3. Run on a phone (Android 8.0+, API 26). The emulator cannot see your phone's call recordings.
4. Enter your server address (**https://** required), email and password. Choose the recordings folder.

> **Build status: unverified.** The project was written without access to the Android SDK. Dependency versions are pinned in `app/build.gradle.kts` and may need small updates on first sync.

## Tests
`./gradlew test` runs `SyncLogicTest` on the JVM. See `docs/ANDROID_SYNC.md` for what is and is not covered and for device-compatibility limits.

## Security notes
No Gemini key or server secret exists in this app. Tokens are encrypted with a Keystore key. Cloud backup is disabled. Release builds use R8 shrinking.
