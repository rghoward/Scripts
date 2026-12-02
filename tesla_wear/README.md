# Tesla Wear

Tesla Wear is a two-module Android project for a Wear OS Tesla companion.

Current scope: a native Kotlin/Compose Wear OS UI built entirely from mock
vehicle data, plus a small Flutter phone companion that previews the selected
vehicles and reserves authentication for the next phase.

## Modules

- `android/app`: Flutter's Android host for the companion app.
- `android/wear`: native Compose for Wear OS app. It is the primary product.
- `lib`: Flutter companion configuration UI.

The modules intentionally use the same application ID. That lets the next
phase add a private Wear OS Data Layer channel, with the phone holding Tesla
OAuth credentials and the watch receiving only a cached vehicle snapshot.

## Build the watch

```sh
cd android
GRADLE_USER_HOME="$PWD/.gradle-cache" ./gradlew :wear:assembleDebug
```

The APK is written to `build/wear/outputs/apk/debug/wear-debug.apk`.

## Current mock vehicles

- Model Y: 78%, parked and locked at Home.
- Model 3: 62%, charging, with climate active.

There are no Tesla credentials, OAuth calls, wake commands, or vehicle
commands in this build.
