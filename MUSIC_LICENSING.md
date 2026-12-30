# Music Licensing

## Current behavior

VibeSync 2.0 currently:

- recommends bundled and curated metadata only;
- provides official title/artist/album search links;
- lets a user upload browser-decodable custom audio;
- exports original instrumentals and a user's custom audio in the local editor
  and in the autonomous creation flow;
- selects a bundled instrumental automatically from the chosen creative style,
  trims it to the loudest beat-aligned section and normalises its level;
- does not download or embed commercial recordings, including the songs it
  suggests next to a finished Reel;
- records the music source in every quality report; the normal media-upload action
  acknowledges an explicit adjacent rights notice, while embedded original audio
  is independently checked against its rights manifest;
- does not claim commercial song availability or a valid synchronization licence.

## Rights classes

1. Public domain: proof of applicable jurisdiction and public-domain status.
2. Creative Commons: exact licence, attribution, commercial-use, derivative and
   jurisdiction terms must be verified for the actual recording.
3. Royalty-free: proof of licence scope, permitted platforms, duration and
   redistribution rights; "royalty-free" is not copyright-free.
4. Commercial: no VibeSync export right is granted. The authorized destination or
   a direct licence must permit use.
5. Publicly available web audio: availability is not proof of licence.

## Bundled music

The current twenty instrumentals are original, programmatically composed and synthesized
recordings produced by `scripts/build-music.mjs`. They use mathematical oscillators
and seeded percussion, not third-party samples, recordings or copied melodies.
They replace the earlier MP3 files whose provenance was unverified; this statement
does not grant rights to those historical recordings.

The expanded library includes Indian region-inspired and international instrumental
arrangements. These descriptions identify creative influences, not licensed covers,
authentic performances of a tradition, language-specific lyrics or association with
an artist. The scores are algorithmic compositions, not output from a generative
music model. Selection uses scene/style evidence, tempo, an optional language hint
and recent-choice avoidance; only opt-in personalization is persisted.

These generated compositions and masters are distributed under this project's
ISC licence. Permission includes commercial and noncommercial synchronization in
videos and distribution of those videos, worldwide, without a platform-specific
restriction. No on-screen attribution is required in an exported video. Retain
the ISC notice when redistributing the source music library or generator.

`public/music/rights.json` binds each current file to its SHA-256 digest, generator
source digest, permitted uses and licence. Run `npm run verify:music` to verify
the records or `npm run build:music` to rebuild the assets using FFmpeg. Records
are provenance evidence, not independent legal clearance or Content ID matching.
Incidental similarity, platform claims, trademark and other legal risks are not
guaranteed absent. Professional review is still required before commercial release.

## User uploads

Custom audio use remains the uploader's responsibility. Export confirmation does
not perform an independent rights check. An automated content-ID result is not a
legal clearance.
