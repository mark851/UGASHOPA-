# UGASHOPA Android Builds (`.apk` & `.aab`)

Both real, signed Android binaries have been compiled targeting **Android API 35 (`minSdk 24`, `targetSdk 35`)** with your custom **UGASHOPA** icon across all launcher densities (`mdpi`–`xxxhdpi`, legacy, round, and adaptive icons):

- **`src/ugashopa.apk`** — Signed APK (v2 & v3 schemes) ready to download and install directly on an Android phone for testing.
- **`src/ugashopa.aab`** — Signed Android App Bundle validated with `bundletool` for uploading to **Google Play Console**.

## App Metadata
- **App Name**: `UGASHOPA`
- **Package Name**: `com.ugashopa.marketplace`
- **Version**: `1.0.0` (`versionCode: 1`)
- **Features Included**: Bundled UGASHOPA storefront (instant load & offline-ready assets), live Firestore product/order sync when online, native WhatsApp/phone/link handoff for seller order confirmation, file picker support for Seller Center photo uploads, hardware Back button navigation, and custom UGASHOPA red status bar.

## Google Play Console & Future Updates Note
Both files were signed with a newly generated RSA 2048-bit release certificate (valid through 2054). When you create your listing on Google Play Console, enable **Play App Signing** — and if you ever need to sign future updates from your own machine, rebuild from the PWA URL via [PWABuilder](https://www.pwabuilder.com) or Bubblewrap using your own private upload keystore.
