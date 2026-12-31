import assert from "node:assert/strict";
import {
  lstatSync,
  readdirSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
  existsSync,
  copyFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { zipSync, unzipSync } from "fflate";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const version = JSON.parse(
  readFileSync(join(root, "package.json"), "utf8"),
).version;
const output = join(root, "release");
mkdirSync(output, { recursive: true });
const staging = mkdtempSync(join(output, ".staging-"));
execFileSync(
  process.execPath,
  [join(root, "scripts/offline.mjs"), join(root, "offline")],
  { stdio: "inherit" },
);
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const date = new Date("2000-01-01T00:00:00Z");
const records = [];
const sourceOnly = process.argv.includes("--source-only");
const excludedDirectories = new Set([
  "node_modules",
  ".git",
  ".gradle",
  "build",
  "DerivedData",
  "Pods",
  "output",
  "xcuserdata",
  ".build",
  ".swiftpm",
  "capacitor-cordova-android-plugins",
  "capacitor-cordova-ios-plugins",
]);
const generated = [
  "android/app/src/main/assets/",
  "ios/App/App/public/",
  "ios/App/App/capacitor.config.json",
  "ios/App/App/config.xml",
  "android/app/src/main/res/xml/config.xml",
];
const forbidden = (name) =>
  (/(?:^|\/)(?:\.env(?:\..+)?|local\.properties|\.DS_Store)$/.test(name) &&
    name !== ".env.example") ||
  /\.(?:keystore|jks|p12|pfx|pem|key|p8|mobileprovision|apk|aab)$/i.test(name);

function collect(directory, prefix = "", filter = () => true) {
  const files = {};
  for (const name of readdirSync(directory).sort()) {
    const full = join(directory, name);
    const key = prefix ? `${prefix}/${name}` : name;
    const stat = lstatSync(full);
    if (!filter(key, name, stat)) continue;
    if (stat.isSymbolicLink())
      throw new Error(`Refusing to package a symlink: ${key}`);
    if (stat.isDirectory()) Object.assign(files, collect(full, key, filter));
    else if (stat.isFile())
      files[key] = [
        readFileSync(full),
        { mtime: date, os: 3, attrs: (stat.mode << 16) >>> 0 },
      ];
  }
  return files;
}

function archive(name, files) {
  const bytes = zipSync(files, { level: 6, mtime: date });
  const extracted = unzipSync(bytes);
  assert.deepEqual(Object.keys(extracted).sort(), Object.keys(files).sort());
  for (const [path, value] of Object.entries(files))
    assert.equal(
      digest(extracted[path]),
      digest(Array.isArray(value) ? value[0] : value),
      path,
    );
  writeFileSync(join(staging, name), bytes);
  records.push({
    file: name,
    bytes: bytes.length,
    sha256: digest(bytes),
    files: Object.keys(files).length,
    integrity: "verified",
  });
}

const directories = [
  "public",
  "docs",
  "mobile",
  "android",
  "ios",
  "scripts",
  "notices",
  "compliance",
  ".github",
];
const source = {};
for (const directory of directories)
  Object.assign(
    source,
    collect(
      join(root, directory),
      directory,
      (key, name, stat) =>
        !forbidden(key) &&
        !(stat.isDirectory() && excludedDirectories.has(name)) &&
        !generated.some((prefix) => key.startsWith(prefix)),
    ),
  );
for (const name of [
  "README.md",
  "MOBILE.md",
  "API.md",
  "STATUS.md",
  "LICENSE",
  "NOTICE",
  "THIRD_PARTY_LICENSES.md",
  "PRIVACY_POLICY.md",
  "TERMS_OF_SERVICE.md",
  "COPYRIGHT_POLICY.md",
  "ACCEPTABLE_USE_POLICY.md",
  "MUSIC_LICENSING.md",
  "SECURITY.md",
  "COMPLIANCE_REPORT.md",
  "TRADEMARK_NOTES.md",
  "START-HERE.txt",
  "Dockerfile",
  "docker-compose.yml",
  "nginx.conf",
  "package.json",
  "package-lock.json",
  "capacitor.config.json",
  "test.cjs",
  "test.sh",
  ".env.example",
  ".gitignore",
  ".dockerignore",
])
  source[name] = [
    readFileSync(join(root, name)),
    {
      mtime: date,
      os: 3,
      attrs: (lstatSync(join(root, name)).mode << 16) >>> 0,
    },
  ];
assert(Object.keys(source).every((name) => !forbidden(name)));
assert(
  source["public/studio.js"] &&
    source["public/auto.js"] &&
    source["public/director.js"] &&
    source["public/music/rights.json"] &&
    source["public/model.onnx"] &&
    source["ios/App/App/StudioExport.swift"] &&
    source["android/app/src/main/java/app/vibesync/studio/StudioExport.java"],
);
archive(
  `VibeSync-${version}-Source.zip`,
  Object.fromEntries(
    Object.entries(source).map(([name, value]) => [
      `VibeSync-${version}/${name}`,
      value,
    ]),
  ),
);
const web = {
  ...collect(join(root, "public")),
  ...collect(join(root, "notices"), "notices"),
  ".nojekyll": new Uint8Array(),
};
archive(`VibeSync-${version}-Web.zip`, web);

const offline = join(root, "offline/VibeSync.html");
if (existsSync(offline)) {
  const name = `VibeSync-${version}-Offline.html`;
  copyFileSync(offline, join(staging, name));
  const bytes = readFileSync(offline);
  records.push({
    file: name,
    bytes: bytes.length,
    sha256: digest(bytes),
    integrity: "copied exactly",
  });
}

const native = {
  android: {
    status: "not built",
    reason:
      "Requires Android SDK 36/build tools and owner-accepted SDK licence; no placeholder binaries are provided.",
  },
  ios: { status: "source project included" },
};
if (!sourceOnly) {
  const prepared = collect(join(root, "www"));
  const simulator = join(
    root,
    "ios/DerivedData/Build/Products/Debug-iphonesimulator/App.app",
  );
  if (existsSync(simulator)) {
    const nativeVersion = execFileSync(
      "plutil",
      [
        "-extract",
        "CFBundleShortVersionString",
        "raw",
        "-o",
        "-",
        join(simulator, "Info.plist"),
      ],
      { encoding: "utf8" },
    ).trim();
    assert.equal(
      nativeVersion,
      version.split("-")[0],
      "The simulator build has a stale version",
    );
    for (const [name, value] of Object.entries(prepared))
      assert.equal(
        digest(readFileSync(join(simulator, "public", name))),
        digest(value[0]),
        `Stale iOS asset: ${name}`,
      );
    archive(
      `VibeSync-${version}-iOS-Simulator.zip`,
      collect(simulator, "VibeSync.app"),
    );
    native.ios = {
      status: "unsigned simulator build packaged",
      webAssets: Object.keys(prepared).length,
      physicalDevice: "not tested; device signing required",
    };
  }
  const packages = [
    [
      "android/app/build/outputs/apk/debug/app-debug.apk",
      "assets/public/",
      "Android-Test.apk",
    ],
    [
      "android/app/build/outputs/bundle/release/app-release.aab",
      "base/assets/public/",
      "Android-Unsigned.aab",
    ],
  ];
  for (const [file, prefix, suffix] of packages) {
    if (!existsSync(join(root, file))) continue;
    const bytes = readFileSync(join(root, file));
    const contents = unzipSync(bytes);
    for (const [name, value] of Object.entries(prepared))
      assert.equal(
        digest(contents[prefix + name]),
        digest(value[0]),
        `Stale Android asset: ${name}`,
      );
    const destination = `VibeSync-${version}-${suffix}`;
    copyFileSync(join(root, file), join(staging, destination));
    records.push({
      file: destination,
      bytes: bytes.length,
      sha256: digest(bytes),
      integrity: "native web assets verified",
    });
    native.android[suffix] = "packaged";
    native.android.status = "available verified artifacts packaged";
  }
}
const manifest = {
  version,
  created: new Date().toISOString(),
  sourceFiles: Object.keys(source).length,
  webFiles: Object.keys(web).length,
  packages: records,
  native,
  sourceOnly,
};
writeFileSync(
  join(staging, "manifest.json"),
  JSON.stringify(manifest, null, 2) + "\n",
);
for (const record of records)
  renameSync(join(staging, record.file), join(output, record.file));
renameSync(join(staging, "manifest.json"), join(output, "manifest.json"));
rmSync(staging, { recursive: true });
console.log(JSON.stringify(manifest, null, 2));
