# Privacy Policy

## Scope

VibeSync 2.0.0-beta.1 processes selected photos, videos, audio and project settings
on the user's device whenever possible. The web/PWA version does not include a
backend account database or media-upload API.

## Data handled

- Local media selected for analysis, preview, automatic creation or export. The
  autonomous flow keeps media and the current result in memory across app tabs.
  Up to four completed versions are retained across regeneration, with a
  retained-output threshold of 192 MiB before further generation is blocked.
  Source media and versions are released on Create Another, replacement or page
  closure; explicit version removal releases that output. Save Project stores the
  media and edit in the local draft database.
- Project names, clip properties, captions and custom audio references when a
  draft is saved from the studio.
- Saved track IDs, language, genre, destination and theme preferences.
- With explicit opt-in, bounded counts of accepted or skipped creative styles,
  instrumentals, lengths, destinations and caption languages used to bias future
  automatic choices. No photos, videos, captions, analysis values or file names
  are stored for this, and the record is deleted when consent is withdrawn.
- Browser IndexedDB records for local drafts.
- Probable face-region coordinates from local detection, not biometric identity
  embeddings. They are temporary unless included in an explicitly saved draft.
- Bounded image proxies and temporary optical-flow measurements used locally for
  enhancement; original files are not overwritten.
- Files explicitly downloaded or saved to Photos/Movies remain outside drafts.
  Exported frames are re-rendered, so source camera metadata (such as location
  tags) is not copied into the output.

## Consent and use

The upload screen explains that selecting or dropping media confirms permission
to edit and share it. Normal upload proceeds automatically without a later rights
checkbox. Custom music remains subject to the user's rights, and bundled original
music is checked against its hash-bound usage manifest. Uploaded media is not used for model training in the
current application. Scene analysis detects objects, light, colour, detail and
movement; the app does not claim identity recognition or relationship profiling,
and it does not perform identity-based facial recognition. YuNet only estimates
probable face regions; it cannot establish identities, family relationships,
emotional state or consent. Scene/creative-style estimates may be wrong.
Browser language settings can guide music selection without IP/location lookup;
cross-session learning remains separately opt-in in Menu > Preferences.

## Sharing and third-party links

Homepage photos and small demo videos are bundled application assets, not
visitor media. The automatic theme rotation does not infer a visitor's emotions
or identity. Existing consented style preferences may choose an initial theme;
no new tracking record is created. Sound is muted until explicitly enabled and
stops when hidden or navigating away. Audio visualization uses playback samples,
not the microphone. Asset/credit records are local; only an explicitly opened
source/license link visits the photo provider.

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
