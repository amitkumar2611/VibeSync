const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const reel = require("../public/reel.js");
const director = require("../public/director.js");
const catalog = vm.runInNewContext(
  fs.readFileSync(require.resolve("../public/catalog.js"), "utf8") +
    "\n({ beds })",
);
test("cinematic themes have complete local photo and real-preview assets", () => {
  const home = vm.runInNewContext(
    fs.readFileSync(require.resolve("../public/home.js"), "utf8") +
      "\nVibeHome.scenes",
  );
  const sources = JSON.parse(
    fs.readFileSync(require.resolve("../public/home/sources.json"), "utf8"),
  );
  const rights = JSON.parse(
    fs.readFileSync(require.resolve("../public/home/rights.json"), "utf8"),
  );
  assert.equal(home.length, 12);
  assert.equal(new Set(home.map((scene) => scene.label)).size, 7);
  assert.deepEqual(
    Array.from(home, (scene) => scene.id),
    sources.photos.map((photo) => photo.id),
  );
  for (const scene of home) {
    assert(scene.bed >= 0 && scene.bed < catalog.beds.length);
    const record = rights.photos.find((photo) => photo.id === scene.id);
    assert(record.files.some((file) => file.file === `${scene.id}.mp4`));
    for (const file of record.files)
      assert(fs.existsSync(require.resolve("../public/home/" + file.file)));
  }
});

const photo = (id, overrides = {}) => ({
  id,
  name: id,
  video: false,
  scene: "Outdoor adventure",
  mood: "Travel",
  autoMood: "Travel",
  pace: "Medium",
  tone: "Soft light · Warm",
  metrics: { light: 130, warmth: 18, vividness: 70, sharpness: 1.2, motion: 0 },
  signature: Array.from(
    { length: 64 },
    (_, index) => (index * 37 + id.charCodeAt(0) * 29 + id.length * 11) % 255,
  ),
  focus: { x: 0.5, y: 0.45 },
  captured: 1000 + id.length,
  ...overrides,
});
const video = (id, duration, overrides = {}) => ({
  ...photo(id, overrides),
  video: true,
  duration,
  suggestedStart: 1,
  sceneChanges: [{ time: 2, strength: 40 }],
  metrics: { light: 120, warmth: 5, vividness: 60, sharpness: 1, motion: 25 },
  ...overrides,
});

test("the director plans a complete, platform-legal reel from mixed media", () => {
  const media = [
    photo("a"),
    photo("b", {
      scene: "Coast or water",
      mood: "Peaceful",
      autoMood: "Peaceful",
    }),
    video("clip", 12),
    photo("c", {
      scene: "Concentrated warm lights",
      metrics: {
        light: 60,
        warmth: 30,
        vividness: 50,
        sharpness: 1,
        motion: 0,
      },
    }),
  ];
  const result = director.plan(media, {
    platform: "Instagram Reel",
    beds: catalog.beds,
  });
  assert.equal(result.project.clips.length, 4);
  assert.equal(result.project.ratio, "9:16");
  assert.equal(result.project.resolution, 1080);
  assert.equal(result.spec.name, "Instagram Reel");
  const total = reel.duration(result.project);
  assert(total >= 12 && total <= 30, `duration ${total}`);
  // Scenery opens, the warm low-light frame closes the arc.
  assert.equal(result.project.clips[0].mediaId, "a");
  assert.equal(result.project.clips.at(-1).mediaId, "c");
  const clip = result.project.clips.find((entry) => entry.kind === "video");
  assert(clip.in >= 0 && clip.out <= 12 && clip.out - clip.in >= 0.25);
  assert.equal(clip.animation, "none");
  for (const entry of result.project.clips) {
    assert(entry.brightness >= 0.88 && entry.brightness <= 1.18);
    assert(entry.saturation >= 0.75 && entry.saturation <= 1.2);
    assert(entry.duration >= reel.minimumClip);
    assert(entry.duration <= reel.capacity(entry) + 0.001);
  }
  assert(result.decisions.some((line) => /^Style:/.test(line)));
  assert(
    result.captions.hashtags.length >= 4 &&
      result.captions.hashtags.length <= 12,
  );
  assert(result.captions.hashtags.every((tag) => /^#\w+$/.test(tag)));
  assert.equal(result.captions.alternatives.length, 8);
  assert(Number.isInteger(result.project.audio.bed));
  reel.dimensions(result.project);
});

test("explicit occasions, requested lengths and destinations change the plan", () => {
  const media = Array.from({ length: 6 }, (_, index) => photo(`p${index}`));
  const family = director.plan(media, {
    occasion: "Family gathering",
    beds: catalog.beds,
  });
  assert.equal(family.style.id, "family-memories");
  assert(family.decisions.some((line) => /upload order/.test(line)));
  const status = director.plan(media, {
    platform: "WhatsApp Status",
    seconds: 90,
    beds: catalog.beds,
  });
  assert.equal(status.spec.maximumSeconds, 30);
  assert(reel.duration(status.project) <= 30);
  const landscape = director.plan(media, {
    platform: "LinkedIn",
    beds: catalog.beds,
  });
  assert.equal(landscape.project.ratio, "16:9");
  const reduced = director.plan(media, {
    reducedMotion: true,
    beds: catalog.beds,
  });
  assert(
    reduced.project.clips.every(
      (clip) => clip.animation === "none" && clip.transition === "cut",
    ),
  );
});

test("fill-frame crops retain detected faces or preserve the full image when they cannot fit", () => {
  const portrait = photo("portrait", {
    width: 1200,
    height: 1600,
    faces: [{ x: 0.1, y: 0.2, width: 0.25, height: 0.3 }],
  });
  const filled = director.plan([portrait], {
    beds: catalog.beds,
    framing: "cover",
  });
  const clip = filled.project.clips[0];
  assert.equal(clip.fit, "cover");
  assert.equal(clip.animation, "none");
  const visible = 9 / 16 / (1200 / 1600);
  const left = ((1 - clip.panX) * (1 - visible)) / 2;
  assert(left <= 0.1 && left + visible >= 0.35);
  const group = director.plan(
    [
      photo("group", {
        width: 1600,
        height: 900,
        faces: [
          { x: 0.02, y: 0.2, width: 0.2, height: 0.3 },
          { x: 0.75, y: 0.2, width: 0.2, height: 0.3 },
        ],
      }),
    ],
    { beds: catalog.beds, framing: "cover" },
  );
  assert.equal(group.project.clips[0].fit, "contain");
  assert.equal(
    director.plan([portrait], { framing: "contain" }).project.clips[0].fit,
    "contain",
  );
});

test("short video-only uploads never request more footage than exists", () => {
  for (const [scene, mood, expected] of [
    ["Wedding details", "Romantic", "romantic"],
    ["Vehicle", "Energetic", "energetic"],
    ["Wildlife", "Peaceful", "peaceful"],
    ["Portrait", "Cinematic", "cinematic"],
    ["Group portrait", "Emotional", "friendship"],
  ]) {
    const planned = director.plan(
      [photo("subject", { scene, mood, autoMood: mood })],
      { beds: catalog.beds },
    );
    assert.equal(planned.style.id, expected);
  }
  const single = director.plan([photo("single")], { beds: catalog.beds });
  assert(
    reel.duration(single.project) >= 4 && reel.duration(single.project) <= 8,
  );
  const result = director.plan([video("short", 2)], { beds: catalog.beds });
  assert(reel.duration(result.project) <= 2.001);
  assert(reel.duration(result.project) >= 1);
});

test("near-duplicate and unusable photos are removed, but never every file", () => {
  const signature = Array.from({ length: 64 }, (_, index) => index * 3);
  const media = [
    photo("sharp", {
      signature,
      metrics: {
        light: 120,
        warmth: 0,
        vividness: 60,
        sharpness: 2,
        motion: 0,
      },
    }),
    photo("softer twin", {
      signature: signature.map((value) => value + 2),
      metrics: {
        light: 120,
        warmth: 0,
        vividness: 60,
        sharpness: 1,
        motion: 0,
      },
    }),
    photo("black", {
      metrics: {
        light: 4,
        warmth: 0,
        vividness: 2,
        sharpness: 0.01,
        motion: 0,
      },
    }),
    photo("different", { signature: signature.map((value) => 255 - value) }),
  ];
  const curated = director.curate(media);
  assert.deepEqual(
    curated.kept.map((item) => item.id),
    ["sharp", "different"],
  );
  assert.equal(curated.removed.length, 2);
  const single = director.curate([
    photo("only", {
      metrics: { light: 2, warmth: 0, vividness: 1, sharpness: 0, motion: 0 },
    }),
  ]);
  assert.equal(single.kept.length, 1);
});

test("variants make genuinely different editing decisions", () => {
  const media = [photo("a"), photo("b"), video("v", 8), photo("c"), photo("d")];
  const variants = director.variants(media, { beds: catalog.beds });
  assert.equal(variants.length, 6);
  assert.equal(variants[0].pick, true);
  assert.equal(new Set(variants.map((variant) => variant.style.id)).size, 6);
  const durations = new Set(
    variants.map((variant) => reel.duration(variant.project).toFixed(1)),
  );
  assert(durations.size >= 3, [...durations].join(","));
  const transitions = new Set(
    variants.map((variant) => variant.project.clips[1].transition),
  );
  assert(transitions.size >= 2);
  const trending = variants.find((variant) => variant.style.id === "trending");
  assert(reel.duration(trending.project) <= 15);
  assert(/No live trend data/.test(trending.style.summary));
  assert(
    new Set(variants.map((variant) => variant.project.audio.bed)).size >= 3,
  );
});

test("soundtracks stay relevant while rotating recent choices and respecting optional language", () => {
  assert.equal(catalog.beds.length, 20);
  const summary = director.profile([photo("coast", { mood: "Peaceful" })]);
  const style = director.styleById.peaceful;
  const recent = [];
  for (let index = 0; index < 6; index++) {
    const bed = director.musicChoice(
      style,
      summary,
      catalog.beds,
      null,
      recent,
      "Hindi",
    );
    assert(!recent.includes(bed));
    assert(
      style.musicMoods.some((mood) =>
        catalog.beds[bed][3].split(" ").includes(mood),
      ),
    );
    recent.push(bed);
  }
  assert(catalog.beds[recent[0]][4]?.regions.includes("Hindi"));
  const variants = director.variants([photo("new")], {
    beds: catalog.beds,
    excludeBeds: recent,
  });
  assert(!recent.includes(variants[0].project.audio.bed));
  const storage = new Map();
  const preferences = director.createPreferences({
    getItem: (key) => storage.get(key),
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  });
  assert.equal(preferences.record({ type: "accepted", bed: 19 }), false);
  assert.equal(storage.size, 0);
  preferences.setConsent(true);
  preferences.record({ type: "accepted", bed: 19, language: "Telugu" });
  assert(preferences.bedBias(19) > 0);
  assert.equal(preferences.preferredLanguage(), "Telugu");
});

test("regeneration selects another relevant direction, sequence and bounded highlight", () => {
  const media = [photo("first"), video("action", 14), photo("last")];
  const original = director.plan(media, { beds: catalog.beds });
  const alternative = director.plan(media, {
    beds: catalog.beds,
    excludeStyles: [original.style.id],
    excludeBeds: [original.project.audio.bed],
    variation: 1,
  });
  assert.notEqual(alternative.style.id, original.style.id);
  assert.notEqual(alternative.project.audio.bed, original.project.audio.bed);
  assert.notDeepEqual(
    alternative.project.clips.map((clip) => clip.mediaId),
    original.project.clips.map((clip) => clip.mediaId),
  );
  const clip = alternative.project.clips.find((item) => item.kind === "video");
  assert(clip.in >= 0 && clip.out <= 14);
  assert(clip.duration <= reel.capacity(clip) + 0.001);
  assert.equal(alternative.project.framing, "contain");
  assert.equal(
    alternative.project.clips.some((item) => item.fit === "cover"),
    false,
  );
  const reduced = director.plan(media, {
    beds: catalog.beds,
    variation: 2,
    reducedMotion: true,
  });
  assert(
    reduced.project.clips.every(
      (item) => item.animation === "none" && item.transition === "cut",
    ),
  );
});

test("on-device face detection, protected cleanup and global motion have real positive and negative controls", async () => {
  const cv = await require("@techstark/opencv-js");
  const enhance = require("../public/enhance.js");
  const engine = enhance.create(
    cv,
    fs.readFileSync(require.resolve("../public/face-detection.onnx")),
  );
  const { execFileSync } = require("node:child_process");
  const image = {
    width: 320,
    height: 320,
    data: new Uint8ClampedArray(
      execFileSync("ffmpeg", [
        "-nostdin",
        "-v",
        "error",
        "-i",
        require.resolve("./fixtures/astronaut.png"),
        "-vf",
        "scale=320:320",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgba",
        "pipe:1",
      ]),
    ),
  };
  const faces = engine.detect(image);
  assert.equal(faces.length, 1);
  assert(faces[0].confidence > 0.9);
  assert.equal(
    engine.detect({ ...image, data: new Uint8ClampedArray(image.data.length) })
      .length,
    0,
  );
  const corrected = engine.correct(image, {
    denoise: 0.2,
    sharpen: 0.15,
    faces,
  });
  const face = faces[0];
  const centre =
    (Math.floor((face.y + face.height / 2) * image.height) * image.width +
      Math.floor((face.x + face.width / 2) * image.width)) *
    4;
  assert.deepEqual(
    corrected.data.slice(centre, centre + 4),
    image.data.slice(centre, centre + 4),
  );
  const scene = (shift = 0) => {
    const data = new Uint8ClampedArray(128 * 96 * 4);
    for (let row = 0; row < 96; row++)
      for (let column = 0; column < 128; column++) {
        const value =
          35 +
          ((((Math.floor((column - shift) / 12) * 47 +
            Math.floor(row / 12) * 73) %
            180) +
            180) %
            180);
        const index = (row * 128 + column) * 4;
        data.set([value, value, value, 255], index);
      }
    return { width: 128, height: 96, data };
  };
  const movement = engine.motion(scene(), scene(2));
  assert(
    movement && Math.abs(movement.x * 128 - 2) < 0.4,
    JSON.stringify(movement),
  );
  assert(movement.confidence >= 0.75);
  const blank = {
    width: 128,
    height: 96,
    data: new Uint8ClampedArray(128 * 96 * 4),
  };
  assert.equal(engine.motion(blank, blank), null);
  const still = Array.from({ length: 12 }, (_, index) => ({
    time: index / 8,
    x: index * 0.01,
    y: 0,
  }));
  assert.equal(enhance.smoothPath(still), null);
  const jittered = still.map((sample, index) => ({
    ...sample,
    x: sample.x + (index % 2 ? 0.012 : -0.012),
  }));
  const correction = enhance.smoothPath(jittered);
  assert(
    correction &&
      correction.every(
        (sample) => Math.abs(sample.x) <= 0.027 && Math.abs(sample.y) <= 0.027,
      ),
  );
  assert(Math.abs(correction[6].x) > 0.004);
  const noisy = {
    width: 32,
    height: 32,
    data: new Uint8ClampedArray(32 * 32 * 4).fill(128),
  };
  for (let index = 0; index < noisy.data.length; index += 4) {
    noisy.data[index + 3] = 255;
    if (index % 28 === 0) noisy.data[index] = 220;
  }
  const clean = engine.correct(noisy, { denoise: 0.2 });
  const deviation = (data) =>
    data.reduce(
      (sum, value, index) => sum + (index % 4 === 0 ? (value - 128) ** 2 : 0),
      0,
    );
  assert(deviation(clean.data) < deviation(noisy.data));
  engine.close();
});

test("the quality review fails incomplete or illegal outputs and passes sound ones", () => {
  const good = director.review({
    platform: "Instagram Reel",
    duration: 15,
    width: 1080,
    height: 1920,
    hasPicture: true,
    audioCodec: "aac",
    audioPeak: 0.7,
    audioRms: 0.1,
    blackFrames: 0,
    sampledFrames: 5,
    beatScore: 0.75,
    shortestClip: 1.2,
    musicFit: 2,
    styleLabel: "Cinematic",
    rightsConfirmed: true,
    licence: "Original instrumental",
  });
  assert.equal(good.passed, true);
  assert.deepEqual(good.failed, []);
  const bad = director.review({
    platform: "WhatsApp Status",
    duration: 45,
    width: 1920,
    height: 1080,
    hasPicture: false,
    audioCodec: null,
    audioPeak: 0.999,
    audioRms: 0.2,
    blackFrames: 2,
    beatScore: null,
    shortestClip: 0.1,
    musicFit: 0,
    styleLabel: "Energetic",
    rightsConfirmed: false,
  });
  assert.equal(bad.passed, false);
  for (const id of [
    "duration",
    "framing",
    "video",
    "audio",
    "clipping",
    "frames",
    "transitions",
    "rights",
  ])
    assert(bad.failed.includes(id), id);
  assert.equal(
    director.beatSyncScore(
      { clips: [{ duration: 2 }, { duration: 2 }, { duration: 2 }] },
      [2.05, 3.95],
    ),
    1,
  );
});

test("preference learning is opt-in, bounded and forgettable", () => {
  const storage = new Map();
  const memory = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  };
  const preferences = director.createPreferences(memory);
  assert.equal(
    preferences.record({ type: "accepted", style: "cinematic" }),
    false,
  );
  assert.equal(preferences.bias("cinematic"), 0);
  preferences.setConsent(true);
  for (let index = 0; index < 10; index++)
    preferences.record({
      type: "accepted",
      style: "cinematic",
      bed: 4,
      seconds: 20,
      platform: "TikTok",
    });
  assert.equal(preferences.bias("cinematic"), 1.5);
  assert.equal(preferences.preferredSeconds(), 20);
  assert.equal(preferences.preferredPlatform(), "TikTok");
  preferences.record({ type: "rejected", style: "minimal" });
  assert(preferences.bias("minimal") < 0);
  const neutral = director.profile([
    photo("x", { scene: "Uncertain", mood: "Peaceful", autoMood: "Peaceful" }),
  ]);
  const position = (rows) =>
    rows.findIndex((row) => row.style.id === "cinematic");
  assert(
    position(director.rankStyles(neutral, preferences)) <
      position(director.rankStyles(neutral)),
  );
  assert(director.rankStyles(neutral, preferences)[0].reasons.length);
  assert(!JSON.stringify([...storage.values()]).includes("signature"));
  preferences.forget();
  assert.equal(storage.size, 0);
  assert.equal(preferences.consent, false);
  const fresh = director.createPreferences(memory);
  assert.equal(fresh.bias("cinematic"), 0);
});

test("platform specifications stay conservative and carry a review date", () => {
  for (const name of director.platforms) {
    const spec = director.platformSpec(name);
    assert(spec.maximumSeconds >= 20 && spec.maximumSeconds <= 180);
    assert(spec.idealSeconds[1] <= spec.maximumSeconds);
    assert.match(spec.reviewed, /^\d{4}-\d{2}$/);
  }
  assert.equal(director.platformSpec("Unknown network").name, "Instagram Reel");
});

test("video segments, short inputs and weighted timing stay within real source bounds", () => {
  for (const duration of [0.25, 0.5, 1.01, 12]) {
    const result = director.plan(
      [video("video", duration, { suggestedStart: duration - 0.1 })],
      {
        style: "cinematic",
        beds: catalog.beds,
      },
    );
    const clip = result.project.clips[0];
    assert(clip.in >= 0 && clip.out <= duration);
    assert(clip.duration <= reel.capacity(clip));
  }
  const explicit = director.plan([video("video", 20, { suggestedStart: 19 })], {
    seconds: 15,
    beds: catalog.beds,
  });
  assert.equal(reel.duration(explicit.project), 15);
  const short = director.plan([photo("a"), photo("b"), photo("c")], {
    seconds: 0.75,
    beds: catalog.beds,
  });
  assert.equal(reel.duration(short.project), 0.75);
  assert(short.project.clips.every((clip) => clip.duration === 0.25));
});

test("variant labels, upload order and focus coordinates match their decisions", () => {
  const media = [
    photo("first", { captured: 20 }),
    photo("second", { captured: 10 }),
  ];
  assert.deepEqual(
    director
      .order(media, director.styleById.documentary)
      .map((item) => item.id),
    ["first", "second"],
  );
  for (const variant of director.variants(media, { beds: catalog.beds }))
    assert.equal(
      variant.label,
      variant.pick ? "VibeSync Pick" : variant.style.label,
    );
  const clip = director.enhance(
    {},
    photo("right", { focus: { x: 0.9, y: 0.8 } }),
    director.styleById.minimal,
  );
  assert(clip.panX < 0 && clip.panY < 0);
});

test("corrupted preferences cannot break creation or survive consent removal in another tab", () => {
  let stored = JSON.stringify({
    consent: true,
    styles: null,
    beds: [],
    platforms: "bad",
    durations: [null, -1, "2", 20],
    accepted: "wrong",
  });
  const preferences = director.createPreferences({
    getItem: () => stored,
    setItem: (_, value) => {
      stored = value;
    },
    removeItem: () => {
      stored = null;
    },
  });
  assert.equal(preferences.bias("minimal"), 0);
  assert.equal(preferences.preferredPlatform(), null);
  assert.equal(
    preferences.record({ type: "created", style: "minimal" }),
    false,
  );
  assert.equal(
    preferences.record({
      type: "accepted",
      style: "minimal",
      language: "Hindi",
    }),
    true,
  );
  assert.equal(preferences.preferredLanguage(), "Hindi");
  stored = "broken JSON";
  assert.equal(preferences.consent, false);
  stored = null;
  assert.equal(preferences.consent, false);
  assert.equal(preferences.bias("minimal"), 0);
});

test("quality tolerates a frame boundary but rejects truncated timelines", () => {
  const measurement = {
    platform: "Instagram Reel",
    duration: 0.985,
    expectedDuration: 1,
    fps: 30,
    shortestClip: 1,
  };
  assert(!director.review(measurement).failed.includes("duration"));
  assert(
    director
      .review({ ...measurement, duration: 0.5 })
      .failed.includes("duration"),
  );
});
