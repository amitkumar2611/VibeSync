# Third-Party Licenses

This file identifies the externally maintained components shipped or used by
VibeSync. The machine-readable inventory is `compliance/sbom.cdx.json` and the
application-facing status is `compliance/components.json`.

## Packages

- MIT and permissive declarations: Capacitor packages, Lucide, idb, esbuild,
  fflate, Prettier, Web Audio beat detector, SortableJS and Web fonts where the
  package licence file confirms it.
- Apache-2.0: Playwright.
- MPL-2.0: Mediabunny and axe-core Playwright package where applicable.
- SIL Open Font Licence 1.1: Manrope and Instrument Serif.
- ONNX Runtime Web licence: verify the installed release and preserve its notice.
- AndroidX: Apache-2.0 notices are maintained in `notices/androidx-Apache-2.0`.

Exact installed names and versions must be regenerated from `package-lock.json`
by `npm run compliance`. Do not copy the dashboard's status onto a package without
checking its licence text and distribution obligations.

## Assets

- Lucide icons and Feather-derived portions: `notices/lucide`.
- Manrope: `notices/manrope`.
- Instrument Serif: `notices/instrument-serif`.
- ONNX model: `notices/models`.
- ONNX Runtime: `notices/onnxruntime`.
- Unsplash sample photo IDs: provenance is recorded in `README.md`, but no
  photographer-specific licence record or signed download receipt is currently
  bundled. Remove or replace them before public distribution unless cleared.
- MobileNetV2 model and labels: licence/training provenance requires separate
  commercial-use review.
- Bundled instrumental MP3 files: ownership and master/composition licences are
  not yet proven. Treat as Restricted.
- Commercial song metadata: title/artist/album/genre/editorial tags are used for
  discovery; no recording or commercial audio is licensed by VibeSync.

## Attribution process

Do not delete third-party licence text when updating dependencies. Update the
bundled notice generator, run `npm run build:vendor`, run `npm run compliance:gate`,
and review `compliance/components.json` and `compliance/sbom.cdx.json` before
release.
