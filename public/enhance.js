(function (root) {
  "use strict";
  const modelSha256 =
    "ebafce4e3c118d6554634be5c27ab333b4c047a9a8c3faf1d7cf93101c22f0f0";
  const clamp = (value, minimum, maximum) =>
    Math.max(minimum, Math.min(maximum, value));
  const median = (values) =>
    [...values].sort((left, right) => left - right)[
      Math.floor(values.length / 2)
    ] || 0;
  let loading = null;
  let failure = null;
  let serial = 0;

  function create(cv, modelBytes) {
    const path = `vibesync-face-${++serial}.onnx`;
    let detector = null;
    if (modelBytes) {
      cv.FS_createDataFile("/", path, modelBytes, true, false, false);
      try {
        detector = new cv.FaceDetectorYN(
          path,
          "",
          new cv.Size(320, 320),
          0.88,
          0.3,
          128,
        );
      } finally {
        cv.FS_unlink(`/${path}`);
      }
    }
    const matrix = (image) =>
      cv.matFromArray(image.height, image.width, cv.CV_8UC4, image.data);
    return {
      detect(image) {
        if (!detector) return [];
        const input = matrix(image);
        const colour = new cv.Mat();
        const faces = new cv.Mat();
        try {
          cv.cvtColor(input, colour, cv.COLOR_RGBA2BGR);
          detector.setInputSize(new cv.Size(image.width, image.height));
          detector.detect(colour, faces);
          return Array.from({ length: faces.rows }, (_, index) => {
            const data = faces.data32F.subarray(index * 15, index * 15 + 15);
            return {
              x: clamp(data[0] / image.width, 0, 1),
              y: clamp(data[1] / image.height, 0, 1),
              width: clamp(data[2] / image.width, 0, 1),
              height: clamp(data[3] / image.height, 0, 1),
              confidence: data[14],
            };
          }).filter(
            (face) =>
              face.confidence >= 0.88 && face.width * face.height > 0.002,
          );
        } finally {
          input.delete();
          colour.delete();
          faces.delete();
        }
      },
      correct(image, { denoise = 0, sharpen = 0, faces = [] } = {}) {
        const source = matrix(image);
        const filtered = new cv.Mat();
        const output = source.clone();
        try {
          if (denoise > 0) {
            cv.medianBlur(source, filtered, 3);
            const amount = clamp(denoise, 0, 0.25);
            cv.addWeighted(source, 1 - amount, filtered, amount, 0, output);
          }
          if (sharpen > 0) {
            cv.GaussianBlur(
              output,
              filtered,
              new cv.Size(3, 3),
              0.8,
              0.8,
              cv.BORDER_REFLECT,
            );
            const amount = clamp(sharpen, 0, 0.18);
            cv.addWeighted(output, 1 + amount, filtered, -amount, 0, output);
          }
          const data = new Uint8ClampedArray(output.data);
          for (let index = 3; index < data.length; index += 4)
            data[index] = image.data[index];
          for (const face of faces) {
            const left = Math.floor(
              clamp(face.x - face.width * 0.2, 0, 1) * image.width,
            );
            const top = Math.floor(
              clamp(face.y - face.height * 0.2, 0, 1) * image.height,
            );
            const right = Math.ceil(
              clamp(face.x + face.width * 1.2, 0, 1) * image.width,
            );
            const bottom = Math.ceil(
              clamp(face.y + face.height * 1.2, 0, 1) * image.height,
            );
            for (let row = top; row < bottom; row++) {
              const begin = (row * image.width + left) * 4;
              const end = (row * image.width + right) * 4;
              data.set(image.data.subarray(begin, end), begin);
            }
          }
          return { data, width: image.width, height: image.height };
        } finally {
          source.delete();
          filtered.delete();
          output.delete();
        }
      },
      motion(previous, current) {
        if (
          previous.width !== current.width ||
          previous.height !== current.height
        )
          return null;
        const source = matrix(previous);
        const target = matrix(current);
        const before = new cv.Mat();
        const after = new cv.Mat();
        const features = new cv.GFTTDetector();
        const keypoints = new cv.KeyPointVector();
        const mask = new cv.Mat();
        const next = new cv.Mat();
        const valid = new cv.Mat();
        const error = new cv.Mat();
        let points;
        try {
          cv.cvtColor(source, before, cv.COLOR_RGBA2GRAY);
          cv.cvtColor(target, after, cv.COLOR_RGBA2GRAY);
          features.setMaxFeatures(96);
          features.setQualityLevel(0.02);
          features.setMinDistance(8);
          features.detect(before, keypoints, mask);
          if (keypoints.size() < 12) return null;
          const coordinates = [];
          for (let index = 0; index < keypoints.size(); index++) {
            const point = keypoints.get(index).pt;
            coordinates.push(point.x, point.y);
          }
          points = cv.matFromArray(
            coordinates.length / 2,
            1,
            cv.CV_32FC2,
            coordinates,
          );
          cv.calcOpticalFlowPyrLK(
            before,
            after,
            points,
            next,
            valid,
            error,
            new cv.Size(21, 21),
            2,
            new cv.TermCriteria(
              cv.TERM_CRITERIA_EPS | cv.TERM_CRITERIA_COUNT,
              20,
              0.02,
            ),
            0,
            0.001,
          );
          const matches = [];
          for (let index = 0; index < valid.rows; index++) {
            const dx = next.data32F[index * 2] - coordinates[index * 2];
            const dy = next.data32F[index * 2 + 1] - coordinates[index * 2 + 1];
            if (
              valid.data[index] &&
              error.data32F[index] < 16 &&
              Math.abs(dx) < previous.width * 0.1 &&
              Math.abs(dy) < previous.height * 0.1
            )
              matches.push({
                dx,
                dy,
                x: coordinates[index * 2],
                y: coordinates[index * 2 + 1],
              });
          }
          if (matches.length < 12) return null;
          const dx = median(matches.map((point) => point.dx));
          const dy = median(matches.map((point) => point.dy));
          const consistent = matches.filter(
            (point) => Math.hypot(point.dx - dx, point.dy - dy) < 1.5,
          );
          if (
            consistent.length < 12 ||
            consistent.length / matches.length < 0.75
          )
            return null;
          const horizontal = consistent.map((point) => point.x);
          const vertical = consistent.map((point) => point.y);
          if (
            Math.max(...horizontal) - Math.min(...horizontal) <
              previous.width * 0.5 ||
            Math.max(...vertical) - Math.min(...vertical) <
              previous.height * 0.5
          )
            return null;
          return {
            x: dx / previous.width,
            y: dy / previous.height,
            confidence: consistent.length / matches.length,
          };
        } finally {
          for (const object of [
            source,
            target,
            before,
            after,
            features,
            keypoints,
            mask,
            next,
            valid,
            error,
            points,
          ])
            object?.delete();
        }
      },
      close() {
        detector?.delete();
        detector = null;
      },
    };
  }

  function smoothPath(samples) {
    if (samples.length < 6) return null;
    const steps = samples.slice(1).map((sample, index) => ({
      x: sample.x - samples[index].x,
      y: sample.y - samples[index].y,
    }));
    const horizontal = median(steps.map((step) => step.x));
    const vertical = median(steps.map((step) => step.y));
    const jitter =
      steps.reduce(
        (sum, step) => sum + Math.hypot(step.x - horizontal, step.y - vertical),
        0,
      ) / steps.length;
    if (
      jitter < 0.003 ||
      steps.some((step) => Math.hypot(step.x, step.y) > 0.1)
    )
      return null;
    return samples.map((sample, index) => {
      const neighborhood = samples.slice(Math.max(0, index - 3), index + 4);
      const average = (axis) =>
        neighborhood.reduce((sum, entry) => sum + entry[axis], 0) /
        neighborhood.length;
      const envelope = Math.min(1, index / 2, (samples.length - index - 1) / 2);
      return {
        time: sample.time,
        x: clamp(average("x") - sample.x, -0.027, 0.027) * envelope,
        y: clamp(average("y") - sample.y, -0.027, 0.027) * envelope,
      };
    });
  }

  function offset(samples, time) {
    if (!samples?.length) return { x: 0, y: 0 };
    const next = samples.findIndex((sample) => sample.time >= time);
    if (next < 0) return samples.at(-1);
    if (!next) return samples[0];
    const before = samples[next - 1];
    const after = samples[next];
    const fraction = clamp(
      (time - before.time) / Math.max(0.001, after.time - before.time),
      0,
      1,
    );
    return {
      x: before.x + (after.x - before.x) * fraction,
      y: before.y + (after.y - before.y) * fraction,
    };
  }

  function ready() {
    if (failure) return Promise.reject(failure);
    if (loading) return loading;
    loading = (async () => {
      const worker = new Worker(
        root.VibeAssets?.["enhance-worker.js"] || "enhance-worker.js",
      );
      const pending = new Map();
      let sequence = 0;
      let closed = false;
      const stop = (error) => {
        if (closed) return;
        closed = true;
        worker.terminate();
        for (const request of pending.values()) {
          clearTimeout(request.timer);
          request.reject(error);
        }
        pending.clear();
      };
      worker.onerror = () =>
        stop(new Error("Optional visual enhancement is unavailable."));
      worker.onmessage = ({ data }) => {
        const request = pending.get(data.id);
        if (!request) return;
        pending.delete(data.id);
        clearTimeout(request.timer);
        if (data.error) request.reject(new Error(data.error));
        else request.resolve(data.result);
      };
      const call = (operation, ...args) =>
        new Promise((resolve, reject) => {
          if (closed) {
            reject(new Error("Visual enhancement is unavailable."));
            return;
          }
          const id = ++sequence;
          const timer = setTimeout(
            () => stop(new Error("Optional enhancement timed out.")),
            15000,
          );
          pending.set(id, { resolve, reject, timer });
          try {
            worker.postMessage({ id, operation, args });
          } catch (error) {
            stop(error);
          }
        });
      try {
        const response = await fetch(
          root.VibeAssets?.["face-detection.onnx"] || "face-detection.onnx",
          { signal: AbortSignal.timeout(12000) },
        );
        if (!response.ok) throw new Error("The face model is unavailable.");
        const bytes = new Uint8Array(await response.arrayBuffer());
        const digest = Array.from(
          new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
          (value) => value.toString(16).padStart(2, "0"),
        ).join("");
        if (digest !== modelSha256)
          throw new Error("The face model failed its integrity check.");
        await call("initialize", bytes);
        return {
          detect: (image) => call("detect", image),
          correct: (image, options) => call("correct", image, options),
          motion: (before, after) => call("motion", before, after),
        };
      } catch (error) {
        stop(error);
        throw error;
      }
    })().catch((error) => {
      loading = null;
      failure = error;
      throw error;
    });
    return loading;
  }

  const api = {
    create,
    ready,
    smoothPath,
    offset,
    modelSha256,
    retry() {
      failure = null;
    },
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.VibeEnhance = api;
})(globalThis);
