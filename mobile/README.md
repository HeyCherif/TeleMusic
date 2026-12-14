# TeleMusic Mobile — 0.2.0 development preview

Shared React/TypeScript and Capacitor 8.3.8 shell (Android and iOS).

## Build

From the repository root, install the main and core dependencies using their lockfiles. Then:

```sh
cd mobile
npm ci
npm run sync
npm run android
```

Android requires a compatible JDK/Android Studio and Android SDK platform 36. For iOS, run npm run sync and npm run ios on a Mac with supported Xcode, then configure signing for the device. Never commit signing keys, provisioning profiles, or private keystores.

## Current scope

Local file import, shared player/library UI, local lyrics, themes, language settings, bottom navigation and native artwork resources. The frontend build and isolated narrow-window import test pass. Winter Edition adds local seasonal controls and vertical and horizontal swipes on the mini-player track area and immersive artwork. Browser tests cover local WAV persistence across reload, playback and gestures. Native background playback and device testing remain pending.

Next: native audio/background playback and durable file storage, iOS WKWebView testing, Android physical device tests, mobile-specific service adapter for online metadata/lyrics and authorized imports, battery optimization. The Windows update bridge and Discord IPC are disabled in mobile builds.

## Windows mobile preview

Launch Lancer-TeleMusic-Mobile.cmd (project root or mobile directory). Build-Preview.ps1 compiles the isolated portrait WebView2 launcher. It uses a separate local profile and does not modify the Windows music library. This is a development preview, not an Android emulator or iOS simulator.

Build-Android.cmd checks JAVA_HOME and Android SDK 36, synchronizes the assets, and builds a debug APK when the toolchain is available. Background playback, native storage and device validation remain pending.
