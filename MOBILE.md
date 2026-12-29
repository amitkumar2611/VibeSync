# VibeSync mobile · version 1.0, build 1

## Choose what to install

| Goal | Use |
|---|---|
| Try VibeSync on Android 10+ | VibeSync-Android-Test.apk. Use a current Android System WebView or Chrome (108+ required). |
| Try the app immediately on iPhone, iPad or computer | [Install the web app](https://vibesync-studio-72ka.caringperiwinkle8.chatgpt.site/) from Safari or Chrome. |
| Run the native iPhone or iPad app | Build the Xcode project on a Mac. Requires iOS or iPadOS 16.4+. |
| Prepare Google Play internal testing | VibeSync-Android-Unsigned.aab plus your upload key, or build a signed bundle from source. |

The APK uses Android's debug certificate and the package ID `app.vibesync.studio.test`. Keep it for testing. Production Android and iOS use the provisional identifier `app.vibesync.studio`. Check availability and ownership before you register it. Changing a store identifier after publication generally means creating a new listing. Debug, release and browser installations each have independent saved tracks and history.

## Try the Android APK

1. Download the APK on your test phone. Open it in Files and choose Install. If your device asks about installing from this source, allow only the trusted file manager for this installation and turn that permission off afterwards. Follow any managed-device restrictions.
2. Open VibeSync, choose Adventure, and listen to the instrumental. Tap **Sync your audio & share**. If you have rights to the selected assets, confirm, preview, then export a short edit. Keep the app visible during recording.
3. Use **Save to Movies** to write to Movies/VibeSync. **Share video** lets you select an installed app. For WhatsApp Status, select My Status if offered, or use Updates → Add status and choose your saved clip. Check audience, caption and destination before posting.
4. To remove the test app, uninstall it. Any exports you explicitly saved in Movies remain there.

With Android platform tools and USB debugging on a test device you can instead run `adb install -r VibeSync-Android-Test.apk`. A locally rebuilt debug APK may use a different test certificate. In that case use a separate device or uninstall the earlier test build after saving anything you need.

## Build iOS on your Mac

Install Xcode 26 or newer with iOS support and Node.js 22+ (24 recommended). Open Xcode once to finish setup. After downloading the mobile source ZIP, run in Terminal, using the actual extracted folder if your browser has already unzipped the archive.

```bash
cd ~/Downloads
unzip VibeSync-Complete-Source.zip
cd VibeSync-Complete-Source
npm ci
npm run mobile:ios
```

The last command packages local assets, syncs Capacitor, and opens `ios/App/App.xcodeproj`. Allow Swift Package Manager to resolve dependencies. Select **App** and an iPhone or iPad simulator, then press **⌘R**. To check compilation without a signing identity, use `npm run check:ios`.

To run on a connected iPhone, sign in to Xcode with your Apple account. Select the App target → Signing & Capabilities → Automatically manage signing → your team. Use an available bundle identifier. Select your phone, enable Developer Mode if prompted and press **⌘R**. A personal team can support local testing subject to Apple's provisioning limits. TestFlight and App Store distribution require the appropriate Apple Developer Program membership.

## Build Android locally

Install Node.js 22+, Android Studio, JDK 21, Android SDK Platform 36 and build tools 35/36. Set ANDROID_HOME to your SDK directory. On a Mac the common location is `$HOME/Library/Android/sdk`. Run these from the extracted source root.

```bash
npm ci
npm run mobile:android
```

Select the app module and run on a connected device or emulator. For command-line builds, `npm run apk` builds the debug APK and `npm run aab` builds the unsigned release bundle. Outputs are in `android/app/build/outputs/`. With a running test device, run `cd android && ./gradlew :app:connectedDebugAndroidTest` to exercise the native Android bridge and sample inference.

## How the projects fit together

The native shells use Capacitor 8 and the same local editor as the web app. There is no remote server URL in the package. The build script copies public assets, notices and the mobile adapter into generated www/. It omits the browser installation prompt and offline worker. The apps carry the model and five original instrumentals in the package. Run `npm run mobile:sync` after web edits. Generated output is replaced on sync.

- Android uses a Java plugin, MediaStore, and a FileProvider restricted to the temporary exports directory. Media3 attempts H.264/AAC conversion when the recorder emits WebM. If conversion fails, the original WebM stays available. Some apps only accept MP4.
- iOS uses a Swift plugin, the system share sheet, and Photos add-only authorization when saving. The available recording formats and file picker depend on WebKit and device support.
- The editor replaces original audio. A slideshow uses the selected photo's match. Commercial song suggestions are links. They are not available for automatic embedding. Only use audio and media you have permission to edit and share.
- Browser tests use `npm test` with Python, FFmpeg, and Chromium. `npm run test:mobile` simulates both native bridges in Chromium. Both use `/usr/bin/chromium` when present, otherwise the Playwright build; install it with `npx playwright install chromium` or set `CHROMIUM` to another binary. Device tests are separate.

## Release checklist

1. Confirm the developer name, support contact, identifier availability, icon, privacy policy URL and distribution rights for the model, sample assets, fonts, music and third-party packages. Include applicable license notices. Review the store listing draft in mobile/STORE.md.
2. Test recent physical phones and tablets. Exercise airplane mode after installation, portrait and landscape, library selection, denied Photos access, custom audio, silent video, long and short exports, interrupted recording, hardware Back, share cancellation, and the actual social apps. Check the exported picture and audio together. Never promise platform acceptance based on a share sheet alone.
3. **Google Play** · For a new app, register the final application ID and configure Play App Signing. In Android Studio use Build → Generate Signed App Bundle or APK → Android App Bundle → release. Keep the upload keystore and passwords private and backed up. Alternatively, if the provisional ID is final, sign a copy of the provided AAB locally using your registered upload key. Set UPLOAD_KEYSTORE and UPLOAD_ALIAS to your own values first.

```bash
jarsigner -keystore "$UPLOAD_KEYSTORE" -signedjar VibeSync-Signed.aab VibeSync-Android-Unsigned.aab "$UPLOAD_ALIAS"
jarsigner -verify -verbose -certs VibeSync-Signed.aab
```

4. Upload only the signed bundle to Play Console internal testing. Complete Data safety, content rating, audience and testing requirements before requesting production access.
5. **Apple** · Register the bundle ID in your team and create a matching App Store Connect record. In Xcode select the release team and Any iOS Device, then Product → Archive → Validate App → Distribute App → App Store Connect. Test through TestFlight. Complete privacy, age rating, export compliance, screenshots, support and review notes before submission.
6. Increment versionCode and CURRENT_PROJECT_VERSION for subsequent uploads. Keep signing material outside this project. Neither build script publishes an app or uses store credentials.
