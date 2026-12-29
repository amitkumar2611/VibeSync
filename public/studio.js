(function (root) {
  "use strict";

  const model = root.VibeReel;
  let database;
  const open = () => {
    database ??= VibeVendor.openDB("vibesync-studio", 1, {
      upgrade(store) {
        store.createObjectStore("projects", { keyPath: "id" });
        store.createObjectStore("media", { keyPath: "key" });
      },
    }).catch((error) => {
      database = null;
      throw error;
    });
    return database;
  };

  const drafts = {
    async list() {
      const store = await open();
      return (await store.getAll("projects"))
        .filter(
          (project) =>
            !project.deleted &&
            project.version === 2 &&
            Array.isArray(project.clips),
        )
        .sort((left, right) => right.updated - left.updated);
    },
    async save(project, media, audioFile, thumbnail) {
      const store = await open();
      const inputs = new Map(media.map((item) => [item.id, item]));
      const records = [];
      for (const mediaId of new Set(
        project.clips.map((clip) => clip.mediaId),
      )) {
        const item = inputs.get(mediaId);
        if (!item)
          throw new Error(
            "A source file is missing. Reopen this project with its media.",
          );
        const key = `${project.id}/media/${mediaId}`;
        const existing = await store.getKey("media", key);
        let blob;
        if (!existing) {
          if (item.file instanceof Blob) blob = item.file;
          else {
            const response = await fetch(item.url);
            if (!response.ok)
              throw new Error("A source image could not be saved.");
            blob = await response.blob();
          }
        }
        records.push({
          key,
          id: mediaId,
          bytes: blob ? await blob.arrayBuffer() : null,
          type: blob?.type || item.file?.type || "",
          name: item.name || "Media",
          video: item.video,
          analysis: Object.fromEntries(
            [
              "scene",
              "mood",
              "autoMood",
              "pace",
              "autoPace",
              "tone",
              "evidence",
              "sceneChanges",
              "suggestedStart",
              "occasion",
              "manualPace",
              "track",
              "search",
            ].map((name) => [name, item[name]]),
          ),
        });
      }
      let audioKey = null;
      if (project.audio.assetId) {
        audioKey = `${project.id}/audio/${project.audio.assetId}`;
        if (!audioFile && !(await store.getKey("media", audioKey)))
          throw new Error("The custom soundtrack is missing.");
      }
      const audioBytes =
        audioKey && audioFile && !(await store.getKey("media", audioKey))
          ? await audioFile.arrayBuffer()
          : null;
      const transaction = store.transaction(["projects", "media"], "readwrite");
      const old = await transaction.objectStore("projects").get(project.id);
      if (old?.deleted) {
        transaction.abort();
        await transaction.done.catch(() => {});
        throw new Error(
          "This draft was deleted. Create a new project to save again.",
        );
      }
      for (const record of records)
        if (record.bytes) await transaction.objectStore("media").put(record);
      if (audioBytes)
        await transaction.objectStore("media").put({
          key: audioKey,
          bytes: audioBytes,
          type: audioFile.type,
          name: audioFile.name || "Soundtrack",
        });
      const keys = [
        ...records.map((record) => record.key),
        ...(audioKey ? [audioKey] : []),
      ];
      for (const key of old?.mediaKeys || [])
        if (!keys.includes(key))
          await transaction.objectStore("media").delete(key);
      const record = {
        ...model.copy(project),
        updated: Date.now(),
        thumbnail,
        mediaKeys: keys,
        audioKey,
        media: records.map(({ bytes, ...item }) => item),
      };
      await transaction.objectStore("projects").put(record);
      await transaction.done;
      return record;
    },
    async load(projectId) {
      const store = await open();
      const project = await store.get("projects", projectId);
      if (
        !project ||
        project.version !== 2 ||
        !Array.isArray(project.clips) ||
        !project.clips.length
      )
        throw new Error("This draft cannot be opened.");
      model.dimensions(project);
      const media = [];
      for (const item of project.media) {
        const stored = await store.get("media", item.key);
        if (
          !(stored?.blob instanceof Blob) &&
          !(stored?.bytes instanceof ArrayBuffer)
        )
          throw new Error("Draft media is missing from this browser.");
        media.push({
          ...item,
          file: new File([stored.blob || stored.bytes], item.name, {
            type: stored.type || stored.blob?.type || "",
          }),
        });
      }
      const soundtrack = project.audioKey
        ? await store.get("media", project.audioKey)
        : null;
      return {
        project,
        media,
        audioFile: soundtrack
          ? new File([soundtrack.blob || soundtrack.bytes], soundtrack.name, {
              type: soundtrack.type || soundtrack.blob?.type || "",
            })
          : null,
      };
    },
    async remove(projectId) {
      const store = await open();
      const transaction = store.transaction(["projects", "media"], "readwrite");
      const project = await transaction.objectStore("projects").get(projectId);
      for (const key of project?.mediaKeys || [])
        await transaction.objectStore("media").delete(key);
      await transaction
        .objectStore("projects")
        .put({ id: projectId, deleted: true, updated: Date.now() });
      await transaction.done;
    },
  };

  function mediaReady(element, eventName, action, signal) {
    if (signal?.aborted)
      return Promise.reject(
        new DOMException("Analysis cancelled", "AbortError"),
      );
    return new Promise((resolve, reject) => {
      const done = (error) => {
        clearTimeout(timer);
        element.removeEventListener(eventName, ready);
        element.removeEventListener("error", failed);
        signal?.removeEventListener("abort", cancelled);
        if (error) reject(error);
        else resolve();
      };
      const ready = () => done();
      const failed = () => done(new Error("The video could not be decoded."));
      const cancelled = () =>
        done(new DOMException("Analysis cancelled", "AbortError"));
      const timer = setTimeout(
        () => done(new Error("Video decoding timed out.")),
        15000,
      );
      element.addEventListener(eventName, ready, { once: true });
      element.addEventListener("error", failed, { once: true });
      signal?.addEventListener("abort", cancelled, { once: true });
      action?.();
    });
  }

  async function validateOutput(file, expected) {
    if (!file.size) throw new Error("The encoder produced an empty file.");
    const input = new VibeVendor.Input({
      source: new VibeVendor.BlobSource(file),
      formats: VibeVendor.ALL_FORMATS,
    });
    try {
      const video = await input.getPrimaryVideoTrack();
      const audio = await input.getPrimaryAudioTrack();
      if (!video || !audio)
        throw new Error("The export is missing its video or audio track.");
      const [videoPacket, audioPacket, length, width, height] =
        await Promise.all([
          new VibeVendor.EncodedPacketSink(video).getFirstPacket(),
          new VibeVendor.EncodedPacketSink(audio).getFirstPacket(),
          input.computeDuration(),
          video.getDisplayWidth(),
          video.getDisplayHeight(),
        ]);
      if (
        !videoPacket?.data?.length ||
        !audioPacket?.data?.length ||
        width < 1 ||
        height < 1 ||
        !Number.isFinite(length) ||
        length < expected - Math.max(0.35, expected * 0.05)
      )
        throw new Error(
          "The recorded file is incomplete. Keep the app visible and try again.",
        );
      return {
        duration: length,
        width,
        height,
        videoCodec: video.codec,
        audioCodec: audio.codec,
      };
    } finally {
      input.dispose();
    }
  }

  class Renderer {
    constructor(canvas, media) {
      this.canvas = canvas;
      this.graphics = canvas.getContext("2d");
      this.media = new Map(media.map((item) => [item.id, item]));
      this.players = new Map();
      this.context = new (root.AudioContext || root.webkitAudioContext)();
      this.master = this.context.createGain();
      this.time = 0;
      this.playing = false;
      this.recording = false;
      this.closed = false;
      this.original = false;
      this.audioGeneration = 0;
      this.renderGeneration = 0;
      this.playGeneration = 0;
      this.onUpdate = () => {};
      this.onState = () => {};
    }

    async loadAudio(project, file) {
      const generation = ++this.audioGeneration;
      this.audio = null;
      this.beat = null;
      if (
        file &&
        (file.size > 30000000 ||
          !file.size ||
          !(
            /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(file.name) ||
            file.type.startsWith("audio/")
          ))
      )
        throw new Error("Choose a supported audio file up to 30 MB.");
      let bytes;
      if (file) bytes = await file.arrayBuffer();
      else {
        const asset = `music/${project.audio.bed}.mp3`;
        const response = await fetch(root.VibeAssets?.[asset] || asset);
        if (!response.ok)
          throw new Error("The selected instrumental is unavailable.");
        bytes = await response.arrayBuffer();
      }
      const buffer = await this.context.decodeAudioData(bytes);
      if (generation !== this.audioGeneration || this.closed) return null;
      if (buffer.duration < 0.25 || buffer.duration > 600)
        throw new Error(
          "Choose an audio recording between 0.25 seconds and 10 minutes.",
        );
      this.audio = buffer;
      this.waveform = Array.from({ length: 180 }, (_, index) => {
        const samples = buffer.getChannelData(0);
        const first = Math.floor((index * samples.length) / 180);
        const last = Math.floor(((index + 1) * samples.length) / 180);
        let peak = 0;
        for (let position = first; position < last; position += 32)
          peak = Math.max(peak, Math.abs(samples[position]));
        return peak;
      });
      this.beatPromise = VibeVendor.guessBeat(
        buffer,
        0,
        Math.min(30, buffer.duration),
        { minTempo: 60, maxTempo: 180 },
      )
        .then((result) => {
          if (
            generation === this.audioGeneration &&
            !this.closed &&
            Number.isFinite(result.bpm) &&
            result.bpm >= 60 &&
            result.bpm <= 180 &&
            Number.isFinite(result.offset) &&
            Math.max(...this.waveform) > 0.015
          )
            this.beat = result;
          return this.beat;
        })
        .catch(() => null);
      return buffer;
    }

    beats(project) {
      if (!this.beat || !this.audio) return [];
      const start = project.audio.offset || 0;
      const end = Math.min(
        project.audio.end || this.audio.duration,
        this.audio.duration,
      );
      const span = end - start;
      const total = model.duration(project);
      if (span <= 0) return [];
      const beats = [];
      const interval = 60 / this.beat.bpm;
      for (let cycle = 0; cycle <= total / span; cycle++) {
        for (let beat = this.beat.offset; beat < end; beat += interval) {
          const time = cycle * span + beat - start;
          if (beat >= start && time > 0 && time < total) beats.push(time);
        }
        if (project.audio.loop === false) break;
      }
      return beats;
    }

    async player(clip) {
      if (this.players.has(clip.id)) return this.players.get(clip.id);
      const item = this.media.get(clip.mediaId);
      if (!item) throw new Error("A source video is missing.");
      const element = document.createElement("video");
      element.playsInline = true;
      element.preload = "auto";
      element.muted = false;
      const source = this.context.createMediaElementSource(element);
      const gain = this.context.createGain();
      gain.gain.value = 0;
      source.connect(gain).connect(this.master);
      const player = { element, source, gain };
      this.players.set(clip.id, player);
      await mediaReady(element, "loadeddata", () => {
        element.src = item.url;
      });
      return player;
    }

    async frame(clip, local, playing, originalVolume) {
      const item = this.media.get(clip.mediaId);
      if (!item) throw new Error("A source file is missing.");
      if (clip.kind !== "video") return item.el;
      const player = await this.player(clip);
      const element = player.element;
      const target = model.clamp(
        clip.in + local * clip.speed,
        clip.in,
        Math.max(clip.in, clip.out - 0.035),
      );
      element.playbackRate = clip.speed;
      if (
        (!playing && Math.abs(element.currentTime - target) > 0.015) ||
        Math.abs(element.currentTime - target) > 0.22
      )
        await mediaReady(element, "seeked", () => {
          element.currentTime = target;
        });
      player.gain.gain.value = playing ? originalVolume : 0;
      if (playing && element.paused && target < clip.out - 0.04)
        await element.play();
      if (!playing) element.pause();
      return element;
    }

    layer(element, clip, progress, alpha = 1, translate = 0, extraZoom = 1) {
      const graphics = this.graphics;
      const width = this.canvas.width;
      const height = this.canvas.height;
      const sourceWidth = element.videoWidth || element.naturalWidth;
      const sourceHeight = element.videoHeight || element.naturalHeight;
      if (!sourceWidth || !sourceHeight)
        throw new Error("The source frame is not ready.");
      const original = this.original && !this.recording;
      const rotation = original ? 0 : (clip.rotation * Math.PI) / 180;
      const rotated = Math.abs(clip.rotation % 180) === 90 && !original;
      const boxWidth = rotated ? height : width;
      const boxHeight = rotated ? width : height;
      const animation = original ? "none" : clip.animation;
      const zoom =
        (original ? 1 : clip.zoom) *
        extraZoom *
        (animation === "zoom"
          ? 1 + 0.09 * progress
          : animation === "zoom-out"
            ? 1.09 - 0.09 * progress
            : 1);
      const scale =
        (original ? Math.min : Math.max)(
          boxWidth / sourceWidth,
          boxHeight / sourceHeight,
        ) * zoom;
      const drawnWidth = sourceWidth * scale;
      const drawnHeight = sourceHeight * scale;
      const panX = original
        ? 0
        : model.clamp(
            clip.panX + (animation === "pan" ? (progress - 0.5) * 0.8 : 0),
            -1,
            1,
          );
      graphics.save();
      graphics.globalAlpha = model.clamp(alpha, 0, 1);
      graphics.translate(width / 2 + translate, height / 2);
      graphics.rotate(rotation);
      if (!original)
        graphics.filter = `brightness(${clip.brightness}) contrast(${clip.contrast}) saturate(${clip.saturation})`;
      graphics.drawImage(
        element,
        -drawnWidth / 2 + (panX * Math.max(0, drawnWidth - boxWidth)) / 2,
        -drawnHeight / 2 +
          ((original ? 0 : clip.panY) * Math.max(0, drawnHeight - boxHeight)) /
            2,
        drawnWidth,
        drawnHeight,
      );
      graphics.restore();
      if (clip.text && !original) this.text(clip, alpha);
    }

    text(clip, alpha) {
      const graphics = this.graphics;
      const width = this.canvas.width;
      const height = this.canvas.height;
      const size = Math.round(Math.min(width, height) * 0.055);
      graphics.save();
      graphics.globalAlpha = model.clamp(alpha, 0, 1);
      graphics.font = `700 ${size}px M, sans-serif`;
      graphics.textAlign = "center";
      graphics.textBaseline = "middle";
      const lines = [];
      let line = "";
      for (const character of [...clip.text.slice(0, 240)]) {
        if (
          character === "\n" ||
          graphics.measureText(line + character).width > width * 0.84
        ) {
          lines.push(line);
          line = character === "\n" ? "" : character;
        } else line += character;
      }
      if (line) lines.push(line);
      const visible = lines.slice(0, 5);
      const center =
        clip.textPosition === "top"
          ? height * 0.18
          : clip.textPosition === "center"
            ? height * 0.5
            : height * 0.78;
      for (const [index, content] of visible.entries()) {
        const vertical =
          center + (index - (visible.length - 1) / 2) * size * 1.3;
        graphics.lineWidth = Math.max(2, size * 0.12);
        graphics.strokeStyle = "rgba(0,0,0,0.65)";
        graphics.strokeText(content, width / 2, vertical);
        graphics.fillStyle = clip.textColor || "#ffffff";
        graphics.fillText(content, width / 2, vertical);
      }
      graphics.restore();
    }

    async render(project, seconds, playing = false) {
      const generation = ++this.renderGeneration;
      const position = model.locate(project, seconds);
      if (!position || this.closed) return;
      const clip = position.clip;
      const incoming = model.clamp(
        clip.transitionDuration || 0,
        0,
        Math.min(1.5, clip.duration / 2),
      );
      const transition =
        position.index > 0 &&
        position.local < incoming &&
        !(this.original && !this.recording)
          ? clip.transition
          : "cut";
      const previous =
        transition !== "cut" ? project.clips[position.index - 1] : null;
      for (const [key, player] of this.players) {
        if (key !== clip.id) {
          player.element.pause();
          player.gain.gain.value = 0;
          if (key !== previous?.id && this.players.size > 2) {
            player.source.disconnect();
            player.gain.disconnect();
            player.element.removeAttribute("src");
            player.element.load();
            this.players.delete(key);
          }
        }
      }
      const element = await this.frame(
        clip,
        position.local,
        playing,
        project.audio.original || 0,
      );
      const previousElement = previous
        ? await this.frame(
            previous,
            Math.max(0, previous.duration - 0.04),
            false,
            0,
          )
        : null;
      if (generation !== this.renderGeneration || this.closed) return;
      this.graphics.fillStyle = "#111015";
      this.graphics.fillRect(0, 0, this.canvas.width, this.canvas.height);
      const blend = incoming ? position.local / incoming : 1;
      if (previousElement) this.layer(previousElement, previous, 1);
      this.layer(
        element,
        clip,
        position.progress,
        transition === "crossfade" || transition === "zoom" ? blend : 1,
        transition === "slide" ? this.canvas.width * (1 - blend) : 0,
        transition === "zoom" ? 1.15 - 0.15 * blend : 1,
      );
      const total = model.duration(project);
      const fade = Math.min(
        project.intro === "fade" ? seconds / 0.5 : 1,
        project.outro === "fade" ? (total - seconds) / 0.5 : 1,
      );
      if (fade < 1 && !(this.original && !this.recording)) {
        this.graphics.fillStyle = `rgba(17,16,21,${1 - model.clamp(fade, 0, 1)})`;
        this.graphics.fillRect(0, 0, this.canvas.width, this.canvas.height);
      }
      this.time = seconds;
      this.onUpdate(seconds, total);
    }

    resize(project, exporting = false) {
      const { width, height } = model.dimensions(project, !exporting);
      this.canvas.width = width;
      this.canvas.height = height;
      this.canvas.style.aspectRatio = `${width} / ${height}`;
    }

    stop(reason) {
      this.playGeneration++;
      this.renderGeneration++;
      this.playing = false;
      cancelAnimationFrame(this.animationFrame);
      if (this.sound) {
        try {
          this.sound.stop();
        } catch {}
        this.sound.disconnect();
        this.sound = null;
      }
      for (const player of this.players.values()) {
        player.element.pause();
        player.gain.gain.value = 0;
      }
      this.master.disconnect();
      if (this.recorder?.state === "recording") this.recorder.stop();
      if (reason) this.failure = reason;
      this.finish?.();
      this.finish = null;
      this.onState();
    }

    async play(project, start = 0) {
      if (!this.audio) throw new Error("Wait for the soundtrack to load.");
      if (this.closed) return;
      if (!this.recording) this.stop();
      const generation = this.playGeneration;
      this.failure = null;
      const total = model.duration(project);
      const from = model.clamp(start, 0, total - 0.001);
      await this.context.resume();
      await this.render(project, from);
      if (this.closed || generation !== this.playGeneration) return;
      const audio = project.audio;
      const offset = model.clamp(
        audio.offset || 0,
        0,
        this.audio.duration - 0.05,
      );
      const end = model.clamp(
        audio.end || this.audio.duration,
        offset + 0.05,
        this.audio.duration,
      );
      const loop = audio.loop !== false;
      const span = end - offset;
      this.sound = this.context.createBufferSource();
      this.sound.buffer = this.audio;
      this.sound.loop = loop;
      this.sound.loopStart = offset;
      this.sound.loopEnd = end;
      const gain = this.context.createGain();
      this.sound.connect(gain).connect(this.master);
      const begin = this.context.currentTime;
      const remaining = total - from;
      const fade = Math.min(0.6, total / 3);
      const volume = model.clamp(audio.volume, 0, 1);
      gain.gain.setValueAtTime(
        audio.fade
          ? volume * Math.min(1, from / fade, remaining / fade)
          : volume,
        begin,
      );
      if (audio.fade) {
        if (from < fade)
          gain.gain.linearRampToValueAtTime(volume, begin + fade - from);
        if (remaining > fade)
          gain.gain.setValueAtTime(volume, begin + remaining - fade);
        gain.gain.linearRampToValueAtTime(0, begin + remaining);
      }
      if (this.recording) this.master.connect(this.destination);
      else this.master.connect(this.context.destination);
      if (loop || from < span) {
        this.sound.start(begin, offset + (loop ? from % span : from));
        this.sound.stop(
          begin + Math.min(remaining, loop ? remaining : span - from),
        );
      }
      this.playing = true;
      this.onState();
      await new Promise((resolve) => {
        this.finish = resolve;
        const tick = async () => {
          if (
            !this.playing ||
            this.closed ||
            generation !== this.playGeneration
          )
            return;
          const time = Math.min(total, from + this.context.currentTime - begin);
          try {
            await this.render(project, time, time < total);
          } catch (error) {
            this.stop(error);
            return;
          }
          if (!this.playing) return;
          if (time >= total) {
            this.stop();
            return;
          }
          this.animationFrame = requestAnimationFrame(tick);
        };
        this.animationFrame = requestAnimationFrame(tick);
      });
      if (this.failure) throw this.failure;
    }

    async export(project, format = "auto") {
      if (!root.MediaRecorder || !this.canvas.captureStream)
        throw new Error("Video export is unavailable in this browser.");
      if (!this.audio) throw new Error("Wait for the soundtrack to load.");
      const budget = model.exportBudget(project, !!root.deviceDelivery);
      if (!budget.fits)
        throw new Error(
          `This export may exceed the ${root.deviceDelivery ? "128" : "256"} MiB limit. Choose a shorter reel, 720p, or compact quality.`,
        );
      if (document.hidden)
        throw new Error("Keep the app visible while exporting.");
      this.stop();
      this.failure = null;
      const generation = this.playGeneration;
      this.original = false;
      this.resize(project, true);
      await this.render(project, 0);
      if (this.closed || generation !== this.playGeneration)
        throw this.failure || new Error("Export cancelled.");
      const types =
        format === "webm"
          ? ["video/webm;codecs=vp9,opus", "video/webm"]
          : [
              "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
              "video/mp4",
              ...(format === "mp4"
                ? []
                : ["video/webm;codecs=vp9,opus", "video/webm"]),
            ];
      const mime = types.find((type) => MediaRecorder.isTypeSupported(type));
      if (!mime)
        throw new Error(
          "This recording format is not supported on your device.",
        );
      const stream = this.canvas.captureStream(project.fps);
      this.destination = this.context.createMediaStreamDestination();
      stream.addTrack(this.destination.stream.getAudioTracks()[0]);
      const chunks = [];
      this.recorder = new MediaRecorder(stream, {
        mimeType: mime,
        videoBitsPerSecond: budget.videoBitrate,
        audioBitsPerSecond: 128000,
      });
      const recorder = this.recorder;
      let recorded;
      try {
        recorded = new Promise((resolve) => {
          let bytes = 0;
          recorder.ondataavailable = (event) => {
            bytes += event.data.size;
            if (bytes > budget.maximumBytes) {
              this.stop(
                new Error(
                  "The recording reached the device export limit. Choose a shorter reel or compact quality.",
                ),
              );
              return;
            }
            if (event.data.size) chunks.push(event.data);
          };
          recorder.onstop = resolve;
          recorder.onerror = (event) =>
            this.stop(event.error || new Error("The video encoder failed."));
        });
        this.recording = true;
        this.onState();
        recorder.start(1000);
        stream.getVideoTracks()[0]?.requestFrame?.();
        await this.play(project, 0);
        if (recorder.state !== "inactive") recorder.stop();
        await recorded;
        if (this.closed || this.failure)
          throw this.failure || new Error("Export cancelled.");
        const mp4 = mime.startsWith("video/mp4");
        const file = new File(chunks, mp4 ? "VibeSync.mp4" : "VibeSync.webm", {
          type: mp4 ? "video/mp4" : "video/webm",
        });
        const metadata = await validateOutput(file, model.duration(project));
        return { file, metadata };
      } finally {
        this.recording = false;
        this.recorder = null;
        stream.getTracks().forEach((track) => track.stop());
        this.destination.disconnect();
        if (!this.closed) {
          this.resize(project);
          await this.render(
            project,
            Math.min(this.time, model.duration(project)),
          );
        }
        this.onState();
      }
    }

    async close() {
      this.stop(new Error("Export cancelled."));
      this.closed = true;
      this.audioGeneration++;
      this.renderGeneration++;
      for (const player of this.players.values()) {
        player.source.disconnect();
        player.gain.disconnect();
        player.element.removeAttribute("src");
        player.element.load();
      }
      this.players.clear();
      if (this.context.state !== "closed") await this.context.close();
    }
  }

  root.VibeStudio = { Renderer, drafts, validateOutput, mediaReady };
})(globalThis);
