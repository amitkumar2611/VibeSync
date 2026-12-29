# VibeSync Phase 1 Interfaces

VibeSync 2.0.0-beta.1 is a static, on-device application. It has no backend API,
account service, cloud database, or media-upload endpoint. The development server
and production nginx container serve static files using GET and HEAD.

## Browser Modules

| Interface                                             | Responsibility                                                                                                                                                            |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `analyze(element, signal?)`                           | Sample a decoded image/video; return scene, mood, pace, lighting/colour evidence, and possible scene-change timestamps. An optional AbortSignal cancels further analysis. |
| `rank(mood, language, genre, savedIds, pace, query?)` | Deterministic ranking of the bundled catalog. Scores are heuristics, not probabilities or rights checks.                                                                  |
| `searchTracks(query)`                                 | Search actual title, artist, album, language, genre, and editorial tags.                                                                                                  |
| `background(item)`                                    | Select one of the five bundled instrumentals, respecting explicit track and pace overrides.                                                                               |
| `VibeReel.create(media, seconds)`                     | Create a timeline from 1-12 source items. Video items require a finite duration.                                                                                          |
| `VibeReel.fit(project, seconds)`                      | Distribute 1-180 seconds across available footage; reject impossible lengths without mutating the project. Each clip needs at least 0.25 seconds.                         |
| `VibeReel.move/split/duplicate/remove`                | Edit clip order and boundaries. At most 60 timeline clips.                                                                                                                |
| `VibeReel.locate(project, seconds)`                   | Resolve playhead time to a clip, local time, and progress.                                                                                                                |
| `VibeReel.align(project, beats)`                      | Snap boundaries to nearby estimated beats while preserving total length and source limits.                                                                                |
| `VibeReel.History`                                    | Transactional editing with up to 40 undo states and redo.                                                                                                                 |
| `VibeReel.exportBudget(project, native)`              | Estimate encoded size and apply the 128 MiB native or 256 MiB browser memory bound. Actual recording size is also bounded.                                                |
| `VibeStudio.Renderer`                                 | Shared canvas/Web Audio rendering for preview, seek, playback, original-audio mixing, and real-time recording.                                                            |
| `Renderer.loadAudio(project, file?)`                  | Decode a supported local file or bundled track, calculate a waveform, and estimate BPM/beat offset.                                                                       |
| `Renderer.export(project, format)`                    | Return `{ file, metadata }` only after video/audio packets, dimensions, and duration validate. The UI additionally decodes a recorded frame before offering the export.   |
| `Renderer.stop(reason?)`, `close()`                   | Cancel playback/recording and release audio, video, animation, and decoder resources.                                                                                     |
| `VibeStudio.drafts.list/save/load/remove`             | Manage local project records and binary media in IndexedDB.                                                                                                               |

`window.reelEditor` exposes the currently open editor's copied project, renderer,
save, close, and bounded instruction methods for UI integration and regression
testing. It is not a remote API or authentication boundary.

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
`quality`. Custom audio adds `audio.assetId`; selecting a segment adds
`audio.end`. A caption can set `textPosition` to `top`, `center`, or `bottom`.
Video `in` and `out` are source times; timeline duration respects playback speed.

## Local Database

Database: `vibesync-studio`, IndexedDB version 1.

| Store      | Key   | Stored data                                                                                                                     |
| ---------- | ----- | ------------------------------------------------------------------------------------------------------------------------------- |
| `projects` | `id`  | Timeline, updated timestamp, local thumbnail, source metadata, media keys, and optional soundtrack key.                         |
| `media`    | `key` | Source ID, name, MIME type, analysis metadata, and media bytes as an ArrayBuffer. Older Blob-backed records are still readable. |

Source keys are `<project-id>/media/<source-id>`; custom soundtracks use
`<project-id>/audio/<asset-id>`. Save and deletion use transactions spanning both
stores. Saving only writes new binary assets. Removed clip/audio assets are
deleted from that project's active record.

Permanent project deletion removes its media and personal project content. A
content-free `{ id, deleted: true, updated }` marker remains to reject delayed
autosaves from other tabs. The marker contains no names, captions, thumbnails,
or media. Other projects are unaffected.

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

## Environment

`.env.example` contains only local development/deployment settings. `npm start`
loads an optional root `.env` using Node's environment-file support. No value is
injected into the browser bundle. No API keys are required or accepted by the
Phase 1 browser application. Future provider credentials must live behind an
authenticated backend, not in public JavaScript.
