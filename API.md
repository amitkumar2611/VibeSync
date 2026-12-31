# VibeSync Interfaces

VibeSync 2.0.0-beta.1 is a static, on-device application. It has no backend API,
account service, cloud database, or media-upload endpoint. The development server
and production nginx container serve static files using GET and HEAD.

## Browser Modules

`VibeNavigation.init(render, beforeLeave, guard)` owns session-scoped history.
`enter(view, params)` records an imperative screen change; `request(view, params)`
awaits the exit guard and renders the destination. `back()` follows browser history
or returns Home when the app has no preceding entry. `update(params)` replaces
filter state; `openDialog(name)` records credits/install overlays. `current`,
`restoring` and `revision` support view restoration and stale-load rejection.
Routes allow only known screens and bounded string fields. URLs contain view and
catalog filters, never media bytes, filenames, project content or captions. Private
version/media/project references live only in session history state. Scroll and
disclosure snapshots are capped at 60 entries, and a new history branch drops
forward snapshots. Form values are restored from their owning application state,
not stale generic DOM snapshots.

The editor exit guard awaits its existing draft save. A rejected discard prompt
restores the previous browser history position without unmounting the editor.
`VibeEditor.resume(projectId)` restores a retained editor view only while its source
media still exists; `clear()` releases retained views when media is explicitly
replaced. Four views retain timeline history, selection, audio, playhead and any
completed export. Reload recovery uses existing IndexedDB projects instead;
there is no schema change or automatic persistence of default automatic outputs.

`VibeHome.start()`/`stop()` own the homepage's timers, image transitions, video
decoder, Web Audio nodes and visibility listeners. `advance()` chooses the next
curated scene only while visible and motion is permitted. `state` exposes bounded
theme/loading/pause/sound diagnostics; it is not a remote API or user profile.
`demo()` hands the current licensed scene to the existing creation pipeline;
`credits()` displays local provenance records. Scene choice never analyzes a
visitor's identity or emotional state. Previously consented style preferences may
choose an initial theme; the homepage creates no new tracking record.

`demo` and `demoSound` are optional `VibeAuto.start` flags. They control the result
label and playback monitoring, not export audio bytes. Demo playback is muted by
default. Motion/data-saving settings suppress the automatic MP4 preview; explicit
sound remains a user action. Only one preview, one audio source and two backdrop
image layers are active at a time.

| Interface                                             | Responsibility                                                                                                                                                                                                               |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `analyze(element, signal?)`                           | Sample a decoded image/video; return scene, mood, pace, lighting/colour evidence, numeric `metrics` (light, warmth, vividness, sharpness, motion), an 8×8 luminance `signature`, a `focus` point and possible scene changes. |
| `VibeDirector.platformSpec(name)`                     | Conservative destination rule (ratio, maximum/recommended seconds, 1080p, 30 FPS) with its review date. Unknown names fall back to Instagram Reel.                                                                           |
| `VibeDirector.profile(media, occasion?)`              | Aggregate scene/mood/light/motion statistics for a media set.                                                                                                                                                                |
| `VibeDirector.rankStyles(profile, preferences?)`      | Deterministic scores and reasons for the fifteen inferable styles (Trending pace is request-only).                                                                                                                           |
| `VibeDirector.curate(media)`                          | Remove near-duplicate and unusable photos with reasons; never removes every file.                                                                                                                                            |
| `VibeDirector.plan(media, options)`                   | Complete timeline plus style, destination spec, decisions, removed files, captions and beat-cut flag. Options: `platform`, `occasion`, `seconds`, `style`, `beds`, `preferences`, `reducedMotion`, `excludeBeds`.            |
| `VibeDirector.variants(media, options)`               | VibeSync Pick plus Cinematic, Trending, Emotional, Minimal and Energetic plans with distinct styles and, where possible, distinct instrumentals.                                                                             |
| `VibeDirector.review(measurements)`                   | Twelve pass/warn/fail checks for an exported file: destination length, framing, resolution, picture, audio, clipping, black frames, beat alignment, transitions, face preservation, music relevance, rights.                 |
| `VibeDirector.createPreferences(storage)`             | Opt-in learning record with `setConsent`, `record`, `bias`, `bedBias`, `preferredSeconds`, `preferredPlatform`, `summary` and `forget`. Stores counts only.                                                                  |
| `VibeAuto.start(media, options)`                      | Run the autonomous pipeline on analysed media and render the result page. Options: `platform`, `occasion`, `seconds`, `style`, `bed`, `customAudio`, `customAudioId`.                                                        |
| `VibeAuto.setRights(boolean)`, `VibeAuto.rights`      | Per-session confirmation that the user may edit and share the media and music; every render is gated on it.                                                                                                                  |
| `VibeAuto.session`                                    | Current local plan, variants, output and options, or `null`; UI/debug interface, not immutable data.                                                                                                                         |
| `VibeAuto.dispose()`                                  | Cancel any running creation and release the renderer and object URLs.                                                                                                                                                        |
| `rank(mood, language, genre, savedIds, pace, query?)` | Deterministic ranking of the bundled catalog. Scores are heuristics, not probabilities or rights checks.                                                                                                                     |
| `searchTracks(query)`                                 | Search actual title, artist, album, language, genre, and editorial tags.                                                                                                                                                     |
| `browseTracks({ collection, language, query })`       | Browse the complete local catalog without a media/mood prerequisite. Collections: Indian, Bollywood, Regional, All songs.                                                                                                    |
| `background(item)`                                    | Select one of twenty verified original instrumentals, respecting explicit track and pace overrides.                                                                                                                          |
| `VibeReel.create(media, seconds)`                     | Create a timeline from 1-12 source items. Video items require a finite duration.                                                                                                                                             |
| `VibeReel.fit(project, seconds)`                      | Distribute 0.25-180 seconds across available footage; reject impossible lengths without mutating the project. Each clip needs at least 0.25 seconds.                                                                         |
| `VibeReel.move/split/duplicate/remove`                | Edit clip order and boundaries. At most 60 timeline clips.                                                                                                                                                                   |
| `VibeReel.locate(project, seconds)`                   | Resolve playhead time to a clip, local time, and progress.                                                                                                                                                                   |
| `VibeReel.align(project, beats)`                      | Snap boundaries to nearby estimated beats while preserving total length and source limits.                                                                                                                                   |
| `VibeReel.History`                                    | Transactional editing with up to 40 undo states and redo.                                                                                                                                                                    |
| `VibeReel.exportBudget(project, native)`              | Estimate encoded size and apply the 128 MiB native or 256 MiB browser memory bound. Actual recording size is also bounded.                                                                                                   |
| `VibeStudio.Renderer`                                 | Shared canvas/Web Audio rendering for preview, seek, playback, original-audio mixing, and real-time recording.                                                                                                               |
| `Renderer.loadAudio(project, file?)`                  | Decode a supported local file or bundled track, calculate a waveform, and estimate BPM/beat offset.                                                                                                                          |
| `Renderer.export(project, format)`                    | Return `{ file, metadata }` only after video/audio packets, dimensions, and duration validate. The UI additionally decodes a recorded frame before offering the export.                                                      |
| `Renderer.stop(reason?)`, `close()`                   | Cancel playback/recording and release audio, video, animation, and decoder resources.                                                                                                                                        |
| `VibeStudio.drafts.list/save/load/remove`             | Manage local project records and binary media in IndexedDB.                                                                                                                                                                  |

`window.reelEditor` exposes the currently open editor's copied project, renderer,
save, close, and bounded instruction methods for UI integration and regression
testing. It is not a remote API or authentication boundary.

The current automatic flow also exposes `VibeAuto.suspend()`/`resume()` to retain
a completed in-memory result across tabs. Its session data is for local UI/test
integration, not a security boundary or immutable public API. `VibeAuto.start`
accepts `silent`, `ratio`, `framing`, `captionDraft` and `platformSong` options.
Music-only regeneration reuses the current timeline and trims rather than
replanning its visual edit.

`VibeAuto.pause()` cancels active encoder work but retains the plan, input media,
options and completed versions. `continue()` starts a new render from that retained
plan after an explicit gesture; it does not resume partially encoded bytes.
`session.processing` and `session.paused` describe this state. App-level analysis
retains original inputs, source IDs and completed analyses across cancellation.
`hasUnsaved` uses per-version delivery/save/caption state, independent of opt-in
preference learning. In-app Home is non-destructive; replacement and Create Another
confirm genuine loss. A best-effort `beforeunload` guard covers unsaved automatic
work and the editor retains its existing unsaved-draft guard.

Automatic UI creation now defaults to `framing: "cover"`; explicit `contain`
remains supported. Source dimensions and probable-face bounds guide the crop,
with a whole-image per-clip fallback when detected faces cannot all fit. The
lower-level `VibeDirector.plan` default is unchanged for existing callers.
`VibeAuto.preparePlatformSong(id)` prepares a silent version of a completed Reel
or returns false when media must be uploaded first. `useLicensedSong(id)` opens
the existing local audio picker from the user's action. Neither method fetches
commercial audio. `session.platformSong` identifies the selected catalog entry;
its metadata never substitutes for audio bytes or proof of rights.

The normal home upload acknowledges the adjacent media-rights notice on file
selection/drop and immediately starts creation. `setRights` remains an internal
guard for compatibility/manual entry points; it is not an authorization service.
`VibeAuto.session` additionally returns `versionId` and bounded version descriptors
(`id`, `style`, `bed`, `bytes`). Completed URLs survive regeneration; cancellation
restores the previously selected version. No database schema change is required.

`VibeEnhance.ready()` lazily starts a dedicated worker and checks the pinned
YuNet model digest. Its engine exposes `detect(ImageData)`, `correct(ImageData,
options)` and `motion(previous, current)` as asynchronous operations; `smoothPath(samples)` and
`offset(samples, sourceTime)` provide bounded translation correction. A failed
optional model/runtime keeps whole-frame creation available without claiming a
detection succeeded. `analyze` adds normalized `faces` and `subjectDetection`,
not identity embeddings. Region data is retained only with explicitly saved media.

In the development/nginx server configuration, the main-page CSP remains unchanged.
Only the worker response permits the dynamic
bindings required by the pinned OpenCV build; its `connect-src 'none'` policy
denies network access. Initialization accepts only the pinned model and operations
accept bounded typed pixel arrays, not scripts or URLs. The standalone offline
file embeds the same worker/runtime without remote requests.
GitHub Pages does not supply these custom server headers; the interface restrictions
and model integrity checks still apply there.

`VibeDirector.plan` also accepts `excludeStyles`, `variation` and `language`.
Music scoring excludes recent compatible beds before falling back to repeats.
The UI starts with no manual style/music/duration override. A browser-language
hint is not a location lookup and is not stored as a learned preference without consent.

`VibeStudio.verifyMusic(index, bytes)` validates a bundled file's SHA-256 digest
and synchronization/distribution permissions against `music/rights.json`.
`Renderer.prepare(project)` decodes selected original-video audio with
Mediabunny's `AudioBufferSink`, capped at 96 MiB, for separate Web Audio scheduling.
Video frames use Mediabunny's `CanvasSink` with pooled canvases, removing hidden
video-element autoplay from the renderer. Unsupported codecs/decoders are reported
as errors, not successful blank or silent output.
`Renderer.export` requires the loaded audio source to match the requested source;
the automatic flow will not expose failed quality checks as downloadable files.

`Renderer.prepareVisuals(project)` prepares optional automatic-mode corrections:
photo cleanup uses at most two 1536-pixel working canvases; global-motion sampling
uses 192-pixel video frames at up to eight samples/second, capped at 64 samples and
eight-second source segments. Inconsistent motion leaves the clip unchanged.
Automatic audio uses a limiter and a 55 Hz high-pass filter for source sound.
`metadata.sync` contains measured audio/video start/end drift; drift above 250 ms
rejects an export. `RENDER_TIMING` permits one automatic retry at 720p.
Supported resolutions above 1080 use `Renderer.exportClocked`: Mediabunny
`CanvasSource` receives each explicit frame timestamp, and `AudioBufferSource`
receives the offline Web Audio mix. `metadata.encoding` is `timestamped` for this
path. Real codec capability is checked; original sound, fades, cancellation,
encoded-byte limits and final timing validation remain enforced. No new media
dependency is introduced. Normal 1080p automatic creation is unchanged.
`VibeAuto.measureAudio` streams decoded output audio; `sampleMotion` compares
source-video motion with the encoded file. An unavailable decoder is not reported
as a completed measurement.

## Project Schema

The timeline schema has `version: 2`. Important fields are:

```json
{
  "version": 2,
  "id": "generated-project-id",
  "name": "Travel reel",
  "ratio": "9:16",
  "resolution": 720,
  "fps": 30,
  "mode": "cinematic",
  "audio": {
    "bed": 2,
    "offset": 0,
    "volume": 0.75,
    "original": 0,
    "fade": true,
    "loop": true
  },
  "clips": [
    {
      "id": "generated-clip-id",
      "mediaId": "generated-source-id",
      "name": "Mountain.jpg",
      "kind": "photo",
      "in": 0,
      "out": 180,
      "duration": 5,
      "speed": 1,
      "animation": "zoom",
      "transition": "crossfade",
      "transitionDuration": 0.4,
      "zoom": 1,
      "panX": 0,
      "panY": 0,
      "rotation": 0,
      "brightness": 1,
      "contrast": 1,
      "saturation": 1,
      "text": "Summer memories",
      "textColor": "#ffffff"
    }
  ]
}
```

Optional project fields include `platform`, `intro`, `outro`, `format`, and
`quality`. Director-created projects use `mode: "director"` and record the
chosen `style` identifier. Custom audio adds `audio.assetId`; selecting a segment
adds `audio.end`. A caption can set `textPosition` to `top`, `center`, or `bottom`.
Video `in` and `out` are source times; timeline duration respects playback speed.

Additional optional fields are `framing` (`contain` or `cover`), per-clip `fit`,
`postCaption` and `platformSong` (catalog ID, metadata only). `audio.silent` produces
a silent soundtrack. The minimum timeline and clip duration is 0.25 seconds.
Older projects without `fit` keep their original fill-frame rendering behavior.
New optional clip fields are `cleanup`, `stabilize`, `stabilization` (normalized
source-time translation samples), `stabilizationStatus` and `parallax` (two-layer
photo motion, not a depth map). Existing version-2 projects remain readable.

## Local Preferences

`localStorage` key `vibesync-preferences` exists only after consent and holds
bounded counts: `styles`, `beds`, `platforms`, `languages`, the last twenty
accepted `durations`, and `accepted`/`rejected` totals. It never contains media,
captions, analysis values or file names. Removing consent deletes the key.
Other keys (`dark`, `language`, `genre`, `platform`, `saved`, `recent`,
`draftRetention`) are plain UI preferences.
`selectedPlatformSong` stores only an explicitly chosen catalog ID. It is not
an audio licence, download URL or remote music integration. `VibeAuto.selectSong(id)`
updates that choice in the current in-memory result; Save Project persists it.
Music navigation uses `#view=music&collection=Bollywood&language=All+languages`
with an optional `query` parameter. All values are bounded and validated against
the local catalog; no location, uploaded file or private media appears in the URL.

## Local Database

Database: `vibesync-studio`, IndexedDB version 1.

| Store      | Key   | Stored data                                                                                                                                                                            |
| ---------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `projects` | `id`  | Timeline, updated timestamp, local thumbnail, source metadata, media keys, and optional soundtrack key.                                                                                |
| `media`    | `key` | Source ID, name, MIME type, analysis metadata (including metrics, signature, focus and capture time), and media bytes as an ArrayBuffer. Older Blob-backed records are still readable. |

Source keys are `<project-id>/media/<source-id>`; custom soundtracks use
`<project-id>/audio/<asset-id>`. Save and deletion use transactions spanning both
stores. Saving only writes new binary assets. Removed clip/audio assets are
deleted from that project's active record.

Permanent project deletion removes its media and personal project content. A
content-free `{ id, deleted: true, updated }` marker remains to reject delayed
autosaves from other tabs. The marker contains no names, captions, thumbnails,
or media. Other projects are unaffected.

`drafts.expire(days)` applies only supported, user-approved retention periods.
`drafts.remove(id, olderThan)` rechecks the current timestamp in the deletion
transaction so a newer save is not removed by a stale expiration candidate.

IndexedDB is origin/device-local storage, not an encrypted application vault.
Use device access controls and disk encryption for sensitive media. Browser
storage may be evicted; deleting site data also deletes drafts. Downloaded files
and explicitly saved Photos/Movies exports are outside this database.
Use a dedicated trusted origin for sensitive work: other scripts hosted on the
same origin can access that origin's browser storage.

## Native Bridge

The packaged clients retain Capacitor's App and Share plugins and the existing
`StudioExport` bridge:

| Method                          | Input / result                                                                                        |
| ------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `begin({ size, mp4 })`          | Start a temporary export; rejects empty or greater-than-128-MiB transfers.                            |
| `append({ data })`              | Append base64 chunks, bounded by the announced size.                                                  |
| `finish()`                      | Finalize and return a local URI. Android may convert WebM to MP4 with Media3.                         |
| `save()`                        | Save to Android Movies/VibeSync or iOS Photos with the platform's authorization.                      |
| `Share.share({ files: [uri] })` | Open the system share sheet after the user's command. It does not verify a social post was published. |

The browser fallback uses Web Share when supported and otherwise downloads the
validated file. Service search links convey no synchronization or export rights.
Native preparations are serialized. Storage failures unlock the editor and offer
Retry Save; a failed transfer is never described as a successful save.

## Environment

`.env.example` contains only local development/deployment settings. `npm start`
loads an optional root `.env` using Node's environment-file support. No value is
injected into the browser bundle. No API keys are required or accepted by the
Phase 1 browser application. Future provider credentials must live behind an
authenticated backend, not in public JavaScript.
