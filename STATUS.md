# VibeSync 2.0.0-beta.1 Status

This is a Phase 1 implementation, not a claim that the full three-phase product
roadmap or store release is complete. The web release is hosted on
[GitHub Pages](https://amitkumar2611.github.io/VibeSync/). Native-build limitations
and deferred capabilities are tracked separately below.

## Implemented

| Area              | Phase 1 behavior                                                                                                                                                                                                                        |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Media selection   | 1-12 photos/videos, up to 100 MB each and 300 MB combined. Mixed media stays in one timeline. Actual browser decoding validates compatibility.                                                                                          |
| Analysis          | Local MobileNetV2 groups plus colour, light, movement, 9-17 sampled video frames, and possible scene-change timestamps. Food, pets, sport, travel, water, architecture, flowers, performance, and celebration-object cues are included. |
| Context and music | Explicit occasion selection; real catalog metadata search; deterministic mood/pace/saved-artist ranking with explanations. No identity or relationship inference.                                                                       |
| Reel generation   | Auto, Custom, Cinematic, Memories, and Beat Sync modes. Auto ordering uses scenery/movement/warm-light cues, not a semantic story model. Photo-only and mixed sequences work.                                                           |
| Timing            | 5/10/15/30/60/90-second presets and custom 1-180 seconds, subject to source footage and a 0.25-second minimum per clip.                                                                                                                 |
| Timeline          | Photo/video thumbnails, audio waveform, caption track, seeking, touch drag sorting and keyboard move buttons, split, duplicate, delete, and 40-step undo/redo.                                                                          |
| Clip editing      | Trim, 0.5-4x video speed, crop positioning, zoom, 90-degree rotation, brightness, contrast, saturation, and caption text/colour/position.                                                                                               |
| Animation         | Zoom in/out, pan, cut, crossfade, slide, zoom dissolve, configurable transition duration, and opening/closing fade. Reduced-motion defaults are respected.                                                                              |
| Music             | Five bundled instrumentals or supported MP3/WAV/AAC/M4A and other browser-decodable audio, start/end selection, looping, independent music/original-video volume, and fades. Replacing music keeps clip edits.                          |
| Beat alignment    | Local BPM/offset estimation using web-audio-beat-detector; boundaries snap to nearby estimated beats when source limits allow. No fabricated tempo on silent or unanalyzable audio.                                                     |
| Preview           | Play, pause/resume, restart, seek, scene selection, original/edited comparison, full screen where supported, and safe-area guides. Same renderer as export.                                                                             |
| Bounded assistant | Actual undoable duration, cinematic/memories/beat, aspect-ratio, quoted-caption, music-volume, and original-audio commands. Unsupported instructions report no action. Not an LLM.                                                      |
| Drafts            | Automatic local IndexedDB saving with source bytes, reload/reopen, quota-error reporting, failed-save close confirmation, and permanent content deletion protected against delayed saves.                                               |
| Export            | Real-time MP4 H.264/AAC when advertised by the browser, WebM fallback, 720p/1080p, 24/30/60 FPS requests, quality choices, estimated size, progress/time remaining, cancel, and cover JPEG.                                             |
| Export validation | Audio/video packets, duration, dimensions, decoded first frame, native 128 MiB/browser 256 MiB bounds, and visible failure instead of an invalid download.                                                                              |
| Sharing           | Native bridge or Web Share; download fallback; destination guidance and editable post captions. Nothing posts automatically.                                                                                                            |
| Offline           | PWA cache and repeat-navigation repair preserved. Single-file offline HTML includes the new studio, model, libraries, fonts, music, and samples.                                                                                        |

## Verified During Development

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
- Xcode simulator compilation succeeded for ARM64 and x86_64. This is not a signed
  iPhone build, physical-device qualification, or App Store submission.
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
| Automated tests             | Unit, web, studio, and native-bridge browser commands; repeatable CI workflow.                                                                                                                    |

## Deferred, Not Simulated

Phase 2 includes the full editable template catalog with animated previews,
voice-over recording, subtitles/transcription, speech-aware music ducking,
professional effects/stickers, deeper personalization, and a broader assistant.

Phase 3 includes authenticated user accounts, encrypted cloud media storage,
collaboration/cross-device sync, authorized commercial music feeds, verified
trending data, generative music/video services, official direct/scheduled social
publishing, monitoring, and store release readiness.

Other unimplemented roadmap items include parallax/background removal,
subject-aware cropping, GIF/4K export, automatic WhatsApp splitting based on
changing platform rules, and semantically selected highlights from long videos.
Do not treat the five creative modes as the requested full template library.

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
