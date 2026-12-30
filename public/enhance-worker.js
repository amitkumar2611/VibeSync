importScripts("opencv.js", "enhance.js");

let engine;
const validImage = (image) =>
  image &&
  Number.isInteger(image.width) &&
  Number.isInteger(image.height) &&
  image.width > 0 &&
  image.height > 0 &&
  image.width * image.height <= 3000000 &&
  image.data instanceof Uint8ClampedArray &&
  image.data.length === image.width * image.height * 4;

self.onmessage = async ({ data }) => {
  const { id, operation, args = [] } = data || {};
  if (!Number.isSafeInteger(id) || id < 1) return;
  try {
    let result;
    if (operation === "initialize") {
      const bytes = args[0];
      if (engine || !(bytes instanceof Uint8Array) || bytes.length > 2000000)
        throw new Error("Invalid model initialization.");
      const hash = Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
        (value) => value.toString(16).padStart(2, "0"),
      ).join("");
      if (hash !== VibeEnhance.modelSha256)
        throw new Error("The model failed its integrity check.");
      engine = VibeEnhance.create(await cv, bytes);
      result = true;
    } else {
      if (
        !engine ||
        !["detect", "correct", "motion"].includes(operation) ||
        !validImage(args[0]) ||
        (operation === "motion" && !validImage(args[1]))
      )
        throw new Error("Invalid enhancement request.");
      result = engine[operation](...args);
    }
    self.postMessage(
      { id, result },
      result?.data?.buffer ? [result.data.buffer] : [],
    );
  } catch (error) {
    self.postMessage({
      id,
      error: String(error?.message || "Visual enhancement is unavailable."),
    });
  }
};
