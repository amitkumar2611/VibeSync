# VibeSync 2.0.0-beta.1 Status

VibeSync is now an autonomous, on-device Reel creator with the Phase 1 manual
studio retained underneath it. This is not a claim that the full product roadmap
or store release is complete. The web release is hosted on
[GitHub Pages](https://amitkumar2611.github.io/VibeSync/) through the existing
main-branch Deploy Website workflow. Native-build limitations
and deferred capabilities are tracked separately below.

## Navigation And State Preservation

The December 31 navigation update separates **Home** from **Resume/Create** and
adds visible Back controls to normal views, the editor and help dialogs. Browser
Back/Forward and Android Back use the same session history. No uploaded media,
private caption or project content is serialized into a URL.

Home retains the current media and result. Analysis/rendering pauses when leaving;
Continue retains inputs, source IDs, completed analyses and the current creative
plan. A new encoder run is required after interruption. Completed processing entries
are replaced by their result. Legacy music-match captions and choices are retained.
Saved-project reads are rejected if navigation changes before they complete.

Editor Back saves and returns to the originating screen instead of deleting the
automatic result. Forward restores the editor and completed export. Save failures
keep the editor open when discard is declined, including the correct history entry.
Create Another and media replacement warn only for unsaved work; ordinary Home and
Back do not. Browser unload protection is best-effort, not durable storage. Reloads
still require a saved project or downloaded file; temporary links recover gracefully.
The IndexedDB schema and existing saved projects are unchanged.

The complete `npm run verify` and full WebKit studio suite pass, including all
30 unit tests, PWA update/recovery, real automatic and 4K manual exports, offline
creation, and Android/iOS browser bridge simulations. Navigation checks cover
editor headers at 320/390/768/1024/1440 px, WCAG A/AA checks, actual exported-byte
preservation, declined loss prompts, dialogs, deep links and stale-load races.
Screenshots are retained under `docs/screenshots`. Hosted publication is verified
separately against the exact commit's Pages and Regression Tests runs.
Two older full-suite assertions expected destructive navigation and were updated
to explicitly confirm replacement and require preservation of the original Reel.
WebKit's metadata-only preload does not guarantee a decoded export preview; the
regression exercises real playback before checking its frame. Leaving the editor
explicitly pauses this preview. No encoder, media-format or quality assertion was
removed to qualify the navigation change.

## Cinematic Homepage

The December 31 redesign keeps one upload action and the existing creation
pipeline. It adds twelve locally bundled photographic scenes across seven
coordinated palettes, slow background crossfades, layered portrait previews,
a transparent header, updated PWA mark, an optional real-audio waveform and a
real **Try a Demo** handoff. Sound is off by default. Motion can be paused;
reduced-motion/data-saving/low-memory modes remain static and hidden pages stop
optional playback. No particles, flashing effects or artificial processing bars
are used. This is a deterministic, preference-aware presentation engine, not
emotion inference about a visitor or generative video.

Source/license URLs and SHA-256 records cover the twelve scenes and their
VibeSync-rendered preview files. The full optional visual set is about 10.8 MB;
the PWA precaches the opening scene and caches subsequent assets on demand.
The standalone offline build embeds all scenes. Credits remain available from
the compact menu. No image-provider calls occur while using the app.

Focused Chromium/WebKit checks cover all scene previews, real muted demo
creation, explicit sound, reduced motion, five viewport sizes, keyboard-accessible
controls, credits and optional-media failures. The static server now supplies
single byte ranges for Safari video playback, with existing path protections.
The complete `npm run verify` and full WebKit studio suite pass for this candidate,
including 30 unit tests, all twelve preview videos, real muted demo creation,
five accessible viewport sizes, hidden-tab cleanup, failed-media fallbacks,
framing/music workflows, 4K export, native bridge simulations and standalone
offline creation. Desktop and phone screenshots are retained under
`docs/screenshots`. Publication is checked against the exact commit's existing
Pages and Regression Tests workflows, not inferred from a successful push.

## Framing And Song Actions

December 31 local follow-up: the result player matches its encoded aspect ratio
and restores the cover after playback. New automatic edits use subject-aware
fill-frame crops, retaining the full image if detected faces cannot fit the crop.
Existing exports and explicitly whole-image projects are not silently rewritten.

Selecting a catalog song now exposes **Prepare for platform song**, **Use licensed
recording** and **Copy song name**. Preparation renders a silent version and keeps
the original; the selected commercial song is added in the destination's licensed
library. A licensed local recording can instead be embedded. Selection before
upload, picker cancellation, version retention and mobile layout are covered by
focused Chromium/WebKit tests. No commercial-audio download or platform posting
integration is claimed. The complete `npm run verify` and full WebKit studio
suite pass for this follow-up: 29 unit tests, actual filled portrait output,
crop-aware stabilization, video-aspect geometry, poster restoration, silent and
licensed-audio versions, cancellation, accessibility, offline creation and native
bridge simulations. These fixes are retained in the cinematic-home release
candidate; publication is verified through the exact revision's deployment run.

## One Upload Release

The primary experience is now **Upload Media → Automatic Processing → Download
or Share**. Upload acknowledges the adjacent media-rights notice; no subsequent
permission checkbox, music/style/duration selection or manual edit is required.
The home contains the brand, requested tagline, upload/drop target, demo and
privacy notice. Secondary features are in a compact menu. Results expose four
primary actions and three collapsed optional customization choices.

| Gap                            | Implemented correction                                                                                                         |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| Post-upload interruption       | Disclosed upload acknowledgement; direct automatic creation; manual/internal rights guard retained                             |
| Crowded interface              | Minimal home, actual-media processing preview, four result actions, collapsed Music/Style/Duration                             |
| Five repetitive soundtracks    | Twenty original sample-free instrumentals, relevant recent-track exclusion and language-aware ranking                          |
| Regeneration discarded output  | Up to four retained versions, explicit removal, 192 MiB threshold before further generation, cancellation/error recovery       |
| Limited portrait understanding | Pinned local YuNet probable-face detection, portrait/group composition cues, no identity or relationship inference             |
| Enhancement gaps               | Face-protected cleanup, bounded grading, two-layer photo parallax, conservative OpenCV translation stabilization               |
| Weak final measurements        | Encoded audio levels, audio/video packet timing, source/output motion comparison, existing black-frame/container/rights checks |
| Transient encoder failures     | One HD timing retry with unchanged validation; no failed file released                                                         |
| Oversized photo working sets   | 2048-pixel proxies retaining original files for explicit saves; released temporary URLs and canvases                           |
| Optional learning navigation   | Normal cancellation path, opt-in learning, retained result on return, explicit forgetting                                      |

No paid service, cloud storage, training pipeline or automatic publishing was added.
Music is generated programmatically, not by a generative music model. Commercial
Indian/international songs remain searchable metadata and official service links;
they are never silently embedded. Existing saved projects, manual studio, native
bridge and offline formats remain supported.

### December 30 Verification

The final complete `npm run verify` and full WebKit studio suite pass, including
28 unit tests, Chromium web/studio, Android/iOS bridge simulations and standalone
offline creation. Upload, regeneration, media-matrix, enhancement, quality,
navigation and privacy checks pass. The media matrix covers
single/multiple photos, single/multiple videos, mixed media, drag-and-drop,
large-image proxies and independently decoded output. A frozen-video negative
control is detected. A synthetic jitter fixture showed reduced residual motion
after export; this is not an arbitrary-camera stabilization guarantee.

Earlier complete runs encountered a mobile manual-studio 4K export timeout and a
legacy one-second web export timeout; unchanged isolated reruns passed. Their
causes are not established, and diagnostics remain in the tests. Both paths passed
the final fresh full run. WebKit also exposed an unstable pointer target:
repeated icon redraws replaced existing SVGs during control updates. Rendered
icons now retain identity, with a regression that refreshes controls between
pointer-down and pointer-up while requiring the duplicate action to succeed.

The first hosted regression then reproduced the 4K export failure with concrete
evidence: audio/video end drift of 551 ms on a three-second software-encoded
recording. The sync guard correctly withheld the file. A follow-up uses the
existing media library's explicit frame timestamps and offline audio for supported
4K exports; fresh complete Chromium/native/offline and WebKit runs pass. Slow-render
tests verify every frame, MP4 and WebM decoding, strict synchronization and
cancellation. The three-second 4K tests retain all 90 frames; observed end drift
is about 28 ms in Chromium and 7 ms in WebKit. Hosted qualification is tracked by
the exact published revision's Regression Tests run; the initial failed run remains
part of the history. The default workflows and public 1080p upload were successful.

The final deterministic jitter fixture measured average normalized residual motion
from `0.019252` before correction to `0.007437` in Chromium and `0.006575` in WebKit
after encoding. Audio/video start/end drift stayed within the 250 ms guard.
These are synthetic functional measurements, not production performance guarantees.
Actual local-preview creation and mobile frame pixels/geometry were also checked.

Publication is through the existing main-branch Pages workflow and must be checked
against its deployment run. Signed native builds, physical-device qualification,
arbitrary-camera restoration and final commercial legal clearance remain outside
this beta's verified scope. Earlier checks below are historical context.

## Indian Catalog Audit

Scope: VibeSync's local upload-to-share application. The supplied GPS, map,
driver/mechanic, service-request, traffic and multi-role backend requirements
refer to TruckSahayak, not this repository. No unrelated map, fake provider data,
simulated GPS movement or new paid service has been added. There is no VibeSync
account backend or cross-user request lifecycle to validate.

| Finding                                               | Root cause                                                                                     | Correction and evidence                                                                                                     |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Indian/Bollywood songs appeared absent                | Media-first Music page; four-result mood filter; Indian/Bollywood absent from the search index | Music now directly lists 21 Indian entries, including six Bollywood and 15 regional songs; catalog IDs preserved            |
| Category search returned no results                   | Only literal title/artist/album/language/tags were searched                                    | Shared collection metadata and Bollywood/Ballywood aliases; unit regressions                                                |
| No browse-before-upload path                          | Catalog discovery was coupled to media analysis                                                | Direct searchable Music view with collection counts, language controls, empty states and reloadable URLs                    |
| Recommendations hid valid catalog entries             | Mood matching was used as a membership filter                                                  | Result collections rank matches first but retain all collection entries, with Show All                                      |
| Music selection could be confused with embedded audio | Commercial metadata and original beds share the broad music concept                            | Explicit platform-only choice; official listening links; existing export audio is unchanged                                 |
| Repeated notices and inaccessible button names        | Whole recommendation card reused without adapting its label/copy                               | One catalog disclosure, compact rows, label/name agreement and retained keyboard focus; 1440px light/390px dark WCAG checks |
| Search repeated metadata normalization                | Each keystroke normalized the same immutable 31 records                                        | Precomputed index; unchanged query memberships verified against the baseline                                                |

Focused tests cover all eight Indian languages, Bollywood/category aliases,
searching Ilahi/Arijit/Naatu, selecting a song, reload, empty results, offline
catalog access, accessibility and existing-Reel preservation. Complete release
gates remain `npm run verify`, the WebKit studio suite, `npm run compliance:gate`,
and source package integrity verification before publication. Browser/native
fixtures are test-only; the production catalog contains real title/artist/album
metadata, not synthetic recordings of commercial songs.

Performance on the local 31-entry catalog: alternating eight batches of 12,000
calls across eight unchanged queries, after warm-up, measured median search time
**0.010494 ms before → 0.001236 ms after**. Returned IDs matched exactly.
This is a metadata microbenchmark, not a browser startup, rendering, GPS or
production SLA result. No new external API calls, quotas or paid dependencies
were introduced. This remains a beta requiring the legal/device review below.

## Current Feature Map

| Workflow              | Implemented                                                                                                                                                | Boundary                                                                                    |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Upload and understand | Mixed uploads; local scene/light/detail/movement analysis; curation                                                                                        | Sampled MobileNet groups, not exhaustive semantic understanding or identity inference       |
| Create                | Evidence-ranked recipes, portrait/scene cues, source-safe highlights, protected cleanup, bounded stabilization, fill-frame crops with whole-image fallback | No identity inference, arbitrary-camera guarantee, super-resolution or generative video     |
| Soundtrack            | Twenty reproducibly synthesized ISC beds, hash/rights verification, recent-choice avoidance, previews, custom audio, silent fallback                       | Region-inspired instrumentals, not commercial-song covers or generative-model output        |
| Original audio        | Bounded segment decoding and Web Audio scheduling, independently tested with music muted                                                                   | Fixed music reduction under source audio, not voice-aware ducking                           |
| Song suggestions      | Direct Indian/Bollywood/regional catalog, full-list search, language filters, official links and a retained platform-only selection                        | No commercial recordings, live chart feed or platform-account licence verification          |
| Result                | Large preview, Download/Share/Regenerate/Create Another, caption copy, optional extras and explicit Save Project                                           | Reload/closing the tab discards unsaved results                                             |
| Regenerate            | Alternate direction/music/order/highlights; retained versions and edited captions; cancellation/error recovery                                             | At most four versions; new generation blocked at the retained-output threshold              |
| Validate              | Mandatory file/frame/timing failures block delivery; encoded audio and source/output motion checks; bounded correction                                     | Sampling and model confidence are not exhaustive perceptual or facial QA                    |
| Store/share           | IndexedDB drafts, guarded expiry/deletion, browser/native save/share, native retry                                                                         | No automatic posting, cloud backup, accounts or cross-device sync                           |
| Ship                  | Updated PWA/offline/native web assets, tests and source packaging                                                                                          | Native physical devices, signed store builds and commercial legal review remain unqualified |

The December 30 regression checks include failed-QA blocking, effective correction,
cancel/navigation races, previews, edit/caption preservation, music tampering and
silent fallback, full-frame pixels, original-only audio, retention and native retries.
Only VibeSync is in scope. Validated source is published through the existing
Git/main and GitHub Pages workflow; device signing and store submission are not
part of this update. Deployment success must be checked against its workflow run.

## Autonomous creation

| Area                 | Behavior                                                                                                                                                                                                                                                                                                                                  |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Workflow             | One disclosed upload → six operation-backed processing stages → download/share; no post-upload interaction required                                                                                                                                                                                                                       |
| Media understanding  | Per file: scene group, mood, pace, light, warmth, vividness, sharpness, movement, possible scene changes, activity start, 8×8 luminance signature and a contrast-weighted focus point. No identity, relationship or sensitive-attribute inference.                                                                                        |
| Curation             | Near-duplicate photos (signature distance) keep the sharper copy; almost black/blown-out or far-softer photos are set aside when more than two files exist. At least one file is always kept and every removal is explained.                                                                                                              |
| Creative Director    | Sixteen complete recipes (cinematic, golden hour, travel vlog, romantic, emotional, family memories, friendship, adventure, festival, luxury, vintage, documentary, peaceful, energetic, minimal, trending pace). Deterministic scoring from evidence; explicit occasions dominate; opt-in preference bias is bounded. Reasons are shown. |
| Story order          | Scenery → activity → detail → warm/low-light close, or original upload order for documentary and family styles. File modification timestamps are not treated as capture chronology.                                                                                                                                                       |
| Length and format    | Per-style pacing within conservative app profiles and actual source bounds; optional 9:16, 16:9, 1:1 or 4:5. Default 1080p/30 FPS. Official YouTube and Instagram guidance is distinguished from unverified account-specific limits.                                                                                                      |
| Video segments       | A per-style segment (2.6–6 s) is cut around the detected activity start; slow motion (0.5×) is used for cinematic/romantic/emotional styles when footage and movement allow. Video clips keep motion effects off.                                                                                                                         |
| Enhancement          | Bounded grading, protected face regions, low-light photo cleanup, restrained sharpening, whole-frame two-layer motion; coherent global translation stabilization for selected source segments up to eight seconds                                                                                                                         |
| Music                | Twenty original instrumentals scored by style/mood/tempo and optional language; fresh relevant choices preferred, verified rights, energetic beat-aligned segment, normalized level, limiter and source-audio rumble filtering; commercial songs remain links                                                                             |
| Beat synchronisation | web-audio-beat-detector estimate; cuts are snapped to beats when a usable estimate exists, otherwise edit timing is kept and the report says so.                                                                                                                                                                                          |
| Captions             | Style/scene/occasion-based caption, short quote, title, description, story line, up to 12 hashtags and short alternatives in Hindi, Telugu, Tamil, Kannada, Malayalam, Punjabi, Bengali and Marathi. Nothing is burned into the video.                                                                                                    |
| Variants             | Regenerate chooses another suitable direction, track and sequence. Existing outputs remain switchable without rendering; explicit choices remain available in the collapsed controls                                                                                                                                                      |
| Quality review       | Twelve checks/advisories plus container timing and source/output motion checks. Encoded levels are measured when supported, otherwise the pre-encoder fallback is labeled. Required failures block delivery; correction is bounded to one retry                                                                                           |
| Delivery             | Download, cover JPEG, Web Share or the native bridge, destination guidance, editable caption. Nothing posts automatically.                                                                                                                                                                                                                |
| Learning             | Opt-in, device-local counts of accepted/skipped styles, instrumentals, lengths, destinations and languages; forgettable; never media.                                                                                                                                                                                                     |
| Fine-tuning          | The same project opens in the studio (VibeSync Director mode); regenerate with another style, music, length, destination or occasion.                                                                                                                                                                                                     |

## Manual studio (retained)

| Area              | Phase 1 behavior                                                                                                                                                                                                                                                                                           |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Media selection   | 1-12 photos/videos, up to 100 MB each and 300 MB combined. Mixed media stays in one timeline. Actual browser decoding validates compatibility.                                                                                                                                                             |
| Analysis          | Local MobileNetV2 groups plus colour, light, movement, 9-17 sampled video frames, and possible scene-change timestamps. Food, pets, sport, travel, water, architecture, flowers, performance, and celebration-object cues are included.                                                                    |
| Context and music | Explicit occasion selection; real catalog metadata search; deterministic mood/pace/saved-artist ranking with explanations. No identity or relationship inference.                                                                                                                                          |
| Reel generation   | Auto, Custom, Cinematic, Photo to Video, Memories, Template Studio, and Beat Sync modes. Working templates include travel, romance, wedding, birthday, family, and festival presets. Auto ordering uses scenery/movement/warm-light cues, not a semantic story model. Photo-only and mixed sequences work. |
| Timing            | 5/10/15/30/60/90-second presets and custom 0.25-180 seconds, subject to source footage and a 0.25-second minimum per clip.                                                                                                                                                                                 |
| Timeline          | Photo/video thumbnails, audio waveform, caption track, seeking, touch drag sorting and keyboard move buttons, split, duplicate, delete, and 40-step undo/redo.                                                                                                                                             |
| Clip editing      | Trim, 0.5-4x video speed, crop positioning, zoom, 90-degree rotation, brightness, contrast, saturation, and caption text/colour/position.                                                                                                                                                                  |
| Animation         | Zoom in/out, pan, cut, crossfade, slide, zoom dissolve, configurable transition duration, and opening/closing fade. Reduced-motion defaults are respected.                                                                                                                                                 |
| Music             | Twenty original instrumentals or supported local audio, segment selection, looping, independent volumes and fades. Existing track IDs and saved projects are preserved                                                                                                                                     |
| Beat alignment    | Local BPM/offset estimation using web-audio-beat-detector; boundaries snap to nearby estimated beats when source limits allow. No fabricated tempo on silent or unanalyzable audio.                                                                                                                        |
| Preview           | Play, pause/resume, restart, seek, scene selection, original/edited comparison, full screen where supported, and safe-area guides. Same renderer as export.                                                                                                                                                |
| Bounded assistant | Actual undoable duration, cinematic/memories/beat, aspect-ratio, quoted-caption, music-volume, and original-audio commands. Unsupported instructions report no action. Not an LLM.                                                                                                                         |
| Drafts            | Automatic local IndexedDB saving with source bytes, reload/reopen, quota-error reporting, failed-save close confirmation, and permanent content deletion protected against delayed saves.                                                                                                                  |
| Export            | Real-time MP4 H.264/AAC when advertised by the browser, WebM fallback, 720p/1080p/4K portrait-or-landscape dimensions, 24/30/60 FPS requests, quality choices, estimated size, progress/time remaining, cancel, and cover JPEG.                                                                            |
| Export validation | Audio/video packets, duration, dimensions, decoded first frame, native 128 MiB/browser 256 MiB bounds, and visible failure instead of an invalid download.                                                                                                                                                 |
| Sharing           | Native bridge or Web Share; download fallback; destination guidance and editable post captions. Nothing posts automatically.                                                                                                                                                                               |
| Offline           | PWA cache and repeat-navigation repair preserved. Single-file offline HTML includes the new studio, model, libraries, fonts, music, and samples.                                                                                                                                                           |

## Earlier Capability Checks

- Creative Director unit tests: platform-legal plans from mixed media, occasion
  precedence, short-footage safety, duplicate/dark curation, six distinct
  variants, quality-review pass/fail logic, bounded opt-in learning, platform
  table sanity.
- Autonomous browser flow (Chromium): five uploads including a duplicate and a
  black frame, explicit occasion, real 1080×1920 H.264/AAC export decoded with
  FFmpeg, twelve quality checks passing with measured levels, variant covers,
  variant regeneration, preference recording and deletion, studio hand-off,
  WCAG A/AA checks at 1440 px and overflow checks at 390 px, zero external requests.
- Native bridge simulation hands an automatically created file to the Android
  and iOS `StudioExport` mocks and the Share plugin.
- Single-file offline HTML with networking disabled: model inference, automatic
  creation, export and quality review.
- Timeline/catalog unit tests, including the 10-photo/2-video, 30/90-second model.
- Existing web regressions: sample matching, filters, saved/history navigation,
  offline reloads, partial music requests, legacy-worker recovery, and exports.
- Chromium and WebKit desktop/phone browser workflows: 12 media items, editing,
  custom music, draft reload, real H.264/AAC exports, sharing mocks, cancellation,
  zero unexpected external requests, and no page errors.
- A real 30-second, 12-item HD export was decoded and checked for audible audio;
  phone portrait, landscape, and compact-screen preview geometry were checked.
- Automated WCAG A/AA checks on the studio at 1440px light and 390px dark.
- Deleted-draft/autosave race, unrelated-draft preservation, corrupt/blocked
  preferences, scene-label outage recovery, pending-playback cancellation,
  native-size rejection, and injected quota failure.
- Standalone HTML with networking disabled: actual model inference and export.
- Android and iOS browser bridge simulations; these are not physical-device tests.
- Prior beta Xcode simulator compilation succeeded for ARM64 and x86_64. That
  historical result is not a current native build, signed iPhone qualification
  or App Store submission; the current changes are covered by bridge simulations.
- Docker Compose configuration validated. The Docker daemon is stopped, so the
  image/container has not been built or run in this session.

Final archive hashes, file counts, and exact native-asset comparisons are written
by `npm run package` to `release/manifest.json`. That manifest does not claim that
unavailable native builds or physical-device tests passed.

## Deliverables and Blockers

| Deliverable                 | Status                                                                                                                                                                                            |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Updated source and web ZIPs | Generated by `npm run package`, with per-file integrity checks.                                                                                                                                   |
| Working local web app       | `npm start`; Node 22+ on macOS, Windows, or Linux. macOS is the environment exercised here.                                                                                                       |
| Installable PWA             | Current source includes manifest, icons, service worker, and offline assets. HTTPS or localhost is required.                                                                                      |
| Offline HTML                | `npm run offline`; browser support for file-origin storage varies.                                                                                                                                |
| iOS Xcode project           | Included, with unsigned simulator build support and documented personal-team signing steps.                                                                                                       |
| iOS simulator ZIP           | Packaged only when a built App.app contains the exact current native web assets. Not installable on a physical iPhone.                                                                            |
| Android APK and AAB         | Blocked here: Android SDK is absent and explicit SDK licence acceptance was not provided. No placeholder binaries are supplied. Java 21 was prepared separately without shared Homebrew upgrades. |
| Database schema and APIs    | Local IndexedDB schema and browser/native interfaces in API.md. No backend or cloud database exists in Phase 1.                                                                                   |
| Environment template        | .env.example contains nonsecret development settings only.                                                                                                                                        |
| Docker                      | Dockerfile, restricted build context, nginx security headers, and Compose configuration. Runtime validation requires starting Docker.                                                             |
| Automated tests             | Unit, director, web, studio, native-bridge and offline browser commands; repeatable CI workflow.                                                                                                  |
| Compliance dashboard        | Local `components.json`/CycloneDX SBOM status for dependency, asset, music and vulnerability findings. It is advisory and not legal clearance.                                                    |
| License and legal documents | ISC source licence, notice, third-party inventory, privacy/terms/copyright/acceptable use/music licensing/security/compliance reports and trademark notes.                                        |

## Dependencies, Licensing and Operating Cost

- Runtime dependencies include ONNX Runtime Web with MobileNetV2-7, idb,
  mediabunny, sortablejs, web-audio-beat-detector, Lucide and two fonts, all
  bundled and inventoried in `compliance/components.json`. OpenCV 5.0.0-release.1
  and the small MIT YuNet 2026may model add local enhancement. Browser runtime
  loading is lazy; the PWA and standalone bundle include these assets for offline use.
- Operating cost is the user's device; analysis time varies with files and hardware.
  Rendering is real time, and the exported file stays in memory until released.
  There is no server, inference bill, storage bill or API key.
- The five old, unverified instrumentals were replaced with new synthesized
  recordings and a source/hash/permission manifest. The current dependency audit
  reports zero advisories, and the compliance gate is REVIEW_REQUIRED rather
  than BLOCKED: 125 approved declarations, 44 review-required entries, zero
  restricted/incompatible entries at the recorded check. This is not final legal
  clearance. See [MUSIC_LICENSING.md](MUSIC_LICENSING.md).

## Deferred, Not Simulated

- Stabilization is translation-only, confidence-gated and limited to selected
  segments up to eight seconds. Rotation/rolling-shutter correction, severe shake,
  resolution upscaling, true 3D depth, generative background replacement and
  generated frames are not implemented. Two-layer parallax is not depth estimation.
- Photo cleanup and source-audio rumble filtering are bounded deterministic
  operations, not general restoration or speech denoising.
- Speech detection is not implemented; music is reduced by a fixed factor when
  original video sound is kept.
- Live destination specifications: the table is reviewed by hand and dated.
- Trending data: the Trending pace variant is a format, not a feed.
- Caption generation is template-based from detected scenes; multilingual
  alternatives are a short verified vocabulary, not translation.
- YuNet estimates probable face regions but can miss subjects and has not been
  certified across all demographics/conditions. Whole-frame mode does not depend
  on its success. Fill-frame crops still need review; no facial reshaping is used.

Phase 2 includes the full editable template catalog with animated previews,
voice-over recording, subtitles/transcription, speech-aware music ducking,
professional effects/stickers, deeper personalization, and a broader assistant.

Phase 3 includes authenticated user accounts, encrypted cloud media storage,
collaboration/cross-device sync, authorized commercial music feeds, verified
trending data, generative music/video services, official direct/scheduled social
publishing, monitoring, and store release readiness.

Other unimplemented roadmap items include semantic background removal, GIF
export, automatic WhatsApp splitting based on changing platform rules,
voice-over/STT, brand assets, and semantically selected highlights from long
videos (segments are chosen from frame-variation activity, not content
understanding). Do not treat the sixteen director styles or the five studio
modes as the requested full animated template library.

## Known Limits

- Exports run in real time and must remain in the foreground. Hardware and browser
  encoders determine actual frame cadence and accepted formats. Requested 60 FPS
  is not guaranteed on a slow device. WebM may require conversion for a social app.
- Beat estimates are approximate. Low-rhythm music may have no usable estimate.
  This is not speech detection, calibrated emotion recognition, or exact shot
  segmentation. Family/romantic contexts come from explicit user selections.
- Visual filters depend on Canvas 2D support; unsupported colour controls are
  disabled. Slow motion changes playback speed, without synthesized frames.
- Draft storage is local browser storage, not app-layer encrypted storage or cloud
  backup. Clearing site data or browser eviction removes drafts. Deletion markers
  retain only an opaque ID/timestamp to prevent stale saves from restoring content.
- Exported files and Photos/Movies copies remain under the user's control after a
  project is deleted. Native temporary exports follow the existing launch cleanup.
- Browser share tests use mock receivers; actual social-app acceptance, permission
  denial flows, physical-device memory/thermal behavior, and store review remain
  required before a production mobile release.
