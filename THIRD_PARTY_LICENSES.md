# Third-Party Licenses

This file identifies the externally maintained components shipped or used by
VibeSync. The machine-readable inventory is `compliance/sbom.cdx.json` and the
application-facing status is `compliance/components.json`.

## Packages

- MIT and permissive declarations: Capacitor packages, Lucide, idb, esbuild,
  fflate, Prettier, Web Audio beat detector, SortableJS and Web fonts where the
  package licence file confirms it.
- Apache-2.0: Playwright and the pinned OpenCV JavaScript distribution; preserve
  the bundled notices and review the compiled runtime's redistribution obligations.
- MPL-2.0: Mediabunny and axe-core Playwright package where applicable.
- SIL Open Font Licence 1.1: Manrope and Instrument Serif.
- ONNX Runtime Web licence: verify the installed release and preserve its notice.
- AndroidX: Apache-2.0 notices are maintained in `notices/androidx-Apache-2.0`.

Exact installed names and versions must be regenerated from `package-lock.json`
by `npm run compliance`. Do not copy the dashboard's status onto a package without
checking its licence text and distribution obligations.

## Assets

- Cinematic homepage photographs: Unsplash License; source URLs, acquisition date
  and hashes in `public/home/sources.json` and `public/home/rights.json`, with usage
  qualifications in `notices/home-visuals`. Previews are VibeSync-rendered examples
  using original ISC instrumentals. No person or brand endorses VibeSync.
- Lucide icons and Feather-derived portions: `notices/lucide`.
- Manrope: `notices/manrope`.
- Instrument Serif: `notices/instrument-serif`.
- ONNX model: `notices/models`.
- ONNX Runtime: `notices/onnxruntime`.
- YuNet face-region model: MIT, `notices/yunet`; pinned source revision and digest
  in README and the compliance inventory. Dataset/model limitations still require review.
- Unsplash sample photo IDs: provenance is recorded in `README.md`, but no
  photographer-specific licence record or signed download receipt is currently
  bundled. Remove or replace them before public distribution unless cleared.
- MobileNetV2 model and labels: licence/training provenance requires separate
  commercial-use review.
- Twenty current instrumental MP3 files: original sample-free procedural scores
  and masters under ISC, with generator/file hashes and permitted uses in
  `public/music/rights.json`. Historical unverified recordings are not covered.
- The NASA portrait in `scripts/fixtures/` is test-only public-domain material;
  its provenance is recorded in `scripts/fixtures/NOTICE`. It is not an endorsement.
- Commercial song metadata: title/artist/album/genre/editorial tags are used for
  discovery; no recording or commercial audio is licensed by VibeSync.

## Attribution process

Do not delete third-party licence text when updating dependencies. Update the
bundled notice generator, run `npm run build:vendor`, run `npm run compliance:gate`,
and review `compliance/components.json` and `compliance/sbom.cdx.json` before
release.
