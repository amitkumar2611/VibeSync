# Compliance Report

## Current status

VibeSync 2.0.0-beta.1 is a beta. It is not represented as copyright-free or legally
immune from objection. The repository includes a machine-readable component
inventory and release gate, but professional legal and trademark review is still
required before commercial launch.

## Component findings

- MIT/ISC/BSD and similar dependencies are classified from package licence
  declarations and inventoried notice files; this is not an independent legal review.
- MPL-2.0 components and SIL OFL font licences are Review Required for notice and
  redistribution obligations.
- Commercial song metadata is Review Required and not a licence grant.
- The old unverified MP3 tracks have been replaced with new oscillator-generated
  compositions/masters under the documented ISC terms. The generator source and
  per-file hashes are recorded in `public/music/rights.json`; no imported samples
  are used. The runtime and gate reject mismatched or missing rights records.
- Unsplash sample photo IDs are Review Required until photographer-specific terms
  and provenance are attached.
- ONNX model and weights require commercial-use, dataset and redistribution review.
- The new YuNet face-region model has a pinned MIT notice and verified SHA-256.
  Its training provenance and limitations remain Review Required; it is not an
  identification service. OpenCV is pinned and its vendored bytes are verified.
- Native social sharing is supported through platform APIs/sheets only. Direct
  publishing and scheduled posting are not implemented.
- Twelve new homepage scenes have recorded Unsplash source/license URLs and
  per-file hashes, including locally rendered demo clips. Integrity mismatches
  block the gate. Identifiable-person, trademark and redistribution questions
  remain Review Required; images are not claimed to endorse the application.

## Release gate

Run:

```sh
npm run compliance:gate
npm run verify
npm audit --omit=dev
```

Production preparation is blocked when a dependency audit is unavailable,
critical/high npm vulnerabilities exist,
restricted/incompatible components remain unresolved, or required legal owners
cannot provide evidence. Review-required items prevent an assertion of final
commercial readiness but may not independently block an unsigned beta.

The December 31 local gate returned REVIEW_REQUIRED with zero npm advisories,
zero restricted/incompatible components, 125 approved declarations and 45 entries
requiring human review. A successful gate is not permission to publish commercially.

## Required before store/commercial release

1. Trademark and word-mark clearance for name, logo and tagline.
2. Evidence of ownership or licence for fonts, photos, model, icons and audio.
3. Music rights review and a verified commercial-music workflow.
4. Privacy counsel review for India, GDPR/UK GDPR and selected launch regions.
5. Platform policy review for Instagram, Facebook, WhatsApp, YouTube, Snapchat,
   TikTok and future integrations.
6. Physical-device security, privacy and accessibility testing.
7. A signed legal/owner approval record and release decision.
