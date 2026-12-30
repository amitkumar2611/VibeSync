# VibeSync 2.0.0-beta.1 Status

VibeSync is now an autonomous, on-device Reel creator with the Phase 1 manual
studio retained underneath it. This is not a claim that the full product roadmap
or store release is complete. The web release is hosted on
[GitHub Pages](https://amitkumar2611.github.io/VibeSync/) through the existing
main-branch Deploy Website workflow. Native-build limitations
and deferred capabilities are tracked separately below.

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

| Workflow              | Implemented                                                                                                                         | Boundary                                                                                    |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Upload and understand | Mixed uploads; local scene/light/detail/movement analysis; curation                                                                 | Sampled MobileNet groups, not exhaustive semantic understanding or identity inference       |
| Create                | Evidence-ranked recipes, safe source segments, bounded enhancement, whole-frame default, optional fill/ratios                       | No stabilization, super-resolution, face detector or generative video                       |
| Soundtrack            | Five reproducibly synthesized ISC beds, hash/rights verification, previews, music-only replacement, custom audio, silent fallback   | Custom audio permissions are user-confirmed; no copyright-immunity claim                    |
| Original audio        | Bounded segment decoding and Web Audio scheduling, independently tested with music muted                                            | Fixed music reduction under source audio, not voice-aware ducking                           |
| Song suggestions      | Direct Indian/Bollywood/regional catalog, full-list search, language filters, official links and a retained platform-only selection | No commercial recordings, live chart feed or platform-account licence verification          |
| Result                | Visible playback/Soundtrack/Style controls, edited captions retained, tab-safe in-memory result, explicit Save Project              | Reload/closing the tab discards unsaved results                                             |
| Regenerate            | Alternate styles, music, actual bounded length, destination, framing, ratio                                                         | A variant renders on demand; no live trending feed                                          |
| Validate              | Mandatory file/frame/duration failures block delivery; one bounded clipping/dark-frame correction                                   | Sampling and pre-encoder level metering are not exhaustive output or facial QA              |
| Store/share           | IndexedDB drafts, guarded expiry/deletion, browser/native save/share, native retry                                                  | No automatic posting, cloud backup, accounts or cross-device sync                           |
| Ship                  | Updated PWA/offline/native web assets, tests and source packaging                                                                   | Native physical devices, signed store builds and commercial legal review remain unqualified |

The December 30 regression checks include failed-QA blocking, effective correction,
cancel/navigation races, previews, edit/caption preservation, music tampering and
silent fallback, full-frame pixels, original-only audio, retention and native retries.
Only VibeSync is in scope. Validated source is published through the existing
Git/main and GitHub Pages workflow; device signing and store submission are not
part of this update. Deployment success must be checked against its workflow run.

## Autonomous creation

| Area                 | Behavior                                                                                                                                                                                                                                                                                                                                                   |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Workflow             | Upload → Understanding your moments → Finding the perfect soundtrack → Enhancing your visuals → Creating your Reel → Final quality check → Download or share. Three visible steps, no mandatory settings beyond the rights confirmation.                                                                                                                   |
| Media understanding  | Per file: scene group, mood, pace, light, warmth, vividness, sharpness, movement, possible scene changes, activity start, 8×8 luminance signature and a contrast-weighted focus point. No identity, relationship or sensitive-attribute inference.                                                                                                         |
| Curation             | Near-duplicate photos (signature distance) keep the sharper copy; almost black/blown-out or far-softer photos are set aside when more than two files exist. At least one file is always kept and every removal is explained.                                                                                                                               |
| Creative Director    | Sixteen complete recipes (cinematic, golden hour, travel vlog, romantic, emotional, family memories, friendship, adventure, festival, luxury, vintage, documentary, peaceful, energetic, minimal, trending pace). Deterministic scoring from evidence; explicit occasions dominate; opt-in preference bias is bounded. Reasons are shown.                  |
| Story order          | Scenery → activity → detail → warm/low-light close, or original upload order for documentary and family styles. File modification timestamps are not treated as capture chronology.                                                                                                                                                                        |
| Length and format    | Per-style pacing within conservative app profiles and actual source bounds; optional 9:16, 16:9, 1:1 or 4:5. Default 1080p/30 FPS. Official YouTube and Instagram guidance is distinguished from unverified account-specific limits.                                                                                                                       |
| Video segments       | A per-style segment (2.6–6 s) is cut around the detected activity start; slow motion (0.5×) is used for cinematic/romantic/emotional styles when footage and movement allow. Video clips keep motion effects off.                                                                                                                                          |
| Enhancement          | Bounded exposure/contrast/saturation corrections. Whole-frame default preserves the complete image over a softened copy; optional fill-frame crops use a detail-weighted centre, not a face detector.                                                                                                                                                      |
| Music                | Style moods/pace select one of the five bundled instrumentals (variants avoid repeats). The loudest section long enough for the reel is chosen, starting on an estimated beat; level is normalised toward −17 dBFS RMS and halved under original video sound. Your own audio file can replace the bed. Commercial songs are links only.                    |
| Beat synchronisation | web-audio-beat-detector estimate; cuts are snapped to beats when a usable estimate exists, otherwise edit timing is kept and the report says so.                                                                                                                                                                                                           |
| Captions             | Style/scene/occasion-based caption, short quote, title, description, story line, up to 12 hashtags and short alternatives in Hindi, Telugu, Tamil, Kannada, Malayalam, Punjabi, Bengali and Marathi. Nothing is burned into the video.                                                                                                                     |
| Variants             | VibeSync Pick plus Cinematic, Trending pace, Emotional, Minimal and Energetic with different pacing, transitions, grade, length and music; covers are rendered from the real timelines and each version renders on request.                                                                                                                                |
| Quality review       | Twelve checks/advisories: file duration/dimensions/packets/decodability, sampled dark frames, live outgoing-mix levels, estimated beats, source bounds, whole-frame behavior and music rights records. Not every check measures encoded bytes; warnings remain visible. Required failures block delivery; clipping/dark frames get one bounded correction. |
| Delivery             | Download, cover JPEG, Web Share or the native bridge, destination guidance, editable caption. Nothing posts automatically.                                                                                                                                                                                                                                 |
| Learning             | Opt-in, device-local counts of accepted/skipped styles, instrumentals, lengths, destinations and languages; forgettable; never media.                                                                                                                                                                                                                      |
| Fine-tuning          | The same project opens in the studio (VibeSync Director mode); regenerate with another style, music, length, destination or occasion.                                                                                                                                                                                                                      |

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
| Music             | Five bundled instrumentals or supported MP3/WAV/AAC/M4A and other browser-decodable audio, start/end selection, looping, independent music/original-video volume, and fades. Replacing music keeps clip edits.                                                                                             |
| Beat alignment    | Local BPM/offset estimation using web-audio-beat-detector; boundaries snap to nearby estimated beats when source limits allow. No fabricated tempo on silent or unanalyzable audio.                                                                                                                        |
| Preview           | Play, pause/resume, restart, seek, scene selection, original/edited comparison, full screen where supported, and safe-area guides. Same renderer as export.                                                                                                                                                |
| Bounded assistant | Actual undoable duration, cinematic/memories/beat, aspect-ratio, quoted-caption, music-volume, and original-audio commands. Unsupported instructions report no action. Not an LLM.                                                                                                                         |
| Drafts            | Automatic local IndexedDB saving with source bytes, reload/reopen, quota-error reporting, failed-save close confirmation, and permanent content deletion protected against delayed saves.                                                                                                                  |
| Export            | Real-time MP4 H.264/AAC when advertised by the browser, WebM fallback, 720p/1080p/4K portrait-or-landscape dimensions, 24/30/60 FPS requests, quality choices, estimated size, progress/time remaining, cancel, and cover JPEG.                                                                            |
| Export validation | Audio/video packets, duration, dimensions, decoded first frame, native 128 MiB/browser 256 MiB bounds, and visible failure instead of an invalid download.                                                                                                                                                 |
| Sharing           | Native bridge or Web Share; download fallback; destination guidance and editable post captions. Nothing posts automatically.                                                                                                                                                                               |
| Offline           | PWA cache and repeat-navigation repair preserved. Single-file offline HTML includes the new studio, model, libraries, fonts, music, and samples.                                                                                                                                                           |

## Verified During Development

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

- Runtime dependencies are unchanged: ONNX Runtime Web with MobileNetV2-7, idb,
  mediabunny, sortablejs, web-audio-beat-detector, Lucide and two fonts, all
  bundled and inventoried in `compliance/components.json`. The Creative Director
  and autonomous pipeline add no dependency, model download or network call.
- Operating cost is the user's device; analysis time varies with files and hardware.
  Rendering is real time, and the exported file stays in memory until released.
  There is no server, inference bill, storage bill or API key.
- The five old, unverified instrumentals were replaced with new synthesized
  recordings and a source/hash/permission manifest. The current dependency audit
  reports zero advisories, and the compliance gate is REVIEW_REQUIRED rather
  than BLOCKED: 124 approved declarations, 43 review-required entries, zero
  restricted/incompatible entries at the recorded check. This is not final legal
  clearance. See [MUSIC_LICENSING.md](MUSIC_LICENSING.md).

## Deferred, Not Simulated

- Video stabilisation, noise reduction, resolution upscaling, background
  enhancement, parallax/depth effects and generative frames are not implemented;
  Canvas 2D offers colour, framing, speed and transitions only.
- Speech detection is not implemented; music is reduced by a fixed factor when
  original video sound is kept.
- Live destination specifications: the table is reviewed by hand and dated.
- Trending data: the Trending pace variant is a format, not a feed.
- Caption generation is template-based from detected scenes; multilingual
  alternatives are a short verified vocabulary, not translation.
- Model-based face detection is not used. Whole-frame mode keeps the complete
  image visible with no facial retouching. Fill-frame crops need manual review.

Phase 2 includes the full editable template catalog with animated previews,
voice-over recording, subtitles/transcription, speech-aware music ducking,
professional effects/stickers, deeper personalization, and a broader assistant.

Phase 3 includes authenticated user accounts, encrypted cloud media storage,
collaboration/cross-device sync, authorized commercial music feeds, verified
trending data, generative music/video services, official direct/scheduled social
publishing, monitoring, and store release readiness.

Other unimplemented roadmap items include parallax/background removal, GIF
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
