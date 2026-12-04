# Phone & Tablet Install + Android APK Build Guide

**other half** works out of the box as an installable Progressive Web App (PWA) on Android phones, tablets, iPhones, and iPads—and can also be compiled into a standalone `.apk` file.

## Option 1: Instant Mobile / Tablet Install (No APK File Needed)
- **Android (Chrome / Edge / Samsung Internet)**: Open the app URL and tap **Install** in the top bar (or open **Settings → Install & APK → Install App**).
- **iPhone / iPad (Safari)**: Tap **Install** in the top bar (or Safari's **Share** button) and choose **Add to Home Screen**.

## Option 2: Build a Standalone Android `.apk` with Capacitor
1. Build the production web bundle:
   ```bash
   npm install
   npm run build
   ```
2. Install Capacitor Android tooling locally (one-time setup):
   ```bash
   npm install @capacitor/core @capacitor/cli @capacitor/android
   npx cap add android
   npx cap sync android
   ```
3. Build the debug or release `.apk`:
   ```bash
   cd android && ./gradlew assembleDebug
   ```
   The APK output is generated at `android/app/build/outputs/apk/debug/app-debug.apk`.
   (Make sure `AndroidManifest.xml` keeps `<uses-permission android:name="android.permission.CAMERA" />` for camera capture.)

## Option 3: Wrap Deployed HTTPS URL into an `.apk` with Bubblewrap (TWA)
```bash
npm i -g @bubblewrap/cli
bubblewrap init --manifest="https://your-deployed-domain.com/manifest.webmanifest"
bubblewrap build
```
This outputs a signed `app-release-signed.apk` directly from your live PWA manifest.
