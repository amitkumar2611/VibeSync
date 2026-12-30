# Privacy Policy

## Scope

VibeSync 2.0.0-beta.1 processes selected photos, videos, audio and project settings
on the user's device whenever possible. The web/PWA version does not include a
backend account database or media-upload API.

## Data handled

- Local media selected for analysis, preview, automatic creation or export. The
  autonomous flow keeps media and the current result in memory across app tabs.
  Replaced output buffers are released on regeneration; source media is released
  on start-over, replacement or page closure. Save Project explicitly stores the
  media and edit in the local draft database.
- Project names, clip properties, captions and custom audio references when a
  draft is saved from the studio.
- Saved track IDs, language, genre, destination and theme preferences.
- With explicit opt-in, bounded counts of accepted or skipped creative styles,
  instrumentals, lengths, destinations and caption languages used to bias future
  automatic choices. No photos, videos, captions, analysis values or file names
  are stored for this, and the record is deleted when consent is withdrawn.
- Browser IndexedDB records for local drafts.
- Files explicitly downloaded or saved to Photos/Movies remain outside drafts.
  Exported frames are re-rendered, so source camera metadata (such as location
  tags) is not copied into the output.

## Consent and use

Users must confirm that they have permission to edit and export media and audio
before any Reel is rendered. Uploaded media is not used for model training in the
current application. Scene analysis detects objects, light, colour, detail and
movement; the app does not claim identity recognition or relationship profiling,
and it does not perform facial recognition. Occasions such as family or wedding
are explicit user selections.

## Sharing and third-party links

The app opens official search URLs for song discovery and invokes the native or
browser share sheet only after a user action. It does not publish automatically.
Following a third-party link is subject to that service's own privacy policy.

## Retention and deletion

Users can clear saved/history lists and permanently delete local projects through
the Projects screen. Clearing browser site data or uninstalling an app removes
local data according to platform behavior. Photos/Movies exports are separate and
must be deleted in their destination.

## Regional law

This document does not replace professional legal advice. Before public commercial
launch, map the service's controller/processor roles, retention schedule, minors,
regional consent, GDPR/UK GDPR, Indian data-protection requirements and other
applicable jurisdictions.
