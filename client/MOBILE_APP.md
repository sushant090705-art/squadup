# SquadUp Android app

The Android app is a Capacitor shell that opens the live site
(`https://squadup-pied.vercel.app`, set in `capacitor.config.json`).
Every website deploy shows up in the app right away; you only rebuild the
app when the icon, name, splash or native settings change.

- App name: **SquadUp**, package id: `com.squadup.esports`
- Icon and splash sources: `assets/` (made from `assets/logo-source.jpg`)
- Android project: `android/`

## Rebuild the app

Needs Android Studio (its bundled JDK and the Android SDK).

```powershell
npm run android:sync
cd android
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
.\gradlew assembleRelease bundleRelease
```

- APK (install or share directly): `android/app/build/outputs/apk/release/app-release.apk`
- AAB (upload to Google Play): `android/app/build/outputs/bundle/release/app-release.aab`

Before each Play Store update, raise `versionCode` (and `versionName`) in
`android/app/build.gradle`.

## Signing key

Release builds are signed with `android/app/squadup-release.jks`; its
passwords are in `android/keystore.properties`. Both are git-ignored.
Back them up somewhere safe: without this key you cannot publish updates
to the same app.
