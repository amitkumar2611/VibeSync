# VibeSync 2.0

**You capture the moment. AI creates the magic.**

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

The cinematic home pairs twelve locally bundled photographic scenes with seven
coordinated palettes, a clear upload action and real portrait-format Reel previews.
Scenes crossfade slowly; only one preview plays at once. **Sound off** is the
default. Enabling sound plays a verified original instrumental and a measured
audio waveform, never a commercial recording. **Pause background motion** freezes
the scenery and preview. Reduced-motion, data-saving and low-memory modes use a
static image instead; hidden pages and navigation stop optional playback.

**Try a Demo** runs the real on-device analysis/edit/render/quality pipeline for
the current scene. The result is labeled Demo Reel and starts muted unless sound
was explicitly enabled. The file still contains its verified soundtrack. The
layered home previews are pre-rendered examples from that same renderer, not
simulated processing progress or live generative video.

Photo source URLs, terms and hashes are in [public/home/sources.json](public/home/sources.json)
and [public/home/rights.json](public/home/rights.json). **Menu → Visual credits**
exposes those records. No people or brands shown endorse VibeSync. The complete
optional photo/preview set is about 10.8 MB; later scenes load as needed, and the
PWA caches visited assets. The standalone offline file embeds the entire set.
`npm run build:home` rebuilds compressed images/previews/icons;
`npm run verify:home` checks their recorded integrity without network access.

![Cinematic homepage on desktop](docs/screenshots/cinematic-home-desktop.png)

[Phone screenshot](docs/screenshots/cinematic-home-phone.png)

The home page is the whole workflow: **Upload → Create automatically → Download
or share**.

1. Choose **Upload Photos & Videos**, or drop up to 12 photos/videos (100 MB each,
   300 MB combined). The notice beside upload explains that choosing media
   confirms your permission to edit and share it. There is no later checkbox,
   Continue button, destination picker or mandatory setting in this journey.
2. VibeSync creates the video automatically. The real uploaded media appears
   during analysis, followed by the rendered canvas and six operation-backed
   stages: **Understanding your moments → Finding the perfect music → Enhancing
   your visuals → Creating your story → Adding cinematic touches → Final quality
   check**. Progress is based on finished operations and encoded timeline time,
   not a simulated countdown. Cancel remains available.
3. Watch the result, copy its caption/hashtags, then **Download** or **Share**.
   **Regenerate** creates another suitable version; **Create Another** releases
   the current media and returns to upload, with confirmation if unsaved versions
   would be lost. Nothing posts automatically.

**Customize (optional)** is closed by default and contains only Music (AI
Recommended), Creative Style (AI Recommended) and Duration (Automatic). Its music
library retains instrumental previews, custom licensed audio and platform-only
Indian/international song suggestions. **Details & extras** contains the quality
report, cover download, explicit Save Project and the existing studio. The menu
holds Music, Projects, Preferences, Compliance, installation and appearance.

Regeneration excludes recent relevant soundtracks and prior creative directions,
varies the story sequence and source-bounded highlights, and retains finished
versions and edited captions. Switch versions without rerendering. Up to four
versions are retained; new generation is blocked when that count or the 192 MiB
retained-output threshold is reached, rather than silently discarding an output.
Download and explicitly remove a version to continue. Cancellation/failure keeps
the selected previous result recoverable. Reloading or closing the page still
discards unsaved versions; the browser is asked to warn before leaving unsaved work.

## Navigation And Returning To Work

The visible **Back** control returns to the previous screen. Browser Back/Forward
and Android Back follow the same history; a direct link without an earlier app
screen returns Home. The VibeSync logo always opens the actual homepage, including
inside the editor and help dialogs. **Menu → Create** resumes the current creation;
it is deliberately different from Home.

Home and ordinary navigation retain uploaded media, analysis, music choices,
captions and completed versions in the current tab. **Return to your Reel** reopens
the retained result. Leaving analysis or rendering pauses creation; returning offers
**Continue creating**, retaining inputs and finished analysis. Interrupted rendering
restarts from the retained plan, not from a resumable encoder checkpoint. Completed
processing entries are replaced by their result so Back does not open a stale spinner.

The editor's **Back** saves the draft and returns to its originating screen, keeping
the automatic result intact. Forward restores the editor's timeline, selected clip,
playhead, controls and completed export. Up to four editor views are retained for
the current media selection. A failed save asks before discarding changes; declining
keeps the editor and its history entry open. Credits and install help also close
through Back or Escape without losing the underlying view.

Replacing unsaved work, removing it, or starting another Reel requires confirmation.
Normal Home/Back navigation does not. A browser reload or closed tab cannot retain
in-memory files; browser unload warnings are best-effort and may be suppressed by
the operating system. Save a project or download important results first. Projects
remain in the existing device-local database; no migration or reset is performed.
Expired temporary-view links recover to Home with a message, while catalog filters
remain reloadable in the URL. Private media and captions are never written into URLs.

Navigation screenshots: [phone catalog](docs/screenshots/navigation-music-phone.png),
[phone editor](docs/screenshots/navigation-editor-phone.png), and
[desktop projects](docs/screenshots/navigation-projects-desktop.png).

Default HD/Full HD rendering is real time: a 15-second Reel takes about 15 seconds and the tab must
stay visible; operating systems do not guarantee background MediaRecorder work.
Single photos normally use a six-second plan. A timing failure gets one HD retry;
clipping or dark-frame failures get one bounded correction. The same validation
still applies to the retry. Failed outputs are never presented as successful.
Audio is initialized from the upload/regenerate gesture; a browser-blocked resume
has a bounded, actionable error instead of an indefinite processing screen.

New automatic Reels fill the output frame. Crops are positioned around detected
faces where possible; a whole-image fallback is used if the detected faces cannot
fit together. Cropping can remove edge content and still needs review. Choose
whole-image framing in the manual studio when every edge matters. Existing exports
are unchanged and must be recreated to change their framing. The result player
matches the actual video aspect ratio and restores its cover after playback,
instead of leaving the dark fade-out visible. Whole-image fallback styles can
use a subtle two-layer parallax effect, not generated 3D depth. YuNet does not
identify people; there is no facial reshaping or default watermark.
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
   Actual support depends on the device. Supported 4K exports use explicit frame
   timestamps and offline audio mixing so slow rendering does not lose frames or
   truncate the picture relative to audio. Codec capability is checked; MP4/AAC
   is preferred, with WebM/Opus available. Devices without these encoding APIs
   retain the real-time path and must still pass validation. Encoding 4K may take
   longer than playback. Exports support up to 180 seconds,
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
The selected-song panel now provides the next action:

1. **Prepare for platform song** makes a silent version while preserving the
   current visual edit and original version. Without media, **Upload media for
   this song** starts that flow directly.
2. **Copy song name**, download/share the silent Reel, then add the song from
   the destination app's licensed library. Availability depends on the account
   and region; VibeSync cannot attach a commercial recording through a search link.
3. **Use licensed recording** imports an audio file you have permission to embed.
   This produces an audible version using that file, not a downloaded catalog recording.

The Reel screen also exposes these collections and **Show all matching songs**,
instead of limiting discovery to four mood matches.

This is a small curated metadata catalog, not a streaming catalog, current chart
or proof that a track is available in a particular country/account. Official
Spotify, Apple Music and YouTube Music links are listening/search destinations.
Catalog recordings are not downloaded or embedded automatically; use the destination's
authorized music library, the verified original instrumentals or Silent Version.

The local MobileNetV2 model groups ImageNet outputs and combines them with light,
colour, detail and sampled video movement. A pinned, hash-checked YuNet model adds
probable portrait/group cues; it does not infer identities or relationships.
OpenCV runs in a dedicated on-device worker and provides face-protected median/unsharp cleanup and conservative global
translation stabilization for selected video segments up to eight seconds.
Stabilization requires coherent feature tracks and measurable jitter; low-confidence
motion, scene cuts and already-smooth pans are left unchanged. Corrections are
bounded to the whole-frame margin, without warping or cropping subjects.
**Analysis evidence** on the Music page
and **Why this edit** on the result page show the basis of every decision. Possible
scene changes are sampling heuristics, not exact shot boundaries.

Automatic music selection scores twenty original synthesized instrumentals against
the style's moods and pace. Indian region-inspired and international arrangements
include keys, plucks, flute-like tones, pads and percussion. These are original
programmatic compositions, not covers or a generative-music model. Browser language
and explicit language choices can guide ranking; opt-in learned preferences provide
a bounded bias. A short in-memory recent-track list avoids repeat selections
without storing media or tracking the user across sessions. Commercial songs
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
Automatic mixes include gentle low-frequency rumble filtering and a dynamics
limiter. Lowering music under original sound is a fixed level adjustment, not
speech detection or general speech denoising. Final QA measures encoded audio
when decoding is supported, checks audio/video start and end alignment, compares
source/output motion for sampled video segments, and checks black frames and
container completeness. Sampling is not exhaustive perceptual certification.

Media matching still offers Fit scores based on mood tags, pace and saved artists.
The Music toolbar retains Saved Songs, History, media matching and the manual studio.

## Local Drafts, Preferences and Privacy

Automatic creation keeps everything in memory: source files, the rendered file
and retained versions are released when you Create Another, replace the media,
remove a version or close/reload the page. Regeneration and app-tab navigation
retain existing results. Photos larger than 2048 pixels use bounded working
proxies; the original file remains available for an explicit draft save. Temporary
proxies, canvas buffers, audio contexts and decoders are released when no longer needed.
Nothing is written to media storage unless you choose Save Project or open the
studio, which saves a local draft, or download/save the result yourself. Rendered frames are drawn
from scratch, so camera metadata such as GPS tags is not copied into exports.

**Menu → Preferences → Remember my creative choices** is off by default. When enabled it stores only counts of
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
390 px), first-time single/multiple-photo/video/mixed uploads with no extra input,
version retention and limits, the 10-photo/2-video studio workflow, drafts, deletion races, storage
failures, model recovery, real exports, cancellation, and accessibility. The
mobile suite hands an automatically created file to the simulated native bridge.
Native bridge simulations and WebKit tests do not replace actual phone testing.

`STUDIO_CHECK=home` covers all twelve previews, opt-in audio, actual demo creation,
reduced motion and data-saving behavior, navigation cleanup, optional-media failure,
visual credits and five phone/tablet/desktop viewport sizes. The local static server
implements bounded byte-range responses required by Safari's video player.

Focused studio runs use `STUDIO_CHECK=permission`, `enhancement`, `journeys`,
`quality`, `audio`, `catalog`, `creation` or `manual`; `STUDIO_WIDTH=390` narrows
the manual viewport. The complete suite has a twelve-minute watchdog. Enhancement
tests use a public-domain NASA portrait and deterministic synthetic video/audio,
with actual encoded-file decoding, not customer media.

`STUDIO_CHECK=navigation` covers Home/logo/Back/Forward, paused analysis, regeneration,
editor save failure, byte-identical restored exports, captions, catalog filters,
dialogs, deep links, reloads, delayed project loads and accessibility. Editor headers
are checked at 320, 390, 768, 1024 and 1440 px. Native bridge and standalone offline
tests cover the same navigation controller.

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
   Home[Cinematic home\nlocal previews and opt-in sound] --> Media
   Home -->|Try a Demo| Analysis
   Media[One local upload] --> Analysis[MobileNet and YuNet\nscene estimates, probable faces, light, motion]
  Analysis --> Director[Creative Director\nstyle ranking, curation, story order,\nlength, segments, grading, music, captions]
  Director --> Timeline[Versioned mixed-media timeline]
   Timeline --> Enhancement[OpenCV cleanup and bounded stabilization\nwhole-frame preservation]
   Enhancement --> Renderer[Canvas and Web Audio renderer]
  Renderer --> Sync[Beat estimate, music section,\nlevel normalisation, beat-snapped cuts]
  Sync --> Recorder[Real-time MediaRecorder export]
   Recorder --> QA[Encoded audio, motion, frames, timing,\ncontainer, destination and rights checks]
   QA -->|one bounded correction| Timeline
   QA --> Versions[Retained in-memory versions]
   Versions --> Delivery[Download or user-initiated share]
   Versions -->|Regenerate| Director
  Timeline <--> Studio[Manual Reel Studio and IndexedDB drafts]
  Director <--> Preferences[Opt-in local preference counts]
   Catalog[Curated song metadata] --> Library[Indian, Bollywood and regional browsing]
   Library --> Choice[Platform-only song selection]
   Choice -. Metadata only .-> Timeline
   Choice --> Links[Official service and destination music-library links]
```

| Module                                       | Role                                                                                                                 |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| [public/vision.js](public/vision.js)         | On-device analysis: scene group, mood, pace, numeric metrics, duplicate signature, focus point.                      |
| [public/home.js](public/home.js)             | Cinematic scene lifecycle, local preview playback, opt-in sound, accessibility/power controls and live-demo handoff. |
| [public/navigation.js](public/navigation.js) | Hash/history routing, Back/Forward, guarded editor exits, dialogs and bounded view snapshots.                        |
| [public/enhance.js](public/enhance.js)       | Integrity-checked YuNet inference, protected photo cleanup and robust translation estimation.                        |
| [public/director.js](public/director.js)     | Pure, Node-testable Creative Director: styles, ranking, curation, planning, variants, QA, preferences.               |
| [public/auto.js](public/auto.js)             | Autonomous pipeline UI: stages, music engineering, export, quality review, delivery, regeneration.                   |
| [public/reel.js](public/reel.js)             | Timeline model shared by the director and the studio.                                                                |
| [public/studio.js](public/studio.js)         | Renderer, export validation and IndexedDB drafts.                                                                    |
| [public/editor.js](public/editor.js)         | Manual Reel Studio, including the VibeSync Director mode.                                                            |
| [public/catalog.js](public/catalog.js)       | Bundled instrumentals and the multilingual commercial catalog metadata.                                              |

- [API.md](API.md): browser/native interfaces, the project schema and the IndexedDB schema.
- [STATUS.md](STATUS.md): implementation status, tests, limitations, operating costs and blockers.
- [MOBILE.md](MOBILE.md): native builds, installation, and device checks.
- [notices/](notices/): bundled third-party license notices.

Assets retain the original sources: ONNX Model Zoo MobileNetV2-7, pytorch/hub
ImageNet labels, ONNX Runtime Web 1.20.1, Lucide, Manrope, Instrument Serif,
and twenty original instrumentals. YuNet 2026may is pinned to OpenCV Zoo revision
`eb9f4f2d4b79b58e5513b5d25d5f0243a8357bf4`, with its MIT notice in
[notices/yunet](notices/yunet). The model SHA-256 is
`ebafce4e3c118d6554634be5c27ab333b4c047a9a8c3faf1d7cf93101c22f0f0`.
OpenCV 5.0.0-release.1 is byte-matched to its pinned npm package.
Studio dependencies are pinned and bundled by
[scripts/vendor.mjs](scripts/vendor.mjs), including their notices.

Sample Unsplash photo IDs: Sunset `1470252649378-9c29740c9fa8`, Peaks
`1464822759023-fed622ff2c3b`, Live `1470229722913-7c0e2dbbafd3`, Beach
`1507525428034-b723cf961d3e`, City `1477959858617-67f85cf4f1df`.
