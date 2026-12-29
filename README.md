# VibeSync

For Android and iPhone installation, testing and signing, see [MOBILE.md](MOBILE.md).
## Mac quick start
Run `python3 -m http.server 8081 --bind 127.0.0.1 --directory public` in the extracted project. Open http://127.0.0.1:8081 in your browser.

## Music and sharing
Start with one photo or video. VibeSync selects one of five original instrumental tracks generated with Sound. Preview it under Background music. Change the mood, pace or track as needed. Manual pace takes priority and a direct track choice overrides both. Restore automatic match clears those overrides. For slideshows, select the photo whose match should guide the entire edit. Language and genre filter only the separate commercial song list.

Choose your destination, then Sync your audio & share. Confirm your rights. The selected background is already loaded. Optionally replace it with your own audio. Preview and export. Built-in tracks repeat after about 22 seconds. Video sound is replaced. Keep the tab active.

Export prefers H.264/AAC MP4 when the browser advertises support. If you get WebM and need MP4 on macOS, install FFmpeg with Homebrew using `brew install ffmpeg`, then run

```bash
ffmpeg -i ~/Downloads/VibeSync.webm -c:v libx264 -pix_fmt yuv420p -c:a aac -movflags +faststart ~/Downloads/VibeSync.mp4
```

Destination buttons open the system file share sheet when supported. Choose the app yourself. If unavailable, AirDrop the downloaded MP4 to your phone, then select it in Instagram Create, Facebook Create Reel or WhatsApp Updates → Add status. Copy the caption separately. No credentials are collected and no personal account is posted to automatically. The share test uses a mock receiver.

## Architecture and rollout
Phase 1 runs entirely in the browser. Static hosting costs scale with model and runtime downloads. No account, inference bill, server media retention or provider secret is required. A curated catalog trades breadth for predictable offline ranking.
Phase 2 adds local editing, beat detection and export for user-cleared files.
Phase 3 requires provider agreements and regional validation. Spotify and Apple Music listening links convey no sync rights. MusicBrainz offers metadata only. Shazam identifies recordings. Meta and TikTok catalogs require in-app checks. Budget separately for licensed feeds, regional review, moderation and metered generation. Before adding accounts, require authenticated, rate-limited APIs, encrypted storage and retention enforcement.

## Run
From this directory run `npm start` (Python 3 and npm), then visit http://localhost:8080. All runtime assets are bundled. For deployment use `docker build -t vibesync .` and `docker run --rm -p 8080:8080 vibesync` behind HTTPS. The Python server is for development only.

## Guide
1. Try a sample, drop files or upload 1–12 photos/videos up to 100 MB each. Browser codecs determine actual support. Use small batches on mobile. Switch items with the numbered controls.
2. Check the scene estimate and override Mood if needed. Select platform and filters. Ask VibeSync recognizes catalog languages, genres and mood keywords such as “old Bollywood” or “peaceful Telugu”. Filters persist between refinements. Reset clears language and genre.
3. Heart tracks to influence ranking. Service links open search results and send only the song query. Check the recording, rights and regional availability there. Add commercial audio inside the target platform.
4. Choose a caption style and optional location, edit, then copy. Hashtags are templates, not trend data.
5. Select Sync your audio, confirm rights, optionally choose a local audio file, set start, length, volume and fades. Preview and export in a foreground Chrome tab. The export contains the selected muted video or all stills with center cropping and replacement audio. Exports run in real time, up to 60 seconds. Convert to your platform's accepted format if necessary.
6. Remove media releases object URLs. Reload clears media. Saved and History each have Clear list. Only track IDs, language, genre and theme persist in browser storage. No training, upload API, accounts, analytics or server-side media copies. Files and downloads on your device remain under your control.

## Data flow and internal API
```mermaid
flowchart LR
  Files --> Canvas --> MobileNetV2 --> Mood
  Canvas --> ColorAndMotion --> Mood
  Mood --> Rank
  LocalCatalog --> Rank
  Preferences --> Rank
  Rank --> ServiceSearch
  Mood --> CaptionTemplates
```
```mermaid
flowchart LR
  ClearedAudio --> WebAudio --> MediaRecorder
  ClearedAudio --> OnsetEstimates --> Slideshow --> Canvas
  Video --> Canvas --> MediaRecorder --> WebM
```
No backend API. Static GET requests serve the app, model and runtime. analyze(element) returns a Promise of scene, mood and tone. Five of nine video frames drive grouped ImageNet classification with a 19% group threshold. Nine samples estimate global change. Mood uses hand-written rules, not a calibrated emotion classifier. No identity, face, relationship, speech or noise analysis. rank(mood, language, genre, savedIds, pace) returns matching catalog entries ordered by pace, tag overlap and saved artist bonus. Scores are heuristics, not probabilities. Slide cuts use nearby increases in amplitude, not exact beat tracking.

## Validation and release gates
Run `npm ci && npm test` with Python 3, FFmpeg and Chromium. Tests use `/usr/bin/chromium` when present, otherwise the Playwright build installed with `npx playwright install chromium`; set `CHROMIUM=/path/to/chromium` to override. Tests cover filter and ranking invariants, samples at three viewport widths, navigation, local batch decoding and WebM audio/video streams. Before release validate on actual mobile devices and evaluate top matches with multilingual raters on consented examples. Review catalog credits and license terms. Large files may exhaust browser memory. No live feeds, album art, commercial preview API, rights lookup, generative music, free-form LLM or cross-device sync is included.

## Asset sources
ONNX Model Zoo validated/vision/classification/mobilenet/model/mobilenetv2-7.onnx and pytorch/hub imagenet_classes.txt. ONNX Runtime Web 1.20.1, Lucide, Manrope and Instrument Serif via npm. See notices/. Sample photos via images.unsplash.com/photo- followed by the IDs below.
- Sunset 1470252649378-9c29740c9fa8
- Peaks 1464822759023-fed622ff2c3b
- Live 1470229722913-7c0e2dbbafd3
- Beach 1507525428034-b723cf961d3e
- City 1477959858617-67f85cf4f1df

## Installable edition

Open [VibeSync](https://amitkumar2611.github.io/VibeSync/) in Safari on iOS or Chrome on Android. Use Share → Add to Home Screen on iOS or the Chrome Install app menu on Android. Desktop Chrome and Edge support installation. Reopen online after installation and allow offline caching to complete. Browser storage can be cleared or evicted. Listening links and posting still need internet. For local changes, update the asset list and bump the cache version in public/sw.js before redeploying.

The GitHub Pages workflow deploys the current public/ assets and notices/ when those files or the workflow change on main. Android and iOS source remain in the repository; Pages hosts only the web app. Run `VIBESYNC_URL=https://amitkumar2611.github.io/VibeSync/ npm test` to run the browser regressions against the deployed site; the repeat-navigation migration fixture still runs locally.
