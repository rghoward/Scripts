# ClearHome

An original, minimal Android launcher built as a personal alternative to a conventional icon grid.

## Included in the first build

- Android Home/default-launcher integration
- Alphabetical list of installed launchable apps
- Instant search
- A–Z jump rail
- Long-press an app to add or remove it from Favorites
- Local-only favorites storage

## Install

Build the debug APK with:

```sh
./gradlew assembleDebug
```

Install `app/build/outputs/apk/debug/app-debug.apk` on your Android device. Open it once, then use Android's Home-app settings (usually **Settings → Apps → Default apps → Home app**) to select **ClearHome**. Your existing launcher remains available; switch back in the same setting at any time.

This project uses original code and artwork, and only public Android launcher/package APIs.
