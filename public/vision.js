ort.env.wasm.numThreads = 1;
let model;
async function analyze(el, signal) {
  const enhancement = globalThis.VibeEnhance?.ready().catch(() => null);
  const faceSamples = [];
  let canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d", { willReadFrequently: true });
  canvas.width = canvas.height = 224;
  const video = el.tagName === "VIDEO",
    size = 224 * 224;
  let lum = 0,
    warm = 0,
    motion = 0,
    last,
    samples = [],
    vivid = 0,
    frames = video
      ? Math.min(17, Math.max(9, Math.ceil(el.duration / 3) | 1))
      : 1;
  const frameEvidence = [];
  for (let f = 0; f < frames; f++) {
    if (signal?.aborted)
      throw new DOMException("Analysis cancelled", "AbortError");
    const frameTime = video ? (el.duration * (f + 0.5)) / frames : 0;
    if (video)
      await new Promise((resolve, reject) => {
        const finish = (error) => {
          clearTimeout(timer);
          el.removeEventListener("seeked", ready);
          el.removeEventListener("error", failed);
          signal?.removeEventListener("abort", cancelled);
          if (error) reject(error);
          else resolve();
        };
        const ready = () => finish();
        const failed = () => finish(new Error("Video seek failed"));
        const cancelled = () =>
          finish(new DOMException("Analysis cancelled", "AbortError"));
        const timer = setTimeout(
          () => finish(new Error("Video seek timed out")),
          8000,
        );
        el.addEventListener("seeked", ready, { once: true });
        el.addEventListener("error", failed, { once: true });
        signal?.addEventListener("abort", cancelled, { once: true });
        if (Math.abs(el.currentTime - frameTime) < 0.0001 && el.readyState >= 2)
          ready();
        else el.currentTime = frameTime;
      });
    ctx.drawImage(el, 0, 0, 224, 224);
    if (f === 0 || f === Math.floor(frames / 2) || f === frames - 1) {
      const subject = document.createElement("canvas");
      subject.width = subject.height = 320;
      const graphics = subject.getContext("2d", { willReadFrequently: true });
      const sourceWidth = el.videoWidth || el.naturalWidth;
      const sourceHeight = el.videoHeight || el.naturalHeight;
      const scale = Math.min(320 / sourceWidth, 320 / sourceHeight);
      const width = sourceWidth * scale;
      const height = sourceHeight * scale;
      const left = (320 - width) / 2;
      const top = (320 - height) / 2;
      graphics.drawImage(el, left, top, width, height);
      faceSamples.push({
        image: graphics.getImageData(0, 0, 320, 320),
        left,
        top,
        width,
        height,
      });
    }
    let pixels = ctx.getImageData(0, 0, 224, 224).data;
    if (f % 2 === 0) samples.push(pixels);
    let frameVariation = 0;
    let frameLight = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      vivid +=
        Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) -
        Math.min(pixels[i], pixels[i + 1], pixels[i + 2]);
      lum += (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
      frameLight += (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
      warm += pixels[i] - pixels[i + 2];
      if (last) {
        const difference = Math.abs(pixels[i + 1] - last[i + 1]);
        motion += difference;
        frameVariation += difference;
      }
    }
    frameEvidence.push({
      time: frameTime,
      variation: frameVariation / size,
      light: frameLight / size,
    });
    last = pixels;
  }
  if (video) {
    el.onseeked = null;
    el.currentTime = 0;
  }
  lum /= size * frames;
  warm /= size * frames;
  motion /= size * (frames - 1 || 1);
  vivid /= size * frames;
  // Sharpness, an 8x8 luminance signature for duplicate detection and a
  // contrast-weighted focus centre, all from the first sampled frame.
  const gray = new Float32Array(size);
  const first = samples[0];
  for (let i = 0; i < size; i++)
    gray[i] = (first[i * 4] + first[i * 4 + 1] + first[i * 4 + 2]) / 3;
  let laplace = 0,
    focusX = 0,
    focusY = 0,
    focusMass = 0;
  for (let y = 1; y < 223; y++)
    for (let x = 1; x < 223; x++) {
      const j = y * 224 + x;
      const edge = Math.abs(
        4 * gray[j] - gray[j - 1] - gray[j + 1] - gray[j - 224] - gray[j + 224],
      );
      laplace += edge * edge;
      if (edge > 12) {
        focusX += x * edge;
        focusY += y * edge;
        focusMass += edge;
      }
    }
  const sharpness = Math.sqrt(laplace / (222 * 222)) / 10;
  const signature = [];
  for (let by = 0; by < 8; by++)
    for (let bx = 0; bx < 8; bx++) {
      let sum = 0;
      for (let y = 0; y < 28; y++)
        for (let x = 0; x < 28; x++)
          sum += gray[(by * 28 + y) * 224 + bx * 28 + x];
      signature.push(Math.round(sum / 784));
    }
  const focus = focusMass
    ? {
        x: Number((focusX / focusMass / 224).toFixed(3)),
        y: Number((focusY / focusMass / 224).toFixed(3)),
      }
    : { x: 0.5, y: 0.5 };
  let scene = "Uncertain",
    groups = [
      ["Wedding details", /wedding gown|groom/, "Romantic"],
      [
        "Vehicle",
        /sports car|convertible|motorcycle|motor scooter|mountain bike/,
        "Energetic",
      ],
      [
        "Wildlife",
        /\b(?:elephant|antelope|gazelle|zebra|giraffe|brown bear|polar bear|eagle|macaw|toucan|tiger(?! cat)|lion|cheetah)\b/,
        "Peaceful",
      ],
      [
        "Live performance",
        /stage|spotlight|microphone|electric guitar|drumstick|disco/,
        "Energetic",
      ],
      [
        "Outdoor adventure",
        /alp$|mountain|cliff|valley|volcano|bridge|airliner|convertible|sports car|ski slope|snowmobile/,
        "Travel",
      ],
      [
        "Coast or water",
        /seashore|sandbar|lakeside|coral reef|promontory|canoe|sailboat/,
        "Peaceful",
      ],
      [
        "City architecture",
        /skyscraper|tower|palace|dome|streetcar|traffic light/,
        "Cinematic",
      ],
      ["Garden or flowers", /daisy|rose|flower|bee eater|butterfly/, "Dreamy"],
      [
        "Celebration objects",
        /balloon|wedding gown|candle|groom|wine bottle/,
        "Party",
      ],
      [
        "Sport",
        /soccer ball|basketball|racket|baseball|surfboard|volleyball|dumbbell|barbell|balance beam|punching bag/,
        "Energetic",
      ],
      [
        "Food or dining",
        /pizza|cheeseburger|hotdog|hot pot|plate|dining table|restaurant|bakery|espresso|ice cream|bagel|pretzel|carbonara|burrito|trifle/,
        "Relaxing",
      ],
      [
        "Pets",
        /retriever|terrier|shepherd|spaniel|poodle|collie|husky|pug$|Chihuahua|malamute|beagle|hound|tabby|Persian cat|Siamese cat|Egyptian cat|hamster|guinea pig/i,
        "Relaxing",
      ],
      [
        "Road travel",
        /minivan|jeep|motor scooter|motorcycle|recreational vehicle|station wagon|mountain bike/,
        "Travel",
      ],
    ].map(([name, re, mood]) => ({ name, re, mood, mass: 0 }));
  let detected;

  try {
    // Drop a rejected load so the next analysis retries instead of staying
    // in color-only mode for the rest of the session.
    model ??= Promise.all([
      ort.InferenceSession.create("model.onnx"),
      fetch("labels.txt")
        .then((response) => {
          if (!response.ok) throw new Error("Scene labels are unavailable");
          return response.text();
        })
        .then((s) => s.split("\n")),
    ]).catch((e) => {
      model = null;
      throw e;
    });
    let [net, labels] = await model,
      x = new Float32Array(size * 3);
    for (const data of samples) {
      if (signal?.aborted)
        throw new DOMException("Analysis cancelled", "AbortError");
      for (let c = 0; c < 3; c++)
        for (let i = 0; i < size; i++)
          x[c * size + i] =
            (data[i * 4 + c] / 255 - [0.485, 0.456, 0.406][c]) /
            [0.229, 0.224, 0.225][c];
      let y = (
        await net.run({
          [net.inputNames[0]]: new ort.Tensor("float32", x, [1, 3, 224, 224]),
        })
      )[net.outputNames[0]].data;
      let max = Math.max(...y);
      let total = y.reduce((s, n) => s + Math.exp(n - max), 0);
      for (let j = 0; j < y.length; j++) {
        let group = groups.find((g) => g.re.test(labels[j]));
        if (group) group.mass += Math.exp(y[j] - max) / total / samples.length;
      }
    }
    let top = groups.sort((a, b) => b.mass - a.mass)[0];
    if (top.mass > 0.19) {
      scene = top.name;
      detected = top.mood;
    }
  } catch (e) {
    if (e.name === "AbortError") throw e;
    console.warn(e);
    scene = "Color analysis only";
  }
  // A concentrated pool of light against a dark surround can resemble a volcano.
  let center = 0,
    count = 0;
  for (const frame of samples)
    for (let y = 79; y < 145; y++)
      for (let x = 79; x < 145; x++) {
        let j = (224 * y + x) * 4;
        center += (frame[j] + frame[j + 1] + frame[j + 2]) / 3;
        count++;
      }
  if (lum < 112 && center / count > lum + 75 && warm > 12) {
    scene = "Concentrated warm lights";
    detected = "Energetic";
  }
  let faces = [];
  let subjectDetection = "unavailable";
  try {
    const engine = await enhancement;
    if (signal?.aborted)
      throw new DOMException("Analysis cancelled", "AbortError");
    if (engine) {
      subjectDetection = "verified";
      for (const sample of faceSamples) {
        const detectedFaces = (await engine.detect(sample.image))
          .map((face) => ({
            ...face,
            x: Math.max(0, (face.x * 320 - sample.left) / sample.width),
            y: Math.max(0, (face.y * 320 - sample.top) / sample.height),
            width: Math.min(1, (face.width * 320) / sample.width),
            height: Math.min(1, (face.height * 320) / sample.height),
          }))
          .filter((face) => face.x < 1 && face.y < 1);
        if (detectedFaces.length > faces.length) faces = detectedFaces;
      }
      if (
        faces.length &&
        (["Uncertain", "Color analysis only"].includes(scene) ||
          (!video && faces.some((face) => face.width * face.height > 0.025)))
      ) {
        scene = faces.length === 1 ? "Portrait" : "Group portrait";
        detected = faces.length === 1 ? "Cinematic" : "Emotional";
      }
    }
  } catch (error) {
    if (error.name === "AbortError") throw error;
    subjectDetection = "unavailable";
  }
  let pace = motion > 38 ? "Fast" : motion > 15 ? "Medium" : "Gentle";
  let mood =
    pace === "Fast"
      ? "Energetic"
      : detected && detected !== "Peaceful"
        ? detected
        : warm > 18
          ? "Dreamy"
          : detected ||
            (lum < 88 ? "Cinematic" : vivid > 82 ? "Travel" : "Peaceful");
  if (!video)
    pace = ["Party", "Energetic"].includes(mood)
      ? "Fast"
      : ["Travel", "Cinematic"].includes(mood)
        ? "Medium"
        : "Gentle";
  const sceneChanges = video
    ? frameEvidence
        .slice(1)
        .filter((frame) => frame.variation > 38)
        .map((frame) => ({
          time: Number(frame.time.toFixed(2)),
          strength: Number(frame.variation.toFixed(1)),
        }))
    : [];
  const activity = [...frameEvidence]
    .filter((frame) => frame.light > 35 && frame.light < 225)
    .sort((left, right) => right.variation - left.variation)[0];
  return {
    scene,
    mood,
    autoMood: mood,
    pace,
    autoPace: pace,
    sceneChanges,
    faces,
    subjectDetection,
    suggestedStart: video && activity ? Math.max(0, activity.time - 1.5) : 0,
    metrics: {
      light: Number(lum.toFixed(1)),
      warmth: Number(warm.toFixed(1)),
      vividness: Number(vivid.toFixed(1)),
      sharpness: Number(sharpness.toFixed(3)),
      motion: Number(motion.toFixed(1)),
    },
    signature,
    focus,
    evidence: [
      subjectDetection === "verified"
        ? `${faces.length} probable face${faces.length === 1 ? "" : "s"}; no identity or relationship inference`
        : "Subject detector unavailable; whole-frame preservation retained",
      scene === "Color analysis only"
        ? "Scene model unavailable; using lighting and colour only"
        : `${scene === "Uncertain" ? "No confident scene group" : scene} · ${samples.length} classified frame${samples.length === 1 ? "" : "s"}`,
      `${warm > 10 ? "Warm" : warm < -10 ? "Cool" : "Neutral"} colours · ${lum < 90 ? "low" : lum > 155 ? "bright" : "soft"} light`,
      `Detail ${sharpness < 0.3 ? "soft" : sharpness > 1.2 ? "crisp" : "moderate"} · focus near ${focus.x < 0.4 ? "left" : focus.x > 0.6 ? "right" : "centre"}${focus.y < 0.4 ? " top" : focus.y > 0.6 ? " bottom" : ""}`,
      video
        ? `${frames} sampled frames · ${motion.toFixed(1)} average frame variation · ${sceneChanges.length} possible scene changes`
        : `${pace} music pace suggested from visual cues`,
    ],
    tone:
      (lum < 90 ? "Low light" : lum > 155 ? "Bright" : "Soft light") +
      " · " +
      (warm > 10 ? "Warm" : warm < -10 ? "Cool" : "Neutral") +
      (video
        ? motion > 38
          ? " · High frame variation"
          : " · Low frame variation"
        : ""),
  };
}
