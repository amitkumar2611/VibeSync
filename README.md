# VibeSync 2.0

**Every moment deserves a soundtrack.**

Phase 1 beta: on-device music matching and a mixed-photo/video Reel studio.
The existing vanilla JavaScript, ONNX Runtime, PWA, and Capacitor architecture is
preserved. No account, API key, media upload, cloud inference, or backend database
is required. See [STATUS.md](STATUS.md) for implemented features and remaining work.

## Quick Start

Install Node.js 22+ and npm; Node 24 LTS is recommended. From the extracted source
directory, these commands work in macOS/Linux terminals and Windows PowerShell:

```sh
npm ci
npm start
```

Open <http://127.0.0.1:8080>. Stop the server with Control+C. The development server
binds to loopback by default and must not be used as a public production server.
An optional root `.env` uses the settings in [.env.example](.env.example).

To choose another port without a configuration file:

```sh
# macOS or Linux
PORT=8081 npm start
```

```powershell
# Windows PowerShell
$env:PORT = "8081"
npm start
```

All browser runtime assets are already bundled. `npm run build:vendor` rebuilds
the pinned studio dependencies and their third-party notices after dependency
changes. No React/Next.js migration or cloud service is necessary for this phase.

## Create a Reel

1. Choose **Create Reel** and select up to 12 photos/videos, including mixed media.
   Each file may be up to 100 MB; the combined selection is capped at 300 MB. Use
   smaller media on phones. Unsupported codecs produce a decode error.
2. Choose a mode and duration. **Auto create** uses scene cues to order scenery,
   activity, and warm-light closing images. Cinematic and Memories apply editable
   motion/transition looks. Video clips never exceed their available footage.
3. Confirm your editing/export rights. Keep a recommended original instrumental
   or select local MP3, WAV, AAC, M4A, or another browser-decodable audio file.
   Music changes preserve the clip edits. Audio files are limited to 30 MB and
   10 minutes; start/end selection and looping determine the used portion.
4. Drag clips, use the move buttons, trim/split/duplicate/delete, and add captions.
   **Advanced** exposes crop positioning, rotation, colour, resolution, and quality.
   The timeline includes actual media thumbnails and soundtrack amplitudes.
5. Preview, pause, seek, compare the original, or use full screen and safe-area
   guides. Adjust music and original video audio independently. Beat Sync uses
   an estimated BPM/offset, not exact professional beat tracking.
6. Export in the foreground. MP4 H.264/AAC is preferred when the browser advertises
   it; WebM remains available where supported. Choose 720p/1080p and 24/30/60 FPS.
   Actual cadence depends on the device. Exports run in real time, up to 180 seconds,
   with progress, remaining time, cancellation, and size limits.
7. Review the playable exported file. Download, save through the native bridge,
   or open the system share sheet. Copy/edit the post caption separately and
   confirm your audience in the destination app. No social post is automatic.

The renderer is shared between preview and export. Completed exports are checked
for audio/video packets, duration, dimensions, and a decodable picture before
being offered. The native bridge accepts at most 128 MiB; browser exports are
bounded at 256 MiB. Shorter duration, 720p, or compact quality reduces size.

## Music and Analysis

**Find music** retains the original discovery workflow. The local model groups
ImageNet outputs and combines them with light, colour, and sampled video movement.
Open **Analysis evidence** to inspect the basis of a suggestion. Possible scene
changes are sampling heuristics, not exact shot boundaries.

Family, friends, romance, weddings, and similar occasions are explicit user
choices. VibeSync does not infer people's identities or relationships. Model
failures fall back visibly to colour analysis, and later requests retry loading.

Search the actual catalog by title, artist, album, language, or mood. Ranking uses
mood tags, pace, and saved artists; Fit scores are not probabilities or trending
claims. Language/genre filters apply to the commercial suggestion list, not the
five bundled instrumentals. A selected track overrides automatic matching.

Commercial tracks are official service search links, not licensed export audio.
Add restricted commercial music inside the destination platform according to its
terms. Bundled music and your own files still require appropriate usage rights.

## Local Drafts and Privacy

Edits and source bytes are saved automatically in local IndexedDB. **Projects**
reopens drafts after a reload and offers permanent deletion with confirmation.
The editor reports quota failures and warns before closing unsaved edits.

Deleting a project removes its media, name, text, and thumbnail. A content-free
deletion marker prevents pending saves from restoring deleted material. Downloaded
files and Photos/Movies copies remain under your control. Remove media releases
the current selection but does not delete a saved draft.

This is device-local storage, not application-layer encrypted storage or cloud
backup. Browser eviction or clearing site data can remove drafts. Use device
access controls and disk encryption for sensitive content. Media is not uploaded,
used for training, or sent to analytics. Service links send only their song query.

## Editing Instructions

The studio assistant is a bounded command parser, not a connected LLM. It applies
real undoable edits for commands such as:

- `Create a 30-second cinematic reel`
- `Make this nostalgic`
- `Synchronize with the beats`
- `Keep the original voice and reduce background music volume`
- `Add caption "Summer memories"`
- `Use 16:9`
- `Undo`

Unsupported requests report that no edits were applied. Voice-over recording,
transcription, full conversational editing, provider music feeds, and direct
publishing are later-phase work, not simulated integrations.

## Offline and PWA

The PWA supports installation on HTTPS or localhost. On iPhone use Safari's
Share/Add to Home Screen; on Android use Chrome's Install app command. Keep the
first launch online until the model, runtime, samples, and music finish caching.

```sh
npm run offline
```

This creates a self-contained `offline/VibeSync.html` with the studio and assets.
Browser policies for file-origin IndexedDB and sharing vary. PWA or native
installation is preferred for persistent drafts on phones.

The existing repeat-navigation and redirected-cache fixes are preserved. Update
the asset list and cache version in [public/sw.js](public/sw.js) when web assets
change. `published-web/` is an untouched historical snapshot, not the V2 source.

## Test

Install FFmpeg/ffprobe on PATH for media verification: Homebrew's `ffmpeg` on
macOS, your distribution's package on Linux, or a trusted Windows FFmpeg build.
Review package-manager changes before approving installation.

```sh
npx playwright install chromium webkit
npm run verify
```

Individual commands are `npm run test:reel`, `npm test`, `npm run test:studio`, and
`npm run test:mobile`. Web tests use `CHROMIUM` when configured, then system
`/usr/bin/chromium` when present, otherwise Playwright's Chromium. Test servers
use isolated ports and fixture directories. Python is not required by these tests.

```sh
# macOS/Linux: repeat the studio workflow with Safari's engine
BROWSER=webkit npm run test:studio

# Exercise a published candidate instead of the local web fixture
VIBESYNC_URL=https://your-host.example/VibeSync/ npm test
```

For PowerShell set `$env:BROWSER = "webkit"` before the command. The studio suite
covers the 10-photo/2-video workflow, drafts, deletion races, storage failures,
model recovery, real exports, cancellation, and accessibility. Native bridge
simulations and WebKit tests do not replace actual phone testing.

## Package and Deploy

```sh
npm run mobile:sync
npm run check:ios
npm run package
```

`npm run package` writes integrity-checked source/web ZIPs, offline HTML, and a
manifest under `release/`. It includes a simulator ZIP only when a built iOS app
contains the exact current native web assets, and includes APK/AAB files only
when real matching builds exist. `-- --source-only` skips native artifact checks.
See [MOBILE.md](MOBILE.md) for SDK setup, signing, and the Android build blocker.

```sh
docker compose config
docker compose up --build -d
```

Compose serves nginx at <http://127.0.0.1:8080>, with a read-only filesystem,
temporary runtime directories, and a health check. Use HTTPS through a reverse
proxy for public hosting. The Docker build context includes only web assets,
license notices, and nginx configuration; no signing material or native build
outputs are sent to Docker. Container execution requires a running Docker daemon.

The [GitHub Pages site](https://amitkumar2611.github.io/VibeSync/) hosts the
VibeSync 2.0 Phase 1 beta. The Pages workflow deploys `public/` and `notices/`
from `main`; it does not host native binaries or upload personal media. The test
workflow runs regressions on pushes and pull requests. Native-build limitations
and deferred features remain documented in [STATUS.md](STATUS.md).

## Architecture and References

```mermaid
flowchart LR
  Media[Local photos and videos] --> Analysis[ONNX and visual cues]
  Analysis --> Music[Explainable local music ranking]
  Media --> Timeline[Versioned mixed-media timeline]
  Music --> Timeline
  Timeline <--> Drafts[Local IndexedDB drafts]
  Timeline --> Renderer[Canvas and Web Audio renderer]
  Renderer --> Preview[Interactive preview]
  Renderer --> Recorder[MediaRecorder]
  Recorder --> Validation[Container and decoded-frame validation]
  Validation --> Delivery[Download or native share sheet]
```

- [API.md](API.md): browser/native interfaces and the actual IndexedDB schema.
- [STATUS.md](STATUS.md): implementation status, tests, limitations, and blockers.
- [MOBILE.md](MOBILE.md): native builds, installation, and device checks.
- [notices/](notices/): bundled third-party license notices.

Assets retain the original sources: ONNX Model Zoo MobileNetV2-7, pytorch/hub
ImageNet labels, ONNX Runtime Web 1.20.1, Lucide, Manrope, Instrument Serif,
and five original instrumentals. Studio dependencies are pinned and bundled by
[scripts/vendor.mjs](scripts/vendor.mjs), including their notices.

Sample Unsplash photo IDs: Sunset `1470252649378-9c29740c9fa8`, Peaks
`1464822759023-fed622ff2c3b`, Live `1470229722913-7c0e2dbbafd3`, Beach
`1507525428034-b723cf961d3e`, City `1477959858617-67f85cf4f1df`.
