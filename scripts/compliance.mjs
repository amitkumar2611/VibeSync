import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const lock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8"));
const rootPackage = JSON.parse(
  readFileSync(join(root, "package.json"), "utf8"),
);

const approved = new Set([
  "MIT",
  "ISC",
  "Apache-2.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "0BSD",
  "CC0-1.0",
  "Unlicense",
]);
const incompatiblePatterns = [
  "GPL-",
  "AGPL-",
  "SSPL",
  "BUSL",
  "CC-BY-NC",
  "NonCommercial",
  "Proprietary",
];

function classification(license) {
  const value = String(license || "UNKNOWN");
  if (incompatiblePatterns.some((token) => value.includes(token)))
    return "Incompatible";
  if (value === "UNKNOWN") return "Review Required";
  if (approved.has(value)) return "Approved";
  if (["MPL-2.0", "OFL-1.1", "CC-BY-4.0", "CC-BY-SA-4.0"].includes(value))
    return "Review Required";
  return "Review Required";
}

const direct = {
  ...lock.packages[""].dependencies,
  ...lock.packages[""].devDependencies,
};
const components = [];
for (const [name, entry] of Object.entries(lock.packages || {})) {
  if (!name) continue;
  const directory = join(root, name);
  let pkg = {};
  try {
    pkg = JSON.parse(readFileSync(join(directory, "package.json"), "utf8"));
  } catch {}
  const license = typeof pkg.license === "string" ? pkg.license : "UNKNOWN";
  const packageName = pkg.name || name.replace(/^node_modules\//, "");
  let licenseFiles = [];
  try {
    licenseFiles = readdirSync(directory).filter((file) =>
      /^licen[cs]e|^copying/i.test(file),
    );
  } catch {}
  components.push({
    name: packageName,
    version: pkg.version || entry.version || "UNKNOWN",
    type: "npm dependency",
    license,
    status: classification(license),
    commercialUse:
      classification(license) === "Approved"
        ? "Permissive declaration; verify upstream terms"
        : "Manual review required",
    direct: Boolean(direct[packageName]),
    licenseFiles,
    provenance: entry.resolved || "package-lock entry",
  });
}

components.push({
  name: "ONNX Runtime Web",
  version: "1.20.1",
  type: "browser runtime",
  license: "MIT",
  status: "Approved",
  commercialUse: "Permissive declaration; verify bundled release",
  direct: true,
  licenseFiles: ["notices/onnxruntime"],
  provenance: "npm package and MIT notice",
});
components.push({
  name: "ONNX MobileNetV2 model",
  version: "ONNX Model Zoo",
  type: "AI model",
  license: "Review Required",
  status: "Review Required",
  commercialUse: "Model and training provenance require commercial-use review",
  direct: true,
  licenseFiles: ["notices/models"],
  provenance: "public/model.onnx; origin documented in README",
});
components.push({
  name: "Catalog metadata",
  version: "curated editorial list",
  type: "song metadata",
  license: "Copyright-protected works",
  status: "Review Required",
  commercialUse:
    "Metadata and service links only; no reproduction of recordings",
  direct: true,
  licenseFiles: ["public/catalog.js"],
  provenance: "titles/artists/albums transcribed into local editorial metadata",
});
let visionVerified = false;
try {
  visionVerified =
    createHash("sha256")
      .update(readFileSync(join(root, "public/face-detection.onnx")))
      .digest("hex") ===
      "ebafce4e3c118d6554634be5c27ab333b4c047a9a8c3faf1d7cf93101c22f0f0" &&
    readFileSync(join(root, "notices/yunet"), "utf8").includes("MIT License") &&
    readFileSync(join(root, "public/opencv.js")).equals(
      readFileSync(
        join(root, "node_modules/@techstark/opencv-js/dist/opencv.js"),
      ),
    );
} catch {}
components.push({
  name: "YuNet face-region detector",
  version: "2026may",
  type: "AI model",
  license: visionVerified ? "MIT" : "Unverified provenance",
  status: visionVerified ? "Review Required" : "Restricted",
  commercialUse:
    "MIT permits redistribution and commercial use. Model limitations, training-data provenance and commercial deployment still require human review. No identification or relationship inference.",
  direct: true,
  licenseFiles: ["notices/yunet", "notices/studio-dependencies"],
  provenance:
    "opencv/opencv_zoo revision eb9f4f2d4b79b58e5513b5d25d5f0243a8357bf4; face_detection_yunet_2026may.onnx; SHA-256 ebafce4e3c118d6554634be5c27ab333b4c047a9a8c3faf1d7cf93101c22f0f0; pinned OpenCV runtime byte match",
});
let musicVerified = false;
try {
  const rights = JSON.parse(
    readFileSync(join(root, "public/music/rights.json"), "utf8"),
  );
  musicVerified =
    rights.schemaVersion === 1 &&
    rights.tracks.length === 20 &&
    rights.sourceSha256 ===
      createHash("sha256")
        .update(readFileSync(join(root, "scripts/build-music.mjs")))
        .digest("hex") &&
    rights.tracks.every(
      (track, index) =>
        track.id === index &&
        track.file === `${index}.mp3` &&
        track.license === "ISC" &&
        track.synchronization === true &&
        track.distribution === true &&
        track.commercialUse === true &&
        track.thirdPartySamples === false &&
        track.sha256 ===
          createHash("sha256")
            .update(readFileSync(join(root, "public/music", track.file)))
            .digest("hex"),
    );
} catch {}
components.push({
  name: "Bundled instrumental tracks",
  version: "20 original tracks",
  type: "audio",
  license: musicVerified ? "ISC" : "Unverified provenance",
  status: musicVerified ? "Approved" : "Restricted",
  commercialUse: musicVerified
    ? "Generated without imported samples; synchronization/distribution permitted under the documented ISC terms. Legal review still required."
    : "Audio bytes or permissions do not match the current provenance manifest",
  direct: true,
  licenseFiles: ["MUSIC_LICENSING.md", "LICENSE", "public/music/rights.json"],
  provenance: "scripts/build-music.mjs; per-recording SHA-256 manifest",
});
components.push({
  name: "Unsplash sample photos",
  version: "photo IDs",
  type: "sample image",
  license: "Unsplash terms; photo-specific terms require verification",
  status: "Review Required",
  commercialUse:
    "Verify photographer licence and remove before distribution unless cleared",
  direct: true,
  licenseFiles: ["README.md", "public/*.jpg"],
  provenance:
    "README records photo IDs; no signed photographer licence captured",
});
components.push({
  name: "Manrope and Instrument Serif",
  version: "font packages",
  type: "font",
  license: "OFL-1.1",
  status: "Review Required",
  commercialUse:
    "SIL OFL permits commercial use, subject to redistribution notices",
  direct: true,
  licenseFiles: ["notices/manrope", "notices/instrument-serif"],
  provenance: "Fontsource files and bundled notices",
});
let homeVerified = false;
try {
  const rights = JSON.parse(
    readFileSync(join(root, "public/home/rights.json"), "utf8"),
  );
  homeVerified =
    rights.schemaVersion === 1 &&
    rights.photos.length === 12 &&
    rights.sourcesSha256 ===
      createHash("sha256")
        .update(readFileSync(join(root, "public/home/sources.json")))
        .digest("hex") &&
    rights.photos.every(
      (photo) =>
        photo.license === "Unsplash License" &&
        photo.source.startsWith("https://images.unsplash.com/photo-") &&
        photo.files.some((file) => file.file.endsWith(".mp4")) &&
        photo.files.every(
          (file) =>
            /^[a-z-]+\.(jpg|mp4)$/.test(file.file) &&
            createHash("sha256")
              .update(readFileSync(join(root, "public/home", file.file)))
              .digest("hex") === file.sha256,
        ),
    );
} catch {}
components.push({
  name: "Cinematic homepage visuals",
  version: "12 scenes",
  type: "image and edited preview",
  license: homeVerified ? "Unsplash License" : "Unverified provenance",
  status: homeVerified ? "Review Required" : "Restricted",
  commercialUse:
    "The source license permits app/commercial use. No endorsement is implied; identifiable-person, trademark and distribution restrictions still require review.",
  direct: true,
  licenseFiles: [
    "public/home/sources.json",
    "public/home/rights.json",
    "notices/home-visuals",
  ],
  provenance:
    "Recorded Unsplash image URLs and license terms; locally compressed photos and VibeSync-rendered previews with SHA-256 integrity records.",
});

const unique = new Map();
for (const component of components)
  unique.set(`${component.name}@${component.version}`, component);

let audit = null;
try {
  const output = execFileSync("npm", ["audit", "--omit=dev", "--json"], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  audit = JSON.parse(output);
} catch (error) {
  try {
    audit = JSON.parse(
      error.stdout?.toString() || error.output?.[1]?.toString() || "{}",
    );
  } catch {
    audit = { error: "npm audit could not be parsed" };
  }
}

const vulnerabilitySummary = audit?.metadata?.vulnerabilities || null;
const auditAvailable =
  vulnerabilitySummary !== null &&
  ["low", "moderate", "high", "critical", "total"].every(
    (key) =>
      Number.isInteger(vulnerabilitySummary[key]) &&
      vulnerabilitySummary[key] >= 0,
  );
const critical = vulnerabilitySummary?.critical || 0;
const high = vulnerabilitySummary?.high || 0;

const incompatible = [...unique.values()].filter(
  (component) =>
    component.status === "Incompatible" || component.status === "Restricted",
);
const review = [...unique.values()].filter(
  (component) => component.status === "Review Required",
);
const blocked =
  !auditAvailable || critical > 0 || high > 0 || incompatible.length > 0;

const sbomComponents = [...unique.values()].map((component) => ({
  "bom-ref": `${component.name}@${component.version}`,
  type: "library",
  name: component.name,
  version: component.version,
  properties: [
    { name: "vibesync:type", value: component.type },
    { name: "vibesync:status", value: component.status },
    { name: "vibesync:commercial-use", value: component.commercialUse },
  ],
  licenses:
    component.license === "UNKNOWN"
      ? []
      : [
          {
            license:
              approved.has(component.license) ||
              ["OFL-1.1", "MPL-2.0", "CC-BY-4.0", "CC-BY-SA-4.0"].includes(
                component.license,
              )
                ? { id: component.license }
                : { name: component.license },
          },
        ],
  evidence: {
    occurrences: (component.licenseFiles || []).map((path) => ({
      location: path,
    })),
  },
}));

const timestamp = new Date().toISOString();
const sbom = {
  bomFormat: "CycloneDX",
  specVersion: "1.6",
  serialNumber: `urn:uuid:${randomUUID()}`,
  version: 1,
  metadata: {
    timestamp,
    component: {
      type: "application",
      name: rootPackage.name,
      version: rootPackage.version,
    },
  },
  components: sbomComponents,
};

const report = {
  schemaVersion: 1,
  generatedAt: timestamp,
  application: { name: rootPackage.name, version: rootPackage.version },
  decision: blocked
    ? "BLOCKED"
    : review.length > 0
      ? "REVIEW_REQUIRED"
      : "APPROVED",
  summary: {
    auditAvailable,
    approved: [...unique.values()].filter(
      (component) => component.status === "Approved",
    ).length,
    reviewRequired: review.length,
    restrictedOrIncompatible: incompatible.length,
    vulnerabilities: vulnerabilitySummary,
  },
  blockers: [
    ...(!auditAvailable
      ? [
          {
            name: "Dependency audit",
            status: "Blocked",
            reason:
              "No valid vulnerability report was returned; security status is unknown",
          },
        ]
      : []),
    ...incompatible.map((component) => ({
      name: component.name,
      status: component.status,
      reason: component.commercialUse,
    })),
  ],
  reviewItems: review.map((component) => ({
    name: component.name,
    status: component.status,
    reason: component.commercialUse,
  })),
  components: [...unique.values()],
  legalReviewRequired: true,
  claim:
    "No copyright-free, legal-immune, or zero-objection guarantee is made.",
};

const complianceDirectory = join(root, "compliance");
mkdirSync(complianceDirectory, { recursive: true });
writeFileSync(
  join(complianceDirectory, "components.json"),
  JSON.stringify(report, null, 2) + "\n",
);
writeFileSync(
  join(complianceDirectory, "sbom.cdx.json"),
  JSON.stringify(sbom, null, 2) + "\n",
);
writeFileSync(
  join(complianceDirectory, "release-gate.json"),
  JSON.stringify(
    {
      decision: report.decision,
      blocked,
      auditAvailable,
      critical,
      high,
      incompatible: incompatible.length,
      review: review.length,
      report: "compliance/components.json",
      sbom: "compliance/sbom.cdx.json",
    },
    null,
    2,
  ) + "\n",
);
writeFileSync(
  join(root, "public", "compliance.json"),
  JSON.stringify(report, null, 2) + "\n",
);
writeFileSync(
  join(root, "public", "sbom.cdx.json"),
  JSON.stringify(sbom, null, 2) + "\n",
);

console.log(
  JSON.stringify(
    report.decision === "BLOCKED"
      ? report
      : { decision: report.decision, summary: report.summary },
    null,
    2,
  ),
);
if (process.argv.includes("--fail") && blocked) process.exitCode = 2;
