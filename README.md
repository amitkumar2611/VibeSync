# VibeSync 2.0

**You capture the moment. We create the magic.**

VibeSync is an autonomous, on-device creative studio. Upload one photo, many
photos, a video or a mix; VibeSync analyses the content, chooses a creative
style, selects one of the bundled instrumentals, colour-corrects and frames each shot, edits
the sequence to the beat, renders a platform-ready Reel and checks the result
before offering it for download or sharing. The manual Reel Studio and the music
discovery workflow remain available for people who want more control.

The vanilla JavaScript, ONNX Runtime, PWA and Capacitor architecture is preserved.
No account, API key, media upload, cloud inference or backend database is
required. See [STATUS.md](STATUS.md) for implemented features, known limits and
remaining work.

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

## Create Automatically

The home page is the whole workflow: **Upload → Create automatically → Download
or share**.

1. Choose the destination (Instagram Reel by default) and optionally an occasion
   such as Family gathering or Wedding. Occasions are explicit choices; VibeSync
   never infers relationships or identities from faces.
2. Confirm that you have permission to edit and share the files and music. The
   confirmation lasts for the current session and gates every render.
3. Drop or choose up to 12 photos/videos (100 MB each, 300 MB combined). Analysis
   starts immediately: scene group, light, colour temperature, vividness,
   sharpness, camera movement, possible scene changes, a duplicate signature and
   a detail-weighted focus point for each file.
4. The Creative Engine runs the visible stages **Understanding your moments →
   Finding the perfect soundtrack → Enhancing your visuals → Creating your Reel →
   Final quality check**. It removes near-duplicate and unusable frames, ranks
   creative styles from the evidence, orders the story (or keeps upload
   order for documentary/family styles), chooses the length within the
   app's destination profile, selects a video segment around detected activity,
   applies bounded colour correction and whole-frame framing, picks a synthesized
   instrumental, selects the loudest music section starting on an estimated
   beat, normalises the music level, lowers it under original video sound, snaps
   cuts to beats where a usable estimate exists, renders in real time and runs
   twelve quality checks and advisories. Mandatory failures block delivery.
5. The **VibeSync Pick** is shown with its caption, hashtags, short multilingual
   alternatives, searchable commercial song suggestions (platform-only), a
   plain-language _Why this edit_ list and the full quality report. Play with
   sound, use the Soundtrack and Style shortcuts, download, share, save the
   cover, explicitly Save Project, or fine-tune the same project in the studio.
6. **Other versions** (Cinematic, Trending pace, Emotional, Minimal, Energetic)
   use genuinely different pacing, transitions, grading, length and music. Each
   is rendered on request. **Adjust and regenerate** changes the style, music
   (including your own audio file or a silent version), length, destination,
   aspect ratio, framing or occasion. The instrumental preview pauses the Reel,
   and vice versa. Changing only music retains the visual edit, duration and
   edited caption. Switching tabs retains the current unsaved result in memory.

Rendering is real time: a 15-second Reel takes about 15 seconds and the tab must
stay visible. If a check fails for clipping or dark frames, VibeSync corrects the
mix or exposure and renders once more before reporting the result. Failed outputs
are never presented as successful.

Automatic framing keeps the complete image visible over a softened copy of the
same image. Fill Frame is optional; its crop requires your review because there
is no face/subject detector. There is no facial retouching or default watermark.
No live trending feed exists; Trending Pace is a requested editing recipe.

## The Manual Studio

**Music** opens the song catalog. **Match media** (upload icon), the sample
buttons, and **Open studio** retain the media-matching and editing workflows:

1. Choose up to 12 photos/videos, including mixed media. Unsupported codecs produce
   a decode error.
2. Choose a mode and duration. **VibeSync Director** re-plans the timeline with the
   same engine as the automatic flow; Auto, Cinematic, Photo to Video, Memories,
   Template Studio and Beat Sync presets apply their own looks. Video clips never
   exceed their available footage.
3. Confirm your editing/export rights. Keep a recommended original instrumental
   or select local MP3, WAV, AAC, M4A, or another browser-decodable audio file.
   Music changes preserve the clip edits. Audio files are limited to 30 MB and
   10 minutes; start/end selection and looping determine the used portion.
4. Drag clips, use the move buttons, trim/split/duplicate/delete, and add captions.
   **Advanced** exposes whole-frame/fill framing, crop positioning, rotation,
   colour, resolution, and quality.
   The timeline includes actual media thumbnails and soundtrack amplitudes.
5. Preview, pause, seek, compare the original, or use full screen and safe-area
   guides. Adjust music and original video audio independently. Beat Sync uses
   an estimated BPM/offset, not exact professional beat tracking.
6. Export in the foreground. MP4 H.264/AAC is preferred when the browser advertises
   it; WebM remains available where supported. Choose 720p, 1080p, or 4K UHD and 24/30/60 FPS.
   Actual cadence depends on the device. Exports run in real time, up to 180 seconds,
   with progress, remaining time, cancellation, and size limits.
7. Review the playable exported file. Download, save through the native bridge,
   or open the system share sheet. Copy/edit the post caption separately and
   confirm your audience in the destination app. No social post is automatic.

The renderer is shared between preview, automatic creation and export. Completed
exports are checked for audio/video packets, duration, dimensions, and a decodable
picture before being offered. The native bridge accepts at most 128 MiB; browser
exports are bounded at 256 MiB. Shorter duration, 720p, or compact quality
reduces size.

## Music and Analysis

Open **Music** to browse without uploading anything. The local catalog contains
31 songs: **Indian** lists 21 songs across eight languages, **Bollywood** lists six
Hindi film songs, **Regional** lists 15 non-Hindi Indian-language songs, and
**All songs** includes English and instrumental entries. Bollywood includes
Ilahi, Kabira, Gallan Goodiyaan, Pehla Nasha, Yeh Dosti and Kun Faya Kun.

Search by title, artist, album, language, mood, Indian or Bollywood; the common
spelling Ballywood is also recognized. Language/collection/query filters survive
reload through the URL. **Choose for platform** remembers a catalog choice and
updates an existing Reel's platform-song suggestion without changing its audio.
The Reel screen also exposes these collections and **Show all matching songs**,
instead of limiting discovery to four mood matches.

This is a small curated metadata catalog, not a streaming catalog, current chart
or proof that a track is available in a particular country/account. Official
Spotify, Apple Music and YouTube Music links are listening/search destinations.
Commercial recordings are not downloaded or embedded; use the destination's
authorized music library, the verified original instrumentals or Silent Version.

The local MobileNetV2 model groups ImageNet outputs and combines them with light,
colour, detail and sampled video movement. **Analysis evidence** on the Music page
and **Why this edit** on the result page show the basis of every decision. Possible
scene changes are sampling heuristics, not exact shot boundaries.

Automatic music selection scores five newly synthesized instrumentals against the chosen
style's moods and pace (and, with consent, your past choices). Commercial songs
from the multilingual catalog (Hindi, Telugu, Tamil, Kannada, Malayalam, Punjabi,
Bengali, Marathi, English and instrumental) are suggested as official service
search links only. Choose Song records a platform-only suggestion, not an embedded
commercial recording. Availability and permissions depend on the destination,
account and region. User-provided audio remains subject to your own permissions.

The bundled recordings are reproducibly synthesized by
[scripts/build-music.mjs](scripts/build-music.mjs), without imported recordings or
samples. [public/music/rights.json](public/music/rights.json) binds their hashes to
the synchronization and distribution terms in [MUSIC_LICENSING.md](MUSIC_LICENSING.md).
Runtime verification rejects altered audio or missing rights records and produces
a clearly labeled silent fallback. `npm run build:music` rebuilds the tracks with
FFmpeg; `npm run verify:music` verifies their provenance and permissions.
This is not Content ID, independent legal clearance or a guarantee against claims.

Selected source-video audio is decoded through Mediabunny and scheduled separately
in Web Audio, preserving it on Chromium and WebKit. Decoded original audio is
bounded at 96 MiB per edit. Unsupported codecs and decode failures report errors.
Video frames are decoded through the same library into pooled canvases; rendering
does not depend on hidden video elements obtaining autoplay permission.
Lowering music under original sound is a fixed level adjustment, not speech detection.

Media matching still offers Fit scores based on mood tags, pace and saved artists.
The Music toolbar retains Saved Songs, History, media matching and the manual studio.

## Local Drafts, Preferences and Privacy

Automatic creation keeps everything in memory: source files, the rendered file
and its preview URL are released when you start over, replace the media, regenerate
or close/reload the page. Switching app tabs preserves the current result.
Nothing is written to media storage unless you choose Save Project or open the
studio, which saves a local draft, or download/save the result yourself. Rendered frames are drawn
from scratch, so camera metadata such as GPS tags is not copied into exports.

**Remember my choices** is off by default. When enabled it stores only counts of
accepted/skipped styles, instrumentals, lengths, destinations and languages in
`localStorage` to bias future rankings; it never stores photos, videos, captions
or analysis. **Forget my preferences** or unticking the box deletes the record.
Corrupt records fail safely; removing consent in another tab is respected.

Studio edits and source bytes are saved automatically in local IndexedDB.
**Projects** reopens drafts after a reload and offers permanent deletion with
confirmation. The editor reports quota failures and warns before closing unsaved
edits.

An explicitly confirmed 30/90/365-day retention choice is applied when listing
projects. A freshness check prevents expiration from deleting a concurrently
updated draft. Cancelling the retention confirmation changes nothing.

Deleting a project removes its media, name, text, and thumbnail. A content-free
deletion marker prevents pending saves from restoring deleted material. Downloaded
files and Photos/Movies copies remain under your control. Remove media releases
the current selection but does not delete a saved draft.

This is device-local storage, not application-layer encrypted storage or cloud
backup. Browser eviction or clearing site data can remove drafts. Use device
access controls and disk encryption for sensitive content. Media is not uploaded,
used for training, or sent to analytics. Service links send only their song query.

## Destination Specifications

Automatic creation uses conservative app destination profiles (aspect ratio,
maximum and recommended length, 1080p, 30 FPS) for Instagram Reels/Stories/Posts,
Facebook Reels/Stories, WhatsApp Status, YouTube Shorts, Snapchat, TikTok and
LinkedIn. The quality report separates app caps from verified platform guidance.
On 2026-12-30, the official [YouTube Shorts guide](https://support.google.com/youtube/answer/15424877)
confirmed up to three minutes for square/vertical uploads; the official
[Instagram guide](https://help.instagram.com/1038071743007909) confirmed aspect
ratios from 1.91:1 to 9:16, minimum 720p and 30 FPS. Other account-specific limits
are not verified and are not presented as official maximums. There is no live
specification feed; the destination app remains the final authority. Update
`platforms` in [public/director.js](public/director.js) when a platform changes
its limits.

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
change. `published-web/` is an untouched historical snapshot, not current source;
it is excluded from new release archives. Core assets must download successfully
before a replacement worker activates. The standalone HTML includes the music
rights manifest and the compliance report.

## Test

Install FFmpeg/ffprobe on PATH for media verification: Homebrew's `ffmpeg` on
macOS, your distribution's package on Linux, or a trusted Windows FFmpeg build.
Review package-manager changes before approving installation.

```sh
npx playwright install chromium webkit
npm run verify
```

Individual commands are `npm run test:reel` (timeline and Creative Director unit
tests), `npm test`, `npm run test:studio`, `npm run test:mobile` and
`npm run test:offline`. Web tests use `CHROMIUM` when configured, then system
`/usr/bin/chromium` when present, otherwise Playwright's Chromium. Test servers
use isolated ports and fixture directories. Python is not required by these tests.

On Linux, MP4/AAC input tests require a browser build that includes those codecs.
The GitHub runner uses its installed Google Chrome through `CHROMIUM`; stripped
Chromium/headless-shell builds may expose WebCodecs but reject MP4 imports.
The tests do not skip those media formats. For a local Linux run, set
`CHROMIUM="$(command -v google-chrome)" npm run verify`.

```sh
# macOS/Linux: repeat the studio workflow with Safari's engine
BROWSER=webkit npm run test:studio

# Exercise a published candidate instead of the local web fixture
VIBESYNC_URL=https://your-host.example/VibeSync/ npm test
```

For PowerShell set `$env:BROWSER = "webkit"` before the command. The studio suite
covers the autonomous flow (curation of duplicate/dark files, explicit occasion,
real 1080p export verified with ffprobe, twelve quality checks, variants,
regeneration, preference consent, studio hand-off, accessibility at 1440 and
390 px), the 10-photo/2-video studio workflow, drafts, deletion races, storage
failures, model recovery, real exports, cancellation, and accessibility. The
mobile suite hands an automatically created file to the simulated native bridge.
Native bridge simulations and WebKit tests do not replace actual phone testing.

## Compliance and legal review

Before public commercial use, run:

```sh
npm run compliance
npm run compliance:gate
npm audit --omit=dev
```

The compliance command writes `compliance/components.json`,
`compliance/sbom.cdx.json`, and public copies for the in-app Compliance dashboard.
It also produces `compliance/release-gate.json`. The gate blocks critical/high
dependency findings and unresolved Restricted/Incompatible components.

See [PRIVACY_POLICY.md](PRIVACY_POLICY.md), [TERMS_OF_SERVICE.md](TERMS_OF_SERVICE.md),
[COPYRIGHT_POLICY.md](COPYRIGHT_POLICY.md), [MUSIC_LICENSING.md](MUSIC_LICENSING.md),
[SECURITY.md](SECURITY.md), [COMPLIANCE_REPORT.md](COMPLIANCE_REPORT.md),
[THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md), [NOTICE](NOTICE), and
[TRADEMARK_NOTES.md](TRADEMARK_NOTES.md).

The dashboard is an advisory inventory, not legal advice or a guarantee of
copyright compliance. Professional trademark, copyright, privacy and platform
reviews remain required before distribution.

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
  Media[Local photos and videos] --> Analysis[ONNX scene groups, light, colour,\nsharpness, motion, signature, focus]
  Analysis --> Director[Creative Director\nstyle ranking, curation, story order,\nlength, segments, grading, music, captions]
  Director --> Timeline[Versioned mixed-media timeline]
  Timeline --> Renderer[Canvas and Web Audio renderer]
  Renderer --> Sync[Beat estimate, music section,\nlevel normalisation, beat-snapped cuts]
  Sync --> Recorder[Real-time MediaRecorder export]
  Recorder --> QA[Quality review: container, frames,\nlevels, beats, destination rules, rights]
  QA -->|fail: clipping or dark frames| Director
  QA --> Delivery[Download, cover, native save or share sheet]
  Timeline <--> Studio[Manual Reel Studio and IndexedDB drafts]
  Director <--> Preferences[Opt-in local preference counts]
   Catalog[Curated song metadata] --> Library[Indian, Bollywood and regional browsing]
   Library --> Choice[Platform-only song selection]
   Choice -. Metadata only .-> Timeline
   Choice --> Links[Official service and destination music-library links]
```

| Module                                   | Role                                                                                                   |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| [public/vision.js](public/vision.js)     | On-device analysis: scene group, mood, pace, numeric metrics, duplicate signature, focus point.        |
| [public/director.js](public/director.js) | Pure, Node-testable Creative Director: styles, ranking, curation, planning, variants, QA, preferences. |
| [public/auto.js](public/auto.js)         | Autonomous pipeline UI: stages, music engineering, export, quality review, delivery, regeneration.     |
| [public/reel.js](public/reel.js)         | Timeline model shared by the director and the studio.                                                  |
| [public/studio.js](public/studio.js)     | Renderer, export validation and IndexedDB drafts.                                                      |
| [public/editor.js](public/editor.js)     | Manual Reel Studio, including the VibeSync Director mode.                                              |
| [public/catalog.js](public/catalog.js)   | Bundled instrumentals and the multilingual commercial catalog metadata.                                |

- [API.md](API.md): browser/native interfaces, the project schema and the IndexedDB schema.
- [STATUS.md](STATUS.md): implementation status, tests, limitations, operating costs and blockers.
- [MOBILE.md](MOBILE.md): native builds, installation, and device checks.
- [notices/](notices/): bundled third-party license notices.

Assets retain the original sources: ONNX Model Zoo MobileNetV2-7, pytorch/hub
ImageNet labels, ONNX Runtime Web 1.20.1, Lucide, Manrope, Instrument Serif,
and five original instrumentals. Studio dependencies are pinned and bundled by
[scripts/vendor.mjs](scripts/vendor.mjs), including their notices.

Sample Unsplash photo IDs: Sunset `1470252649378-9c29740c9fa8`, Peaks
`1464822759023-fed622ff2c3b`, Live `1470229722913-7c0e2dbbafd3`, Beach
`1507525428034-b723cf961d3e`, City `1477959858617-67f85cf4f1df`.
