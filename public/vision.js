ort.env.wasm.numThreads = 1;
let model;
async function analyze(el) {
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
    frames = video ? 9 : 1;
  for (let f = 0; f < frames; f++) {
    if (video)
      await new Promise((resolve, reject) => {
        let timer = setTimeout(() => reject(Error("Seek failed")), 8000);
        el.onseeked = () => {
          clearTimeout(timer);
          resolve();
        };
        el.currentTime = (el.duration * (f + 0.5)) / frames;
      });
    ctx.drawImage(el, 0, 0, 224, 224);
    let pixels = ctx.getImageData(0, 0, 224, 224).data;
    if (f % 2 === 0) samples.push(pixels);
    for (let i = 0; i < pixels.length; i += 4) {
      vivid +=
        Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) -
        Math.min(pixels[i], pixels[i + 1], pixels[i + 2]);
      lum += (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
      warm += pixels[i] - pixels[i + 2];
      if (last) motion += Math.abs(pixels[i + 1] - last[i + 1]);
    }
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
  let scene = "Uncertain",
    groups = [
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
      ["Celebration", /balloon|wedding gown|candle|groom|wine bottle/, "Party"],
      [
        "Sport",
        /soccer ball|basketball|racket|baseball|surfboard|volleyball/,
        "Energetic",
      ],
    ].map(([name, re, mood]) => ({ name, re, mood, mass: 0 }));
  let detected;

  try {
    // Drop a rejected load so the next analysis retries instead of staying
    // in color-only mode for the rest of the session.
    model ??= Promise.all([
      ort.InferenceSession.create("model.onnx"),
      fetch("labels.txt")
        .then((r) => r.text())
        .then((s) => s.split("\n")),
    ]).catch((e) => {
      model = null;
      throw e;
    });
    let [net, labels] = await model,
      x = new Float32Array(size * 3);
    for (const data of samples) {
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
  return {
    scene,
    mood,
    autoMood: mood,
    pace,
    autoPace: pace,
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
