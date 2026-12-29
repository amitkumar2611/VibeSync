# VibeSync Mobile 2.0 Beta

## Choose what to install

| Goal                        | Use                                                                                                                                                                             |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Try V2 on Android 10+       | Build the debug APK after installing/licensing the Android SDK. No V2 APK is provided while that prerequisite is blocked. Update Android System WebView/Chrome (108+ required). |
| Try the web app             | Open [VibeSync 2.0 beta](https://amitkumar2611.github.io/VibeSync/) over HTTPS, or serve the source locally.                                                                    |
| Run iPhone/iPad             | Build the Xcode project on a Mac; iOS/iPadOS 16.4+ required.                                                                                                                    |
| Prepare Google Play testing | Build the unsigned AAB, then sign with your own upload key. Nothing is uploaded automatically.                                                                                  |

Package version is `2.0.0-beta.1`; Android versionCode is 2. iOS marketing version
is 2.0.0 with build 2. The unsigned simulator build is not a device-installable IPA.

The APK uses Android's debug certificate and the package ID `app.vibesync.studio.test`. Keep it for testing. Production Android and iOS use the provisional identifier `app.vibesync.studio`. Check availability and ownership before you register it. Changing a store identifier after publication generally means creating a new listing. Debug, release and browser installations each have independent saved tracks and history.

## Try the Android APK

1. After building a real debug APK, transfer it to your test phone. Open it in Files and choose Install. Allow only the trusted file manager for this installation and turn that permission off afterwards. Follow managed-device restrictions.
2. Open VibeSync, choose Adventure, and select **Create Reel**. Confirm your rights, preview, then export a short edit. Keep the app visible during recording.
3. Use **Save to Movies** to write to Movies/VibeSync. **Share video** lets you select an installed app. For WhatsApp Status, select My Status if offered, or use Updates → Add status and choose your saved clip. Check audience, caption and destination before posting.
4. To remove the test app, uninstall it. Any exports you explicitly saved in Movies remain there.

With Android platform tools and USB debugging on a test device, run
`adb install -r android/app/build/outputs/apk/debug/app-debug.apk` from the source
root. A different debug certificate may require a separate device or uninstalling
an earlier test build after preserving its drafts. Uninstalling deletes app-local
drafts; exports explicitly saved to Movies remain there.

## Build iOS on your Mac

Install Xcode 26+ with iOS support and Node.js 22+ (24 LTS recommended). Complete
Xcode's first-launch setup. From the extracted source directory:

```bash
npm ci
npm run mobile:ios
```

The last command packages local assets, syncs Capacitor, and opens
`ios/App/App.xcodeproj`. Allow Swift Package Manager to resolve dependencies.
Select **App** and a simulator, then press Command+R. `npm run check:ios` builds
unsigned ARM64/x86_64 simulator targets. This was verified with Xcode 27; rebuild
after any web or native change before packaging.

To run on a connected iPhone, sign in to Xcode with your Apple account. Select the App target → Signing & Capabilities → Automatically manage signing → your team. Use an available bundle identifier. Select your phone, enable Developer Mode if prompted and press **⌘R**. A personal team can support local testing subject to Apple's provisioning limits. TestFlight and App Store distribution require the appropriate Apple Developer Program membership.

## Build Android locally

Install Node.js 22+, Android Studio (or official command-line tools), JDK 21,
Android SDK Platform 36, and build tools 35/36. Review and accept Google's SDK
licence yourself. Set `JAVA_HOME` to the JDK and `ANDROID_HOME` to your SDK.
The usual macOS SDK location is `$HOME/Library/Android/sdk`; Linux commonly uses
`$HOME/Android/Sdk`, and Windows commonly uses `%LOCALAPPDATA%\Android\Sdk`.
Run these from the source root:

```bash
npm ci
npm run mobile:android
```

Select the app module and run on a device/emulator. On macOS/Linux, `npm run apk`
and `npm run aab` build the debug APK and unsigned release bundle. On Windows:

```powershell
npm run mobile:sync
cd android
.\gradlew.bat :app:assembleDebug :app:bundleRelease
```

Outputs are under `android/app/build/outputs/`. After a device is connected,
run `./gradlew :app:connectedDebugAndroidTest` from `android/` (use
`.\gradlew.bat` on Windows). The existing instrumentation test checks startup,
sample inference, and invalid export rejection; it is not a full sharing test.

**Current build blocker:** the development machine has no Android SDK and explicit
SDK licence acceptance was not provided. The SDK was not silently installed or
licensed, and no APK/AAB has been fabricated. The source projects and commands
are ready for that prerequisite. See [STATUS.md](STATUS.md).

## How the projects fit together

The native shells use Capacitor 8 and the same local editor as the web app. There is no remote server URL in the package. The build script copies public assets, notices and the mobile adapter into generated www/. It omits the browser installation prompt and offline worker. The apps carry the model and five original instrumentals in the package. Run `npm run mobile:sync` after web edits. Generated output is replaced on sync.

- Android uses a Java plugin, MediaStore, and a FileProvider restricted to the temporary exports directory. Media3 attempts H.264/AAC conversion when the recorder emits WebM. If conversion fails, the original WebM stays available. Some apps only accept MP4.
- iOS uses a Swift plugin, the system share sheet, and Photos add-only authorization when saving. The available recording formats and file picker depend on WebKit and device support.
- The studio mixes music and original video audio with separate volume controls. Commercial suggestions remain listening links, not downloadable licensed soundtrack files.
- Drafts and media bytes are local to the app's WebView storage. Projects offers content deletion. Uninstalling or clearing app data removes drafts; it does not delete exports saved to Photos/Movies.
- Native transfer size is bounded at 128 MiB. Shorten the reel or choose 720p/compact quality for larger edits.
- Browser tests use Node, FFmpeg, and Playwright. `npm run test:mobile` simulates both native bridges; `BROWSER=webkit npm run test:studio` tests Safari's engine. Physical-device tests remain separate.

## Device Workflow Checklist

1. Select ten photos and two videos, choose Cinematic, and generate 30 seconds.
2. Reorder, trim, caption, replace music, preserve original audio, and preview.
3. Reload and reopen the saved draft. Delete a separate draft and verify its media is removed without affecting the first.
4. Export and play the saved file. Confirm picture, sound, duration, and destination import, without publishing publicly during a test.
5. Test Photos denial/retry, share cancellation, hardware Back, rotation, background interruption, and a low-storage condition.
6. Reopen in airplane mode and test bundled media/music. External listening links and actual social posting require internet access.

## Release checklist

1. Confirm the developer name, support contact, identifier availability, icon, privacy policy URL and distribution rights for the model, sample assets, fonts, music and third-party packages. Include applicable license notices. Review the store listing draft in mobile/STORE.md.
2. Test recent physical phones and tablets. Exercise airplane mode after installation, portrait and landscape, library selection, denied Photos access, custom audio, silent video, long and short exports, interrupted recording, hardware Back, share cancellation, and the actual social apps. Check the exported picture and audio together. Never promise platform acceptance based on a share sheet alone.
3. **Google Play** · For a new app, register the final application ID and configure Play App Signing. In Android Studio use Build → Generate Signed App Bundle or APK → Android App Bundle → release. Keep the upload keystore and passwords private and backed up. Alternatively, sign a copy of your locally built AAB using your registered upload key. Set UPLOAD_KEYSTORE and UPLOAD_ALIAS to your own values first.

```bash
jarsigner -keystore "$UPLOAD_KEYSTORE" -signedjar VibeSync-Signed.aab android/app/build/outputs/bundle/release/app-release.aab "$UPLOAD_ALIAS"
jarsigner -verify -verbose -certs VibeSync-Signed.aab
```

Upload only a genuinely built and signed bundle to Play Console internal testing.
Complete Data safety, content rating, audience, and testing requirements first.

For Apple, register the bundle ID in your team and create a matching App Store
Connect record. Archive and validate a device build in Xcode, then test through
TestFlight. Complete privacy, age rating, export compliance, support, and review
notes before submission. No store distribution or credentials are configured here.

Increment Android versionCode and iOS CURRENT_PROJECT_VERSION for subsequent
uploads. Keep signing material outside the project. Neither build script publishes
an app or uses store credentials.
