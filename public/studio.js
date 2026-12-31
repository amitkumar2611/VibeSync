(function (root) {
  "use strict";

  const model = root.VibeReel;
  let database;
  let musicManifest;
  let primedAudio;
  function activateAudio() {
    try {
      if (!primedAudio || primedAudio.state === "closed")
        primedAudio = new (root.AudioContext || root.webkitAudioContext)();
      primedAudio.resume().catch(() => {});
    } catch {}
  }
  function releaseAudio() {
    const context = primedAudio;
    primedAudio = null;
    if (context && context.state !== "closed") context.close().catch(() => {});
  }
  async function verifyMusic(index, bytes) {
    if (!Number.isInteger(index) || index < 0 || index >= beds.length)
      throw new Error("Choose a valid soundtrack.");
    musicManifest ??= (
      root.VibeMusicRights
        ? Promise.resolve(root.VibeMusicRights)
        : fetch("music/rights.json").then((response) => {
            if (!response.ok)
              throw new Error("Soundtrack rights record is unavailable.");
            return response.json();
          })
    ).catch((error) => {
      musicManifest = null;
      throw error;
    });
    const manifest = await musicManifest;
    const record = manifest.tracks?.find(
      (track) => track.id === index && track.file === `${index}.mp3`,
    );
    if (
      manifest.schemaVersion !== 1 ||
      record?.license !== "ISC" ||
      record.synchronization !== true ||
      record.distribution !== true ||
      !root.crypto?.subtle
    )
      throw new Error(
        "Soundtrack synchronization and distribution rights cannot be verified.",
      );
    const hash = await root.crypto.subtle.digest("SHA-256", bytes);
    const sha256 = Array.from(new Uint8Array(hash), (value) =>
      value.toString(16).padStart(2, "0"),
    ).join("");
    if (sha256 !== record.sha256)
      throw new Error("Soundtrack bytes do not match the rights record.");
    return { ...record, verified: true, source: "bundled" };
  }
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
              "metrics",
              "faces",
              "subjectDetection",
              "signature",
              "focus",
              "captured",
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
    async remove(projectId, olderThan = Infinity) {
      const store = await open();
      const transaction = store.transaction(["projects", "media"], "readwrite");
      const project = await transaction.objectStore("projects").get(projectId);
      if (project?.updated >= olderThan) {
        await transaction.done;
        return false;
      }
      for (const key of project?.mediaKeys || [])
        await transaction.objectStore("media").delete(key);
      await transaction
        .objectStore("projects")
        .put({ id: projectId, deleted: true, updated: Date.now() });
      await transaction.done;
      return true;
    },
    async expire(days) {
      if (![30, 90, 365].includes(days)) return;
      const cutoff = Date.now() - days * 86400000;
      for (const project of await this.list())
        if (project.updated < cutoff) await this.remove(project.id, cutoff);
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
      const [
        videoPacket,
        audioPacket,
        length,
        width,
        height,
        videoEnd,
        audioEnd,
      ] = await Promise.all([
        new VibeVendor.EncodedPacketSink(video).getFirstPacket(),
        new VibeVendor.EncodedPacketSink(audio).getFirstPacket(),
        input.computeDuration(),
        video.getDisplayWidth(),
        video.getDisplayHeight(),
        video.computeDuration(),
        audio.computeDuration(),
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
      const startDrift = Math.abs(
        videoPacket.timestamp - audioPacket.timestamp,
      );
      const endDrift = Math.abs(videoEnd - audioEnd);
      if (
        !Number.isFinite(startDrift) ||
        !Number.isFinite(endDrift) ||
        startDrift > 0.25 ||
        endDrift > 0.25
      )
        throw Object.assign(
          new Error(
            `Audio and video timing do not match (${Math.round(startDrift * 1000)} ms at the start, ${Math.round(endDrift * 1000)} ms at the end). Try creating the video again.`,
          ),
          { code: "RENDER_TIMING" },
        );
      return {
        duration: length,
        width,
        height,
        videoCodec: video.codec,
        audioCodec: audio.codec,
        sync: { startDrift, endDrift },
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
      this.playerLoads = new Map();
      this.originalAudio = new Map();
      this.enhanced = new Map();
      this.enhancement = null;
      this.originalSources = new Set();
      this.decodingInputs = new Set();
      this.context =
        primedAudio && primedAudio.state !== "closed"
          ? primedAudio
          : new (root.AudioContext || root.webkitAudioContext)();
      primedAudio = null;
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
      this.musicRights = null;
      this.audioSource = null;
      if (project.audio.silent) {
        this.audio = this.context.createBuffer(
          1,
          this.context.sampleRate,
          this.context.sampleRate,
        );
        this.waveform = Array(180).fill(0);
        this.beatPromise = Promise.resolve(null);
        this.musicRights = { source: "silent", verified: true };
        this.audioSource = "silent";
        return this.audio;
      }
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
      let musicRights;
      if (file) {
        bytes = await file.arrayBuffer();
        musicRights = { source: "custom", verified: false };
      } else {
        const asset = `music/${project.audio.bed}.mp3`;
        const response = await fetch(root.VibeAssets?.[asset] || asset);
        if (!response.ok)
          throw new Error("The selected instrumental is unavailable.");
        bytes = await response.arrayBuffer();
        musicRights = await verifyMusic(project.audio.bed, bytes);
      }
      const buffer = await this.context.decodeAudioData(bytes);
      if (generation !== this.audioGeneration || this.closed) return null;
      if (buffer.duration < 0.25 || buffer.duration > 600)
        throw new Error(
          "Choose an audio recording between 0.25 seconds and 10 minutes.",
        );
      this.audio = buffer;
      this.musicRights = musicRights;
      this.audioSource = project.audio.assetId || `bed:${project.audio.bed}`;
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
      if (this.playerLoads.has(clip.id)) return this.playerLoads.get(clip.id);
      const item = this.media.get(clip.mediaId);
      if (!item?.file) throw new Error("A source video is missing.");
      const loading = (async () => {
        const input = new VibeVendor.Input({
          source: new VibeVendor.BlobSource(item.file),
          formats: VibeVendor.ALL_FORMATS,
        });
        try {
          const track = await input.getPrimaryVideoTrack();
          if (!track) throw new Error("The source has no video track.");
          const packet = await new VibeVendor.EncodedPacketSink(
            track,
          ).getFirstPacket();
          if (this.closed || !packet)
            throw new Error(
              "Video decoding was cancelled or returned no frames.",
            );
          const player = {
            input,
            first: packet.timestamp,
            sink: new VibeVendor.CanvasSink(track, {
              poolSize: 2,
              width: Math.min(4096, item.el.videoWidth),
            }),
          };
          this.players.set(clip.id, player);
          return player;
        } catch (error) {
          input.dispose();
          throw error;
        }
      })();
      this.playerLoads.set(clip.id, loading);
      try {
        return await loading;
      } finally {
        this.playerLoads.delete(clip.id);
      }
    }

    async prepareVisuals(project) {
      if (project.mode !== "director") return;
      if (!this.limiter) {
        this.master.disconnect();
        this.master = this.context.createDynamicsCompressor();
        this.master.threshold.value = -6;
        this.master.knee.value = 6;
        this.master.ratio.value = 8;
        this.master.attack.value = 0.003;
        this.master.release.value = 0.12;
        this.limiter = true;
      }
      if (!root.VibeEnhance) return;
      try {
        this.enhancement = await root.VibeEnhance.ready();
      } catch {
        return;
      }
      for (const clip of project.clips) {
        if (this.closed) throw new Error("Creation cancelled.");
        if (!clip.stabilize || clip.stabilization?.length) continue;
        const item = this.media.get(clip.mediaId);
        const end = Math.min(clip.out, clip.in + clip.duration * clip.speed);
        const span = end - clip.in;
        if (!item?.file || span < 0.75 || span > 8) continue;
        const input = new VibeVendor.Input({
          source: new VibeVendor.BlobSource(item.file),
          formats: VibeVendor.ALL_FORMATS,
        });
        this.decodingInputs.add(input);
        try {
          const track = await input.getPrimaryVideoTrack();
          if (!track) continue;
          const first = await new VibeVendor.EncodedPacketSink(
            track,
          ).getFirstPacket();
          const sink = new VibeVendor.CanvasSink(track, {
            width: 192,
            poolSize: 2,
          });
          const count = Math.min(64, Math.max(6, Math.ceil(span * 8) + 1));
          const path = [];
          let previous;
          let horizontal = 0;
          let vertical = 0;
          for (let index = 0; index < count; index++) {
            if (this.closed) throw new Error("Creation cancelled.");
            const time = Math.max(
              first.timestamp,
              clip.in + ((span - 0.04) * index) / (count - 1),
            );
            const frame = await sink.getCanvas(time);
            if (!frame) break;
            const image = frame.canvas
              .getContext("2d", { willReadFrequently: true })
              .getImageData(0, 0, frame.canvas.width, frame.canvas.height);
            if (previous) {
              const delta = await this.enhancement.motion(previous, image);
              if (!delta) {
                path.length = 0;
                break;
              }
              horizontal += delta.x;
              vertical += delta.y;
            }
            path.push({ time, x: horizontal, y: vertical });
            previous = image;
          }
          clip.stabilization =
            path.length === count ? root.VibeEnhance.smoothPath(path) : null;
          clip.stabilizationStatus = clip.stabilization
            ? "applied"
            : "unchanged";
        } catch (error) {
          if (this.closed) throw error;
          clip.stabilizationStatus = "unavailable";
        } finally {
          this.decodingInputs.delete(input);
          input.dispose();
        }
      }
    }

    async prepare(project) {
      if (!(project.audio.original > 0)) return;
      const wanted = new Set(
        project.clips
          .filter((clip) => clip.kind === "video")
          .map((clip) => this.audioKey(clip)),
      );
      for (const key of this.originalAudio.keys())
        if (!wanted.has(key)) this.originalAudio.delete(key);
      let bytes = Array.from(this.originalAudio.values()).reduce(
        (sum, buffer) =>
          sum + (buffer ? buffer.length * buffer.numberOfChannels * 4 : 0),
        0,
      );
      for (const clip of project.clips.filter(
        (entry) => entry.kind === "video",
      )) {
        if (this.closed) throw new Error("Creation cancelled.");
        const key = this.audioKey(clip);
        if (this.originalAudio.has(key)) continue;
        const item = this.media.get(clip.mediaId);
        if (!item?.file)
          throw new Error("Original audio source is unavailable.");
        const input = new VibeVendor.Input({
          source: new VibeVendor.BlobSource(item.file),
          formats: VibeVendor.ALL_FORMATS,
        });
        this.decodingInputs.add(input);
        try {
          const track = await input.getPrimaryAudioTrack();
          if (!track) {
            this.originalAudio.set(key, null);
            continue;
          }
          const end = Math.min(clip.out, clip.in + clip.duration * clip.speed);
          const sink = new VibeVendor.AudioBufferSink(track);
          let combined = null;
          for await (const packet of sink.buffers(clip.in, end)) {
            if (this.closed) throw new Error("Creation cancelled.");
            const buffer = packet.buffer;
            if (!combined) {
              const length = Math.ceil((end - clip.in) * buffer.sampleRate);
              bytes += length * buffer.numberOfChannels * 4;
              if (bytes > 96 * 1024 * 1024)
                throw new Error(
                  "Original audio exceeds the decoding budget. Shorten the edit.",
                );
              combined = this.context.createBuffer(
                buffer.numberOfChannels,
                length,
                buffer.sampleRate,
              );
            }
            const sourceStart = Math.max(
              0,
              Math.round((clip.in - packet.timestamp) * buffer.sampleRate),
            );
            const targetStart = Math.max(
              0,
              Math.round((packet.timestamp - clip.in) * buffer.sampleRate),
            );
            const count = Math.min(
              buffer.length - sourceStart,
              combined.length - targetStart,
            );
            if (count > 0)
              for (
                let channel = 0;
                channel < combined.numberOfChannels;
                channel++
              )
                combined
                  .getChannelData(channel)
                  .set(
                    buffer
                      .getChannelData(channel)
                      .subarray(sourceStart, sourceStart + count),
                    targetStart,
                  );
          }
          this.originalAudio.set(key, combined);
        } finally {
          this.decodingInputs.delete(input);
          input.dispose();
        }
      }
    }

    audioKey(clip) {
      return JSON.stringify([
        clip.mediaId,
        clip.in,
        Math.min(clip.out, clip.in + clip.duration * clip.speed),
      ]);
    }

    scheduleOriginal(
      project,
      begin,
      from,
      context = this.context,
      destination = this.master,
    ) {
      if (!(project.audio.original > 0)) return;
      let start = 0;
      for (const clip of project.clips) {
        const local = Math.max(0, from - start);
        const buffer =
          clip.kind === "video"
            ? this.originalAudio.get(this.audioKey(clip))
            : null;
        if (buffer && local < clip.duration) {
          const source = context.createBufferSource();
          const gain = context.createGain();
          source.buffer = buffer;
          source.playbackRate.value = clip.speed;
          const when = begin + Math.max(0, start - from);
          const remaining = clip.duration - local;
          const fade = Math.min(0.008, remaining / 3);
          gain.gain.setValueAtTime(0, when);
          gain.gain.linearRampToValueAtTime(
            model.clamp(project.audio.original, 0, 1),
            when + fade,
          );
          gain.gain.setValueAtTime(
            model.clamp(project.audio.original, 0, 1),
            when + remaining - fade,
          );
          gain.gain.linearRampToValueAtTime(0, when + remaining);
          let cleanup;
          if (project.mode === "director") {
            cleanup = context.createBiquadFilter();
            cleanup.type = "highpass";
            cleanup.frequency.value = 55;
            cleanup.Q.value = 0.5;
            source.connect(cleanup).connect(gain).connect(destination);
          } else source.connect(gain).connect(destination);
          this.originalSources.add(source);
          source.onended = () => {
            source.disconnect();
            gain.disconnect();
            cleanup?.disconnect();
            this.originalSources.delete(source);
          };
          source.start(when, local * clip.speed);
          source.stop(when + remaining);
        }
        start += clip.duration;
      }
    }

    async frame(clip, local, playing, originalVolume) {
      const item = this.media.get(clip.mediaId);
      if (!item) throw new Error("A source file is missing.");
      if (clip.kind !== "video") {
        if (
          !this.enhancement ||
          !clip.cleanup ||
          (!clip.cleanup.denoise && !clip.cleanup.sharpen)
        )
          return item.el;
        if (this.enhanced.has(clip.mediaId))
          return this.enhanced.get(clip.mediaId);
        try {
          const canvas = document.createElement("canvas");
          const scale = Math.min(
            1,
            1536 / Math.max(item.el.naturalWidth, item.el.naturalHeight),
          );
          canvas.width = Math.max(1, Math.round(item.el.naturalWidth * scale));
          canvas.height = Math.max(
            1,
            Math.round(item.el.naturalHeight * scale),
          );
          const graphics = canvas.getContext("2d", {
            willReadFrequently: true,
          });
          graphics.drawImage(item.el, 0, 0, canvas.width, canvas.height);
          const corrected = await this.enhancement.correct(
            graphics.getImageData(0, 0, canvas.width, canvas.height),
            { ...clip.cleanup, faces: item.faces || [] },
          );
          graphics.putImageData(
            new ImageData(corrected.data, corrected.width, corrected.height),
            0,
            0,
          );
          this.enhanced.set(clip.mediaId, canvas);
          if (this.enhanced.size > 2) {
            const oldest = this.enhanced.keys().next().value;
            const released = this.enhanced.get(oldest);
            released.width = released.height = 1;
            this.enhanced.delete(oldest);
          }
          return canvas;
        } catch {
          return item.el;
        }
      }
      const player = await this.player(clip);
      const target = model.clamp(
        clip.in + local * clip.speed,
        clip.in,
        Math.max(clip.in, clip.out - 0.035),
      );
      const frame = await player.sink.getCanvas(Math.max(player.first, target));
      if (!frame)
        throw new Error("The requested video frame could not be decoded.");
      return frame.canvas;
    }

    layer(element, clip, progress, alpha = 1, translate = 0, extraZoom = 1) {
      const graphics = this.graphics;
      const width = this.canvas.width;
      const height = this.canvas.height;
      const sourceWidth =
        element.videoWidth || element.naturalWidth || element.width;
      const sourceHeight =
        element.videoHeight || element.naturalHeight || element.height;
      if (!sourceWidth || !sourceHeight)
        throw new Error("The source frame is not ready.");
      const original = this.original && !this.recording;
      const rotation = original ? 0 : (clip.rotation * Math.PI) / 180;
      const rotated = Math.abs(clip.rotation % 180) === 90 && !original;
      const boxWidth = rotated ? height : width;
      const boxHeight = rotated ? width : height;
      const animation = original ? "none" : clip.animation;
      const contain = !original && clip.fit === "contain";
      let zoom =
        (original ? 1 : clip.zoom) *
        extraZoom *
        (animation === "zoom"
          ? 1 + 0.09 * progress
          : animation === "zoom-out"
            ? 1.09 - 0.09 * progress
            : 1);
      if (contain) zoom = Math.min(1, 0.94 * zoom);
      else if (!original && clip.stabilization?.length) zoom *= 1.06;
      const scale =
        (original || contain ? Math.min : Math.max)(
          boxWidth / sourceWidth,
          boxHeight / sourceHeight,
        ) * zoom;
      const drawnWidth = sourceWidth * scale;
      const drawnHeight = sourceHeight * scale;
      const containedPan =
        contain && animation === "pan"
          ? (progress - 0.5) * Math.max(0, boxWidth - drawnWidth) * 0.5
          : 0;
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
      if (contain && "filter" in graphics) {
        const backgroundScale =
          Math.max(boxWidth / sourceWidth, boxHeight / sourceHeight) * 1.08;
        graphics.save();
        if (clip.parallax && animation !== "none")
          graphics.translate(-(progress - 0.5) * boxWidth * 0.015, 0);
        graphics.filter = "blur(18px) brightness(0.5)";
        graphics.drawImage(
          element,
          (-sourceWidth * backgroundScale) / 2,
          (-sourceHeight * backgroundScale) / 2,
          sourceWidth * backgroundScale,
          sourceHeight * backgroundScale,
        );
        graphics.restore();
      }
      if (!original)
        graphics.filter = `brightness(${clip.brightness}) contrast(${clip.contrast}) saturate(${clip.saturation})`;
      let shiftX =
        containedPan + (panX * Math.max(0, drawnWidth - boxWidth)) / 2;
      let shiftY =
        ((original ? 0 : clip.panY) * Math.max(0, drawnHeight - boxHeight)) / 2;
      if (!original && clip.stabilization?.length) {
        const correction = root.VibeEnhance.offset(
          clip.stabilization,
          clip.in + progress * clip.duration * clip.speed,
        );
        const marginX = Math.abs(boxWidth - drawnWidth) / 2;
        const marginY = Math.abs(boxHeight - drawnHeight) / 2;
        shiftX = model.clamp(
          shiftX + correction.x * drawnWidth,
          -marginX,
          marginX,
        );
        shiftY = model.clamp(
          shiftY + correction.y * drawnHeight,
          -marginY,
          marginY,
        );
      }
      graphics.drawImage(
        element,
        -drawnWidth / 2 + shiftX,
        -drawnHeight / 2 + shiftY,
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
          if (key !== previous?.id && this.players.size > 2) {
            player.input.dispose();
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
      if (transition === "flash") {
        const flash = Math.sin(blend * Math.PI);
        this.graphics.fillStyle = `rgba(255,255,255,${flash * 0.72})`;
        this.graphics.fillRect(0, 0, this.canvas.width, this.canvas.height);
      }
      const total = model.duration(project);
      const fadeDuration = Math.min(0.5, total / 4);
      const fade = Math.min(
        project.intro === "fade" ? seconds / fadeDuration : 1,
        project.outro === "fade" ? (total - seconds) / fadeDuration : 1,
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
      for (const source of this.originalSources) {
        try {
          source.stop();
        } catch {}
        source.disconnect();
      }
      this.originalSources.clear();
      this.master.disconnect();
      if (this.recorder?.state === "recording") this.recorder.stop();
      this.encodedOutput?.cancel().catch(() => {});
      if (reason) this.failure = reason;
      this.finish?.();
      this.finish = null;
      this.onState();
    }

    async resumeAudio() {
      if (this.context.state === "running") return;
      let timer;
      try {
        await Promise.race([
          this.context.resume(),
          new Promise((_, reject) => {
            timer = setTimeout(
              () =>
                reject(
                  new Error(
                    "Your browser paused audio. Tap Try again to continue.",
                  ),
                ),
              5000,
            );
          }),
        ]);
      } finally {
        clearTimeout(timer);
      }
    }

    async play(project, start = 0) {
      if (!this.audio) throw new Error("Wait for the soundtrack to load.");
      if (this.closed) return;
      if (!this.recording) this.stop();
      const generation = this.playGeneration;
      this.failure = null;
      const total = model.duration(project);
      const from = model.clamp(start, 0, total - 0.001);
      await this.resumeAudio();
      if (!this.recording) {
        await this.prepare(project);
        await this.render(project, from);
      }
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
      this.scheduleOriginal(project, begin, from);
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
          if (time >= total) {
            this.time = total;
            this.onUpdate(total, total);
            this.stop();
            return;
          }
          try {
            await this.render(project, time, true);
          } catch (error) {
            this.stop(error);
            return;
          }
          if (!this.playing) return;
          this.animationFrame = requestAnimationFrame(tick);
        };
        this.animationFrame = requestAnimationFrame(tick);
      });
      if (this.failure) throw this.failure;
    }

    async clockedCodecs(project, format, budget) {
      if (!root.VideoEncoder || !root.AudioEncoder || !root.OfflineAudioContext)
        return null;
      const videoOptions = {
        width: this.canvas.width,
        height: this.canvas.height,
        bitrate: budget.videoBitrate,
      };
      const audioOptions = {
        numberOfChannels: 2,
        sampleRate: 48000,
        bitrate: 128000,
      };
      if (
        format !== "webm" &&
        (await VibeVendor.canEncodeVideo("avc", videoOptions)) &&
        (await VibeVendor.canEncodeAudio("aac", audioOptions))
      )
        return { video: "avc", audio: "aac", mp4: true };
      if (
        format !== "mp4" &&
        (await VibeVendor.canEncodeVideo("vp9", videoOptions)) &&
        (await VibeVendor.canEncodeAudio("opus", audioOptions))
      )
        return { video: "vp9", audio: "opus", mp4: false };
      return null;
    }

    async exportClocked(project, budget, codecs, generation) {
      const total = model.duration(project);
      const context = new root.OfflineAudioContext(
        2,
        Math.ceil(total * 48000),
        48000,
      );
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = this.audio;
      source.loop = project.audio.loop !== false;
      const offset = model.clamp(
        project.audio.offset || 0,
        0,
        this.audio.duration - 0.05,
      );
      const end = model.clamp(
        project.audio.end || this.audio.duration,
        offset + 0.05,
        this.audio.duration,
      );
      source.loopStart = offset;
      source.loopEnd = end;
      const volume = model.clamp(project.audio.volume, 0, 1);
      const fade = Math.min(0.6, total / 3);
      gain.gain.setValueAtTime(project.audio.fade ? 0 : volume, 0);
      if (project.audio.fade) {
        gain.gain.linearRampToValueAtTime(volume, fade);
        gain.gain.setValueAtTime(volume, total - fade);
        gain.gain.linearRampToValueAtTime(0, total);
      }
      source.connect(gain).connect(context.destination);
      source.start(0, offset);
      source.stop(Math.min(total, source.loop ? total : end - offset));
      this.scheduleOriginal(project, 0, 0, context, context.destination);
      const target = new VibeVendor.BufferTarget();
      const output = new VibeVendor.Output({
        target,
        format: codecs.mp4
          ? new VibeVendor.Mp4OutputFormat({ fastStart: false })
          : new VibeVendor.WebMOutputFormat(),
      });
      let encodedBytes = 0;
      const onEncodedPacket = (packet) => {
        encodedBytes += packet.data.byteLength;
        if (encodedBytes > budget.maximumBytes - 1024 * 1024)
          this.stop(
            new Error(
              "The recording reached the device export limit. Choose a shorter reel or compact quality.",
            ),
          );
      };
      const video = new VibeVendor.CanvasSource(this.canvas, {
        codec: codecs.video,
        bitrate: budget.videoBitrate,
        onEncodedPacket,
      });
      const audio = new VibeVendor.AudioBufferSource({
        codec: codecs.audio,
        bitrate: 128000,
        onEncodedPacket,
      });
      output.addVideoTrack(video, { frameRate: project.fps });
      output.addAudioTrack(audio);
      this.encodedOutput = output;
      this.recording = true;
      this.onState();
      const check = () => {
        if (this.closed || generation !== this.playGeneration || this.failure)
          throw this.failure || new Error("Export cancelled.");
        if (document.hidden)
          throw new Error("Keep the app visible while exporting.");
      };
      try {
        const mixed = await context.startRendering();
        check();
        await output.start();
        await audio.add(mixed);
        audio.close();
        const frames = Math.ceil(total * project.fps);
        for (let index = 0; index < frames; index++) {
          check();
          const timestamp = index / project.fps;
          await this.render(project, timestamp, true);
          check();
          await video.add(
            timestamp,
            Math.min(1 / project.fps, total - timestamp),
            { keyFrame: index % (project.fps * 2) === 0 },
          );
          this.onUpdate(Math.min(total, (index + 1) / project.fps), total);
        }
        video.close();
        await output.finalize();
        check();
        if (target.buffer.byteLength > budget.maximumBytes)
          throw new Error("The recording reached the device export limit.");
        const file = new File(
          [target.buffer],
          codecs.mp4 ? "VibeSync.mp4" : "VibeSync.webm",
          { type: codecs.mp4 ? "video/mp4" : "video/webm" },
        );
        const metadata = await validateOutput(file, total);
        metadata.encoding = "timestamped";
        this.time = total;
        return { file, metadata };
      } finally {
        if (output.state !== "finalized") await output.cancel().catch(() => {});
        if (this.encodedOutput === output) this.encodedOutput = null;
        this.recording = false;
        source.disconnect();
        gain.disconnect();
        if (!this.closed) {
          this.resize(project);
          await this.render(project, Math.min(this.time, total));
        }
        this.onState();
      }
    }

    async export(project, format = "auto") {
      if (!root.MediaRecorder || !this.canvas.captureStream)
        throw new Error("Video export is unavailable in this browser.");
      if (!this.audio) throw new Error("Wait for the soundtrack to load.");
      const source = project.audio.silent
        ? "silent"
        : project.audio.assetId || `bed:${project.audio.bed}`;
      if (
        source !== this.audioSource ||
        (!project.audio.assetId &&
          !project.audio.silent &&
          !this.musicRights?.verified)
      )
        throw new Error(
          "Reload the selected soundtrack and verify its rights before exporting.",
        );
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
      await this.resumeAudio();
      await this.prepare(project);
      await this.render(project, 0);
      if (this.closed || generation !== this.playGeneration)
        throw this.failure || new Error("Export cancelled.");
      if (project.resolution > 1080) {
        const codecs = await this.clockedCodecs(project, format, budget);
        if (this.closed || generation !== this.playGeneration)
          throw this.failure || new Error("Export cancelled.");
        if (codecs)
          return this.exportClocked(project, budget, codecs, generation);
      }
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
        player.input.dispose();
      }
      this.players.clear();
      for (const input of this.decodingInputs) input.dispose();
      this.decodingInputs.clear();
      this.originalAudio.clear();
      for (const canvas of this.enhanced.values())
        canvas.width = canvas.height = 1;
      this.enhanced.clear();
      this.enhancement = null;
      if (this.context.state !== "closed") await this.context.close();
    }
  }

  root.VibeStudio = {
    Renderer,
    drafts,
    validateOutput,
    mediaReady,
    verifyMusic,
    activateAudio,
    releaseAudio,
  };
})(globalThis);
