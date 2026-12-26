# KaamSathi for Android

Native app for customers and students: Kotlin, Jetpack Compose, Material 3. Business accounts are
sent to the website. The API contract is in `../docs/openapi.yaml`, the visual system in
`../docs/DESIGN.md`.

## Build and run

You need JDK 21 or newer and an Android SDK with platform 36. Point to the SDK with `ANDROID_HOME`
or `sdk.dir` in `local.properties`, which is not committed.

```sh
./gradlew assembleDebug        # app/build/outputs/apk/debug/app-debug.apk
./gradlew testDebugUnitTest    # JVM tests, no device needed
./gradlew lintDebug
./gradlew assembleRelease -Pkaamsathi.apiUrl=https://your-host/api/v1/
```

The debug build talks to `http://10.0.2.2:8000/api/v1/`, which is port 8000 of the computer running
the emulator. On a real phone, run `adb reverse tcp:8000 tcp:8000` and change the debug address in
`app/build.gradle.kts` to `http://localhost:8000/api/v1/`.

The release build has no signing configuration, so its APK is unsigned. The default release address
does not exist on purpose: a release needs a real one through `-Pkaamsathi.apiUrl`, with HTTPS.

## Layout

Everything is in the `app` module under `np.kaamsathi.app`:

- `domain`: models, repository interfaces, and money, time and version rules. Plain Kotlin.
- `data`: Retrofit API, tokens, repository implementations, reading picked photos.
- `ui`: one package per area, each screen with its ViewModel.
- `di/AppContainer.kt`: builds the long-lived objects by hand.

Money arrives in paisa and is only formatted here. The app never works out a price. Times are always
shown in Nepal time, whatever the phone is set to.

## Security

- The access token stays in memory. The refresh token is encrypted with an AES-GCM key from the
  Android Keystore. Backup is off.
- The server revokes the session when a refresh token is used twice. `TokenManager` therefore allows
  one refresh at a time and stores the new token before anything uses it.
- The token is only added to requests for the API's own host.
- Release builds allow HTTPS only. Debug builds also allow plain HTTP to `10.0.2.2` and `localhost`.
- Sign-in and verification screens block screenshots and the app switcher preview.
- Picked photos come through the system pickers, so the app asks for no storage permission.
- There is no persistent cache of API data.

## Releases and crashes

R8 shrinks and renames the release code. Each release build writes
`app/build/outputs/mapping/release/mapping.txt`. Keep it with the release: without it, stack traces
cannot be read. An app bundle uploaded to Google Play already contains it, and crashes then show in
Play Console under Android vitals. The app contains no crash reporting SDK.

Raise `versionCode` and `versionName` for every release. When the API's `minimum_version` is higher
than `versionName`, the app shows only an update screen.
