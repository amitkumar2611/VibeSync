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

## Vulnerability response

The CI workflow runs dependency audit and secret detection. Critical or high
production dependency findings, incompatible licences, or unresolved Restricted
asset findings block public release preparation. Lower findings remain tracked
with owner, remediation deadline and mitigation.

A clean automated scan is evidence, not a guarantee that every issue is known.
Professional penetration testing is required before a financial or identity-bearing
production service is added.
