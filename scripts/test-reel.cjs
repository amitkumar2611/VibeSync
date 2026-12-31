const test = require("node:test");
const assert = require("node:assert/strict");
const reel = require("../public/reel.js");
const fs = require("node:fs");
const vm = require("node:vm");
const catalog = vm.runInNewContext(
  fs.readFileSync(require.resolve("../public/catalog.js"), "utf8") +
    "\n({ tracks, moods, languages, genres, rank, searchTracks, browseTracks, songCollections })",
);

test("compliance cannot pass when the dependency audit is unavailable", () => {
  const { spawnSync } = require("node:child_process");
  const { pathToFileURL } = require("node:url");
  const script = pathToFileURL(require.resolve("./compliance.mjs")).href;
  const run = spawnSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `
    import fs from 'node:fs';
    import childProcess from 'node:child_process';
    import { syncBuiltinESMExports } from 'node:module';
    fs.writeFileSync = () => {};
    childProcess.execFileSync = () => JSON.stringify({ error: 'Offline audit fixture' });
    syncBuiltinESMExports();
    process.argv.push('--fail');
    await import(${JSON.stringify(script)});
  `,
    ],
    { encoding: "utf8" },
  );
  assert.equal(run.status, 2, run.stderr);
  const report = JSON.parse(run.stdout);
  assert.equal(report.decision, "BLOCKED");
  assert.equal(report.summary.auditAvailable, false);
  assert(
    report.blockers.some((blocker) => blocker.name === "Dependency audit"),
  );
});

test("mixed photo and video reels retain every source and have the requested length", () => {
  const media = [
    { id: "photo-one", name: "Mountain", video: false },
    { id: "video-one", name: "Trail", video: true, duration: 2 },
    { id: "photo-two", name: "Sunset", video: false },
  ];
  const project = reel.create(media, 30);
  assert.deepEqual(
    project.clips.map((clip) => clip.mediaId),
    media.map((item) => item.id),
  );
  assert.equal(project.clips[1].duration, 2);
  assert.equal(reel.duration(project), 30);
  assert.equal(reel.locate(project, 14.5).clip.mediaId, "video-one");
  assert.equal(reel.locate(project, 30).clip.mediaId, "photo-two");
});

test("ten photos and two videos form a complete 30-second reel", () => {
  const media = Array.from({ length: 10 }, (_, index) => ({
    id: `photo-${index}`,
    video: false,
  }));
  media.push(
    { id: "video-one", video: true, duration: 8 },
    { id: "video-two", video: true, duration: 6 },
  );
  const project = reel.create(media, 30);
  assert.equal(project.clips.length, 12);
  assert.equal(reel.duration(project), 30);
  reel.fit(project, 90);
  assert.equal(reel.duration(project), 90);
});

test("reordering preserves clip settings and total duration", () => {
  const project = reel.create([{ id: "first" }, { id: "second" }], 10);
  project.clips[0].text = "Opening";
  reel.move(project, 0, 1);
  assert.equal(project.clips[1].text, "Opening");
  assert.equal(reel.duration(project), 10);
  assert.throws(() => reel.move(project, -1, 0), /valid clip/);
});

test("invalid lengths and insufficient video footage are rejected without mutation", () => {
  const project = reel.create([{ id: "video", video: true, duration: 3 }], 3);
  const before = reel.copy(project);
  for (const duration of [0, -1, Infinity, NaN, 181, 10])
    assert.throws(() => reel.fit(project, duration));
  assert.deepEqual(project, before);
  assert.throws(() =>
    reel.create([{ id: "video", video: true, duration: NaN }], 5),
  );
});

test("video splitting preserves exact source boundaries and playback duration", () => {
  const project = reel.create([{ id: "video", video: true, duration: 8 }], 6);
  project.clips[0].in = 1;
  reel.split(project, 2);
  assert.equal(project.clips[0].out, 3);
  assert.equal(project.clips[1].in, 3);
  assert.equal(reel.duration(project), 6);
  assert.notEqual(project.clips[0].id, project.clips[1].id);
  assert.throws(() => reel.split(project, 0.1), /clip edge/);
});

test("duplication, deletion and undo keep independent clip properties", () => {
  const history = new reel.History(reel.create([{ id: "photo" }], 5));
  history.apply((project) => reel.duplicate(project, 0));
  const result = history.apply((project) => {
    project.clips[1].text = "Second";
  });
  assert.equal(result.clips[0].text, "");
  assert.equal(history.undo().clips[1].text, "");
  assert.equal(history.redo().clips[1].text, "Second");
  history.apply((project) => reel.remove(project, 1));
  assert.throws(() => history.apply((project) => reel.remove(project, 0)));
  assert.equal(history.current.clips.length, 1);
});

test("all platform ratios produce even encoder dimensions", () => {
  const project = reel.create([{ id: "photo" }], 5);
  for (const ratio of ["9:16", "16:9", "1:1", "4:5", "3:2"]) {
    project.ratio = ratio;
    const dimensions = reel.dimensions(project);
    assert.equal(dimensions.width % 2, 0);
    assert.equal(dimensions.height % 2, 0);
    assert.equal(Math.min(dimensions.width, dimensions.height), 720);
  }
  project.resolution = 2160;
  project.ratio = "9:16";
  const ultraHD = reel.dimensions(project);
  assert.equal(ultraHD.width % 2, 0);
  assert.equal(ultraHD.height % 2, 0);
  assert.equal(ultraHD.width, 2160);
  assert.equal(ultraHD.height, 3840);
  project.ratio = "0:16";
  assert.throws(() => reel.dimensions(project));
});

test("beat alignment uses actual candidate beats and preserves reel duration", () => {
  const project = reel.create(
    [{ id: "first" }, { id: "second" }, { id: "third" }],
    9,
  );
  reel.align(project, [0.6, 1.3, 2.9, 4.1, 6.2, 7.8]);
  assert.equal(project.clips[0].duration, 2.9);
  assert.equal(project.clips[1].duration, 3.3000000000000003);
  assert.equal(reel.duration(project), 9);
  assert.throws(() => reel.align(project, []), /No usable beat/);
});

test("catalog searches use actual title, artist, album and language metadata", () => {
  assert.equal(catalog.searchTracks("Ilahi")[0].title, "Ilahi");
  assert(
    catalog
      .searchTracks("Arijit Singh")
      .every((track) => track.artist.includes("Arijit Singh")),
  );
  assert(
    catalog
      .searchTracks("peaceful Hindi songs")
      .every(
        (track) => track.lang === "Hindi" && track.tags.includes("Peaceful"),
      ),
  );
  assert.equal(
    catalog.searchTracks("a recording not in the catalog 739148").length,
    0,
  );
  assert.equal(
    catalog.rank("Unknown", catalog.languages[0], catalog.genres[0], []).length,
    0,
  );
  assert.equal(
    catalog.rank(
      "Party",
      catalog.languages[0],
      catalog.genres[0],
      [],
      "Fast",
      "Ilahi",
    )[0].title,
    "Ilahi",
  );
});

test("Indian and Bollywood catalog collections do not require media or a matching mood", () => {
  const indian = catalog.browseTracks();
  const bollywood = catalog.browseTracks({ collection: "Bollywood" });
  const regional = catalog.browseTracks({ collection: "Regional" });
  assert.equal(indian.length, 21);
  assert.equal(bollywood.length, 6);
  assert.equal(regional.length, 15);
  assert(
    bollywood.every(
      (track) => track.lang === "Hindi" && track.genre === "Film",
    ),
  );
  assert.equal(
    catalog.browseTracks({ collection: "All songs" }).length,
    catalog.tracks.length,
  );
  assert.equal(new Set(indian.map((track) => track.lang)).size, 8);
  assert.equal(catalog.searchTracks("Indian songs").length, 21);
  for (const query of ["Bollywood", "Ballywood", "bolly songs"])
    assert.deepEqual(
      Array.from(catalog.searchTracks(query), (track) => track.id),
      Array.from(bollywood, (track) => track.id),
    );
  assert.equal(
    catalog.browseTracks({ language: "Telugu", query: "Naatu" })[0].title,
    "Naatu Naatu",
  );
  assert.equal(
    catalog.browseTracks({ collection: "Bollywood", query: "Arijit" })[0].title,
    "Ilahi",
  );
  assert.equal(
    catalog.browseTracks({ collection: "Regional", language: "Hindi" }).length,
    0,
  );
  assert.equal(catalog.browseTracks({ collection: "Unknown" }).length, 0);
});

test("native export estimates respect the actual bridge transfer limit", () => {
  const project = reel.create([{ id: "photo" }], 180);
  project.resolution = 1080;
  project.quality = "high";
  assert.equal(
    reel.exportBudget(project, true).maximumBytes,
    128 * 1024 * 1024,
  );
  assert.equal(reel.exportBudget(project, true).fits, false);
  project.resolution = 720;
  project.quality = "compact";
  assert.equal(reel.exportBudget(project, true).fits, true);
});

test("development server accepts canonical roots while blocking outside and private files", async () => {
  const path = require("node:path");
  const { pathToFileURL } = require("node:url");
  const directory = fs.mkdtempSync(
    path.join(require("node:os").tmpdir(), "vibesync-server-"),
  );
  const publicRoot = path.join(directory, "public");
  fs.mkdirSync(publicRoot);
  fs.writeFileSync(path.join(publicRoot, "index.html"), "VibeSync test");
  fs.writeFileSync(path.join(publicRoot, ".env"), "private test fixture");
  fs.writeFileSync(path.join(directory, "outside.txt"), "outside test fixture");
  if (process.platform !== "win32")
    fs.symlinkSync(
      path.join(directory, "outside.txt"),
      path.join(publicRoot, "outside.txt"),
    );
  const { createStaticServer } = await import(
    pathToFileURL(require.resolve("./serve.mjs"))
  );
  const server = createStaticServer(publicRoot);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const home = await fetch(base + "/");
    assert.equal(home.status, 200);
    assert.equal(await home.text(), "VibeSync test");
    const prefix = await fetch(base + "/", { headers: { Range: "bytes=0-1" } });
    assert.equal(prefix.status, 206);
    assert.equal(prefix.headers.get("content-range"), "bytes 0-1/13");
    assert.equal(await prefix.text(), "Vi");
    const suffix = await fetch(base + "/", { headers: { Range: "bytes=-4" } });
    assert.equal(suffix.status, 206);
    assert.equal(await suffix.text(), "test");
    const head = await fetch(base + "/", {
      method: "HEAD",
      headers: { Range: "bytes=9-" },
    });
    assert.equal(head.status, 206);
    assert.equal(head.headers.get("content-length"), "4");
    assert.equal(await head.text(), "");
    for (const value of [
      "bytes=99-",
      "bytes=3-1",
      "bytes=-0",
      "bytes=0-1,3-4",
      "bytes=99999999999999999999-",
    ])
      assert.equal(
        (await fetch(base + "/", { headers: { Range: value } })).status,
        416,
      );
    assert.equal((await fetch(base + "/.env")).status, 403);
    assert.equal((await fetch(base + "/outside.txt")).status, 404);
    assert.equal((await fetch(base + "/", { method: "POST" })).status, 405);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
