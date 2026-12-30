# Security Policy

## Supported release

VibeSync 2.0.0-beta.1 is a beta. Security fixes and distribution decisions should
be verified for the exact commit and package hash shown in `release/manifest.json`.

## Reporting

Do not disclose an exploitable issue in a public issue or code change. Report it
privately to the release owner and include: affected version/commit, reproduction
steps, impact, platform, and evidence such as screenshots or logs. Remove media,
credentials and personal data from reports.

## Application security boundaries

- Media is processed locally where the browser supports the required APIs.
- IndexedDB drafts are origin/device-local storage, not an encrypted vault.
- No backend credential or account service is included in Phase 1.
- Export and share operations require the user's rights confirmation and a visible
  app session.
- The web server permits static GET/HEAD requests and rejects dot-prefixed paths.
- The native bridge limits each export transfer and validates received files.
- Secrets must remain outside source control and generated release archives.

The upload action acknowledges the adjacent media-rights notice; it does not
verify ownership. Bundled original music and the YuNet model are SHA-256 checked
against their pinned records. A mismatch cannot be used as verified music/model
evidence. Failed media-quality checks never expose a successful download.

OpenCV runs in a dedicated worker, not the document. Its small message interface
accepts only the pinned model and bounded typed pixel arrays for detection,
correction and motion estimation. It accepts no scripts or destination URLs.
The development/nginx configuration keeps the main document's existing CSP and
permits dynamic OpenCV bindings only on the worker response, with network access
denied there. GitHub Pages does not apply these nginx/custom response headers;
its deployment must not be described as having those header guarantees.

Scene and probable-face models are not identity/relationship inference services.
Media is not sent for training. In-memory outputs are bounded; originals and
analysis are persisted only through explicit project saving or the retained
manual studio. Native accepted-result learning occurs only after a successful
user-requested save/share and only with personalization consent.

## Vulnerability response

The CI workflow runs dependency audit and regressions. Release verification also
scans the changed source for secrets before publication. Critical or high
production dependency findings, incompatible licences, or unresolved Restricted
asset findings block public release preparation. Lower findings remain tracked
with owner, remediation deadline and mitigation.

A clean automated scan is evidence, not a guarantee that every issue is known.
Professional penetration testing is required before a financial or identity-bearing
production service is added.
