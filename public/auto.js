// Autonomous creation pipeline: Upload → Analyze → Understand → Select music →
// Enhance → Edit → Synchronize → Generate → Validate → Ready to share.
(function (root) {
  "use strict";

  const model = root.VibeReel;
  const director = root.VibeDirector;
  const stages = [
    ["understand", "Understanding your moments"],
    ["music", "Finding the perfect music"],
    ["enhance", "Enhancing your visuals"],
    ["story", "Creating your story"],
    ["create", "Adding cinematic touches"],
    ["check", "Final quality check"],
  ];
  const stageWeights = {
    understand: 15,
    music: 15,
    enhance: 10,
    story: 5,
    create: 45,
    check: 10,
  };
  const checkNames = {
    duration: "Length for the destination",
    framing: "Aspect ratio",
    resolution: "Resolution",
    video: "Rendered picture",
    audio: "Audio track",
    clipping: "Audio clipping",
    frames: "Black frames",
    beat: "Beat synchronization",
    transitions: "Transition timing",
    faces: "Source-frame preservation",
    music: "Music relevance",
    rights: "Music licensing and rights",
  };
  const escape = (value) => reelEscape(value);
  const clamp = model.clamp;
  const round = (value) => Number(Number(value).toFixed(3));
  let session = null;
  let preferences = null;
  let rightsConfirmed = false;
  const recentMusic = [];

  function storage() {
    return {
      getItem: (key) => getPreference(key) ?? null,
      setItem: (key, value) => setPreference(key, value),
      removeItem: (key) => removePreference(key),
    };
  }
  function prefs() {
    return (preferences ??= director.createPreferences(storage()));
  }
  function languageHint() {
    if (lang && lang !== languages[0]) return lang;
    const learned = prefs().preferredLanguage();
    if (learned) return learned;
    try {
      const names = new Intl.DisplayNames(["en"], { type: "language" });
      for (const locale of navigator.languages || [navigator.language]) {
        const name = names.of(locale.split("-")[0]);
        if (languages.includes(name)) return name;
      }
    } catch {}
    return null;
  }

  function dispose(retained = []) {
    if (!session) return;
    const old = session;
    session = null;
    old.token++;
    old.confirmation?.(false);
    document.removeEventListener("visibilitychange", old.visibility);
    for (const element of document.querySelectorAll(
      "#autoVideo, #autoListen",
    )) {
      element.pause();
      element.removeAttribute("src");
      element.load();
    }
    old.renderer?.stop(new Error("Creation cancelled."));
    old.renderer?.close().catch(() => {});
    for (const url of old.urls)
      if (!retained.includes(url)) URL.revokeObjectURL(url);
  }
  function suspend() {
    document
      .querySelectorAll("#autoVideo, #autoListen, #listen")
      .forEach((element) => element.pause());
  }
  function pause() {
    suspend();
    if (!session?.processing) return;
    const active = session;
    active.token++;
    active.confirmation?.(false);
    active.renderer?.stop(new Error("Creation paused."));
    active.renderer?.close().catch(() => {});
    active.renderer = null;
    active.processing = false;
    active.paused = true;
  }

  function rememberVersion(active) {
    const version = active.versions.find(
      (entry) => entry.id === active.versionId,
    );
    if (version)
      Object.assign(version, {
        captionDraft: active.captionDraft,
        platformSong: active.platformSong,
        recordedAcceptance: active.recordedAcceptance,
      });
  }

  function restoreVersion(active, id) {
    const version = active.versions.find((entry) => entry.id === id);
    if (!version || session !== active) return;
    rememberVersion(active);
    active.token++;
    active.confirmation?.(false);
    active.renderer?.stop(new Error("Creation cancelled."));
    active.renderer?.close().catch(() => {});
    active.renderer = null;
    active.processing = false;
    active.paused = false;
    active.customAudioUrl = null;
    active.pendingAudio = null;
    Object.assign(active, version, { versionId: version.id });
    active.options = { ...version.options };
    result(active);
  }

  const reducedMotion = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches;

  function directorMedia(media) {
    return media.map((item) => ({
      id: item.id,
      name: item.name,
      video: item.video,
      duration: item.video ? item.el.duration : undefined,
      width: item.el.videoWidth || item.el.naturalWidth,
      height: item.el.videoHeight || item.el.naturalHeight,
      scene: item.scene,
      mood: item.mood,
      autoMood: item.autoMood,
      pace: item.pace,
      tone: item.tone,
      metrics: item.metrics,
      faces: item.faces,
      subjectDetection: item.subjectDetection,
      signature: item.signature,
      focus: item.focus,
      suggestedStart: item.suggestedStart,
      sceneChanges: item.sceneChanges,
      captured: item.captured,
    }));
  }

  function chooseSegment(renderer, project) {
    const buffer = renderer.audio;
    const total = model.duration(project);
    if (!buffer || buffer.duration <= total + 1) {
      project.audio.offset = 0;
      delete project.audio.end;
      return "whole track, looped if needed";
    }
    const wave = renderer.waveform || [];
    const binSeconds = buffer.duration / wave.length;
    const bins = Math.max(1, Math.ceil(total / binSeconds));
    let best = 0,
      bestEnergy = -1;
    for (let start = 0; start + bins <= wave.length; start++) {
      let energy = 0;
      for (let index = 0; index < bins; index++) energy += wave[start + index];
      if (energy > bestEnergy) {
        bestEnergy = energy;
        best = start;
      }
    }
    let offset = best * binSeconds;
    if (renderer.beat) {
      const interval = 60 / renderer.beat.bpm;
      const cycles = Math.ceil((offset - renderer.beat.offset) / interval);
      offset = Math.max(0, renderer.beat.offset + cycles * interval);
    }
    offset = clamp(offset, 0, Math.max(0, buffer.duration - total - 0.05));
    project.audio.offset = round(offset);
    delete project.audio.end;
    return `loudest ${total.toFixed(0)}s section from ${offset.toFixed(1)}s${renderer.beat ? ", starting on a beat" : ""}`;
  }

  function normalize(renderer, project) {
    if (project.audio.silent) {
      project.audio.volume = 0;
      return { rms: 0, volume: 0 };
    }
    const buffer = renderer.audio;
    if (!buffer) return null;
    const data = buffer.getChannelData(0);
    const rate = buffer.sampleRate;
    const start = Math.floor((project.audio.offset || 0) * rate);
    const end = Math.min(
      data.length,
      start + Math.ceil(model.duration(project) * rate),
    );
    let sum = 0,
      count = 0;
    for (let index = start; index < end; index += 16) {
      sum += data[index] * data[index];
      count++;
    }
    const rms = count ? Math.sqrt(sum / count) : 0;
    if (!rms) return null;
    let volume = clamp(0.14 / rms, 0.3, 1);
    if (project.audio.original) volume *= 0.5;
    project.audio.volume = round(volume);
    return { rms: round(rms), volume: project.audio.volume };
  }

  async function sampleFrames(url, project) {
    const total = model.duration(project);
    const padding = Math.min(0.6, total / 4 + 0.05);
    const fadeIn =
      project.intro === "fade" ? padding : Math.min(0.15, total / 5);
    const fadeOut =
      project.outro === "fade" ? padding : Math.min(0.15, total / 5);
    if (total - fadeIn - fadeOut < 0.5) return { sampled: 0, black: 0 };
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 32;
    const graphics = canvas.getContext("2d", { willReadFrequently: true });
    try {
      await VibeStudio.mediaReady(video, "loadeddata", () => {
        video.src = url;
      });
      let sampled = 0,
        black = 0;
      for (let index = 0; index < 5; index++) {
        const time = fadeIn + ((total - fadeIn - fadeOut) * (index + 0.5)) / 5;
        try {
          await Promise.race([
            VibeStudio.mediaReady(video, "seeked", () => {
              video.currentTime = time;
            }),
            new Promise((_, reject) =>
              setTimeout(() => reject(new Error("seek timeout")), 4000),
            ),
          ]);
        } catch {
          break;
        }
        graphics.drawImage(video, 0, 0, 32, 32);
        const pixels = graphics.getImageData(0, 0, 32, 32).data;
        let light = 0;
        for (let offset = 0; offset < pixels.length; offset += 4)
          light +=
            (pixels[offset] + pixels[offset + 1] + pixels[offset + 2]) / 3;
        sampled++;
        if (light / 1024 < 10) black++;
      }
      return sampled ? { sampled, black } : null;
    } catch {
      return null;
    } finally {
      video.removeAttribute("src");
      video.load();
    }
  }

  function createMeter(renderer, soundEnabled = true) {
    const analyser = renderer.context.createAnalyser();
    analyser.fftSize = 2048;
    const data = new Float32Array(analyser.fftSize);
    let peak = 0,
      sum = 0,
      count = 0,
      timer = null,
      connected = false,
      monitoring = false;
    const monitorWanted = () =>
      soundEnabled && document.getElementById("autoMonitor")?.checked !== false;
    const poll = () => {
      if (!connected && renderer.recording) {
        try {
          renderer.master.connect(analyser);
          connected = true;
        } catch {}
      }
      if (!connected) return;
      if (renderer.recording && monitorWanted() !== monitoring) {
        try {
          if (monitoring)
            renderer.master.disconnect(renderer.context.destination);
          else renderer.master.connect(renderer.context.destination);
          monitoring = !monitoring;
        } catch {}
      }
      analyser.getFloatTimeDomainData(data);
      for (const value of data) {
        const level = Math.abs(value);
        if (level > peak) peak = level;
        sum += value * value;
        count++;
      }
    };
    return {
      start() {
        timer = setInterval(poll, 40);
      },
      finish() {
        clearInterval(timer);
        try {
          renderer.master.disconnect(analyser);
        } catch {}
        if (monitoring)
          try {
            renderer.master.disconnect(renderer.context.destination);
          } catch {}
        return count
          ? { peak: round(peak), rms: round(Math.sqrt(sum / count)) }
          : null;
      },
    };
  }

  async function measureAudio(file) {
    let input;
    try {
      input = new VibeVendor.Input({
        source: new VibeVendor.BlobSource(file),
        formats: VibeVendor.ALL_FORMATS,
      });
      const track = await input.getPrimaryAudioTrack();
      if (!track) return null;
      const sink = new VibeVendor.AudioBufferSink(track);
      let peak = 0,
        sum = 0,
        count = 0;
      for await (const packet of sink.buffers()) {
        const buffer = packet.buffer;
        for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
          const data = buffer.getChannelData(channel);
          for (let index = 0; index < data.length; index += 8) {
            const value = Math.abs(data[index]);
            if (value > peak) peak = value;
            sum += value * value;
            count++;
          }
        }
      }
      return count
        ? {
            peak: round(peak),
            rms: round(Math.sqrt(sum / count)),
            source: "encoded output",
          }
        : null;
    } catch {
      return null;
    } finally {
      input?.dispose();
    }
  }

  async function sampleMotion(file, project, renderer) {
    if (
      !project.clips.some((clip) => clip.kind === "video" && clip.duration >= 1)
    )
      return { checked: 0, frozen: 0 };
    const input = new VibeVendor.Input({
      source: new VibeVendor.BlobSource(file),
      formats: VibeVendor.ALL_FORMATS,
    });
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 32;
    const graphics = canvas.getContext("2d", { willReadFrequently: true });
    const signature = (source) => {
      graphics.drawImage(source, 0, 0, 32, 32);
      return graphics.getImageData(0, 0, 32, 32).data;
    };
    const difference = (left, right) => {
      let sum = 0;
      for (let index = 0; index < left.length; index += 4)
        sum +=
          Math.abs(left[index] - right[index]) +
          Math.abs(left[index + 1] - right[index + 1]) +
          Math.abs(left[index + 2] - right[index + 2]);
      return sum / (32 * 32 * 3);
    };
    try {
      const track = await input.getPrimaryVideoTrack();
      const sink = new VibeVendor.CanvasSink(track, { width: 96, poolSize: 2 });
      let start = 0;
      let checked = 0;
      let frozen = 0;
      for (const clip of project.clips) {
        if (clip.kind === "video" && clip.duration >= 1) {
          const begin = Math.max(
            clip.transitionDuration || 0,
            clip.duration * 0.35,
          );
          const end = clip.duration * 0.75;
          if (end > begin) {
            const sourceFirst = signature(
              await renderer.frame(clip, begin, false, 0),
            );
            const sourceLast = signature(
              await renderer.frame(clip, end, false, 0),
            );
            if (difference(sourceFirst, sourceLast) > 3) {
              const first = await sink.getCanvas(start + begin);
              const last = await sink.getCanvas(start + end);
              if (first && last) {
                checked++;
                if (
                  difference(signature(first.canvas), signature(last.canvas)) <
                  0.3
                )
                  frozen++;
              }
            }
          }
        }
        const player = renderer.players.get(clip.id);
        if (player) {
          player.input.dispose();
          renderer.players.delete(clip.id);
        }
        start += clip.duration;
      }
      return { checked, frozen };
    } catch {
      return null;
    } finally {
      input.dispose();
      canvas.width = canvas.height = 1;
    }
  }

  function licence(project, customName) {
    if (project.audio.silent)
      return "No soundtrack embedded; upload permissions remain your responsibility.";
    if (project.audio.assetId)
      return `Your own audio file (${customName || "custom audio"}); you confirmed the rights to use it`;
    return `ISC synthesized instrumental “${beds[project.audio.bed][0]}”; file hash and synchronization/distribution record verified.`;
  }

  function musicFit(style, project) {
    const tags = beds[project.audio.bed][3].split(" ");
    return style.musicMoods.filter((mood) => tags.includes(mood)).length;
  }

  function stageView(media) {
    return `<div class="wrap wide auto-view"><ol class="auto-steps"><li class="done">${icon("check")} Upload</li><li class="active">${icon("sparkles")} Create automatically</li><li>${icon("share-2")} Download or share</li></ol>
      <section class="auto-stage"><div id="autoCanvasWrap" class="auto-canvas-wrap" ${rightsConfirmed ? "" : "hidden"}><canvas id="autoCanvas" aria-label="Reel being created"></canvas></div>
      <div class="auto-progress"><h1 id="autoHeading" class="auto-heading">${rightsConfirmed ? "Creating your Reel" : "Confirm media permissions"}</h1>
      <div id="autoRights" class="auto-rights" hidden><label><input id="autoRightsCheck" type="checkbox" aria-describedby="autoNote"> I have permission to edit and share these ${media.length} file${media.length === 1 ? "" : "s"} and the selected music.</label></div>
      <ul id="autoStages" aria-live="polite" ${rightsConfirmed ? "" : "hidden"}>${stages.map(([id, label]) => `<li data-stage="${id}"><span class="auto-dot"></span><span>${label}</span><small></small></li>`).join("")}</ul>
      <progress id="autoProgress" max="100" value="0" aria-label="Creation progress" ${rightsConfirmed ? "" : "hidden"}></progress><small id="autoNote" role="status"></small><button class="soft" id="autoCancel">Cancel</button></div></section></div>`;
  }

  function setStage(id, state, detail = "") {
    const row = document.querySelector(`#autoStages [data-stage="${id}"]`);
    if (!row) return;
    row.dataset.state = state;
    row.querySelector("small").textContent = detail;
    const progress = document.getElementById("autoProgress");
    if (progress)
      progress.value = [
        ...document.querySelectorAll('#autoStages [data-state="done"]'),
      ].reduce(
        (total, element) => total + stageWeights[element.dataset.stage],
        0,
      );
  }
  const note = (text) => {
    const element = document.getElementById("autoNote");
    if (element) element.textContent = text;
  };

  async function confirmRights(active) {
    if (rightsConfirmed) return true;
    const panel = document.getElementById("autoRights");
    if (!panel) return false;
    panel.hidden = false;
    const check = document.getElementById("autoRightsCheck");
    const stage = panel.closest(".auto-stage");
    stage.style.gridTemplateColumns = "minmax(0, 1fr)";
    note(
      "Waiting for your confirmation. Checking the box starts your Reel automatically.",
    );
    check.focus({ preventScroll: true });
    panel.scrollIntoView({ block: "center", behavior: "auto" });
    return new Promise((resolve) => {
      active.confirmation = (confirmed) => {
        active.confirmation = null;
        panel.hidden = true;
        if (confirmed && session === active) {
          stage.style.removeProperty("grid-template-columns");
          document.getElementById("autoHeading").textContent =
            "Creating your Reel";
          for (const id of ["autoCanvasWrap", "autoStages", "autoProgress"])
            document.getElementById(id).hidden = false;
          note("");
        }
        resolve(confirmed);
      };
      check.onchange = () => {
        if (!check.checked) return;
        rightsConfirmed = true;
        active.confirmation(true);
      };
    });
  }

  async function produce(active, plan, attempt = 0) {
    const { renderer, token } = active;
    const project = model.copy(plan.project);
    const customFile = active.options.silent
      ? null
      : active.options.customAudio || null;
    project.audio.silent = active.options.silent;
    if (project.audio.silent) project.audio.original = 0;
    if (customFile) {
      project.audio.assetId = active.options.customAudioId;
      project.audio.bed = 0;
    }
    setStage("music", "active");
    let buffer;
    try {
      buffer = await renderer.loadAudio(project, customFile);
    } catch (error) {
      if (customFile || token !== active.token) throw error;
      active.audioFallback = error.message;
      project.audio.silent = true;
      project.audio.original = 0;
      buffer = await renderer.loadAudio(project);
    }
    if (!buffer || token !== active.token)
      throw new Error("Creation cancelled.");
    await renderer.beatPromise;
    if (token !== active.token) throw new Error("Creation cancelled.");
    const segment = project.audio.silent
      ? "No soundtrack"
      : chooseSegment(renderer, project);
    const level = normalize(renderer, project);
    if (attempt > 0) {
      project.audio.volume = Math.min(
        project.audio.volume,
        plan.project.audio.volume,
      );
      if (level) level.volume = project.audio.volume;
    }
    let beatNote = "no usable beat estimate";
    if (renderer.beat) {
      beatNote = `${renderer.beat.bpm} BPM estimated`;
      if (plan.beatCut || plan.style.transition !== "cut") {
        try {
          model.align(project, renderer.beats(project));
          beatNote += ", cuts snapped to beats";
        } catch {
          beatNote += ", cuts kept on edit timing";
        }
      }
    }
    const beatScore = director.beatSyncScore(project, renderer.beats(project));
    setStage(
      "music",
      "done",
      project.audio.silent
        ? active.audioFallback
          ? `Silent fallback: ${active.audioFallback}`
          : "No soundtrack"
        : `${customFile ? customFile.name : beds[project.audio.bed][0]} · ${segment} · ${beatNote}`,
    );
    await renderer.prepareVisuals(project);
    if (token !== active.token) throw new Error("Creation cancelled.");
    setStage(
      "enhance",
      "done",
      `${project.clips.length} clips prepared · ${project.clips.filter((clip) => clip.stabilization?.length).length} stabilized · ${project.framing === "contain" ? "whole frame retained" : "fill-frame crop"}`,
    );
    renderer.resize(project);
    await renderer.render(project, Math.min(0.5, model.duration(project) / 2));
    if (!rightsConfirmed || token !== active.token)
      throw new Error("Creation cancelled.");
    setStage("create", "active");
    await renderer.prepare(project);
    if (token !== active.token) throw new Error("Creation cancelled.");
    if (!root.MediaRecorder || !renderer.canvas.captureStream)
      throw new Error("Video export is unavailable in this browser.");
    renderer.resize(project, true);
    await renderer.render(project, model.duration(project) * 0.4);
    const cover = renderer.canvas.toDataURL("image/jpeg", 0.85);
    renderer.resize(project);
    document.getElementById("autoProgress").hidden = false;
    const meter = createMeter(
      renderer,
      !active.options.demo || active.options.demoSound,
    );
    const exporting = renderer.export(project, "auto");
    meter.start();
    let result,
      measured = null;
    try {
      result = await exporting;
    } catch (error) {
      if (
        error.code === "RENDER_TIMING" &&
        !attempt &&
        token === active.token
      ) {
        meter.finish();
        note("Optimizing the video for this device and checking timing again…");
        const adjusted = model.copy(plan.project);
        adjusted.resolution = 720;
        return await produce(active, { ...plan, project: adjusted }, 1);
      }
      throw error;
    } finally {
      measured = meter.finish();
    }
    if (token !== active.token) throw new Error("Creation cancelled.");
    setStage(
      "create",
      "done",
      `${result.metadata.width} × ${result.metadata.height} · ${result.metadata.duration.toFixed(1)}s · ${(result.file.size / 1000000).toFixed(1)} MB`,
    );
    setStage("check", "active");
    note("Checking frames, audio levels and destination rules…");
    const url = URL.createObjectURL(result.file);
    active.urls.push(url);
    const picture = await hasPicture(url);
    const [frames, decoded, motion] = await Promise.all([
      picture ? sampleFrames(url, project) : null,
      measureAudio(result.file),
      picture ? sampleMotion(result.file, project, renderer) : null,
    ]);
    const audio =
      decoded || (measured ? { ...measured, source: "pre-encoder mix" } : null);
    if (token !== active.token) throw new Error("Creation cancelled.");
    const review = director.review({
      platform: project.platform,
      duration: result.metadata.duration,
      expectedDuration: model.duration(project),
      fps: project.fps,
      ratio: project.ratio,
      framing: project.framing,
      width: result.metadata.width,
      height: result.metadata.height,
      hasPicture: picture && !motion?.frozen,
      audioCodec: result.metadata.audioCodec,
      audioPeak: audio?.peak ?? null,
      audioRms: audio?.rms ?? null,
      blackFrames: frames ? frames.black : null,
      sampledFrames: frames?.sampled || 0,
      beatScore,
      shortestClip: Math.min(...project.clips.map((clip) => clip.duration)),
      musicFit: customFile ? 1 : musicFit(plan.style, project),
      musicRights: renderer.musicRights,
      silent: project.audio.silent,
      styleLabel: plan.style.label,
      rightsConfirmed,
      licence: licence(project, customFile?.name),
    });
    const correctable = review.failed.filter((id) =>
      ["clipping", "frames", "duration"].includes(id),
    );
    if (
      !review.passed &&
      attempt === 0 &&
      correctable.length === review.failed.length
    ) {
      note(`Correcting ${correctable.join(" and ")} and rendering again…`);
      setStage("check", "active", "Automatic correction in progress");
      const corrected = model.copy(plan.project);
      if (correctable.includes("duration")) corrected.resolution = 720;
      if (correctable.includes("clipping")) {
        corrected.audio.volume = round(project.audio.volume * 0.75);
        corrected.audio.original = round((project.audio.original || 0) * 0.75);
      }
      if (correctable.includes("frames"))
        corrected.clips.forEach((clip) => {
          clip.brightness = round(Math.min(1.18, clip.brightness + 0.08));
        });
      URL.revokeObjectURL(url);
      return produce(active, { ...plan, project: corrected }, 1);
    }
    setStage(
      "check",
      review.passed ? "done" : "failed",
      review.passed
        ? `${review.checks.length} checks passed${review.warnings.length ? `, ${review.warnings.length} advisory` : ""}`
        : `Failed: ${review.failed.map((id) => checkNames[id]).join(", ")}`,
    );
    if (!review.passed) {
      URL.revokeObjectURL(url);
      throw new Error(
        `Quality check failed: ${review.failed.map((id) => `${checkNames[id] || id}: ${review.checks.find((check) => check.id === id)?.detail || "failed"}`).join("; ")}. The video has not been released.`,
      );
    }
    return {
      project,
      file: result.file,
      url,
      cover,
      metadata: result.metadata,
      review,
      beatScore,
      level,
      levels: audio,
      motion,
      sync: result.metadata.sync,
      segment,
      attempts: attempt + 1,
    };
  }

  function openStudio(media, project, customAudio) {
    root.VibeAuto.suspend();
    current = media[0];
    edit(project, customAudio);
  }

  async function start(media, options = {}, retained = null) {
    const versions = retained?.versions || [];
    const retainedUrls = versions.map((version) => version.output.url);
    dispose(retainedUrls);
    if (!media?.length) throw new Error("Choose photos or videos first.");
    nav(0, "processing");
    const app = document.getElementById("app");
    app.innerHTML = stageView(media);
    draw();
    const active = {
      token: 0,
      media,
      urls: retainedUrls,
      versions,
      returnVersionId: retained?.returnVersionId,
      generation: retained?.generation || 0,
      options: {
        platform:
          options.platform || prefs().preferredPlatform() || "Instagram Reel",
        occasion: options.occasion || "Not specified",
        seconds: options.seconds || null,
        style: options.style || null,
        bed: Number.isInteger(options.bed) ? options.bed : null,
        customAudio: options.customAudio || null,
        customAudioId: options.customAudioId || null,
        silent: options.silent === true,
        ratio: options.ratio || null,
        framing: options.framing === "contain" ? "contain" : "cover",
        demo: options.demo === true,
        demoSound: options.demoSound === true,
      },
      captionDraft: options.captionDraft,
      platformSong: tracks.some((track) => track.id === options.platformSong)
        ? options.platformSong
        : null,
      renderer: null,
      processing: true,
    };
    session = active;
    const runToken = active.token;
    active.visibility = () => {
      if (!document.hidden || session !== active) return;
      document
        .querySelectorAll("#autoVideo, #autoListen")
        .forEach((element) => element.pause());
      if (active.processing && active.renderer?.recording)
        active.renderer.stop(
          new Error(
            "Creation interrupted. Keep this tab visible and try again.",
          ),
        );
    };
    document.addEventListener("visibilitychange", active.visibility);
    document.getElementById("autoCancel").onclick = () => {
      if (active.versions.length) {
        restoreVersion(
          active,
          active.returnVersionId || active.versions.at(-1).id,
        );
        return;
      }
      VibeNavigation.back();
    };
    try {
      if (!(await confirmRights(active)) || session !== active) return;
      setStage("understand", "active");
      const analysed = directorMedia(media);
      const summary = director.profile(analysed, active.options.occasion);
      const planOptions = {
        platform: active.options.platform,
        occasion: active.options.occasion,
        seconds: active.options.seconds ?? prefs().preferredSeconds(),
        beds,
        preferences: prefs(),
        reducedMotion: reducedMotion(),
        ratio: active.options.ratio,
        framing: active.options.framing,
        excludeBeds: [
          ...recentMusic.slice(-4),
          ...versions.map((version) => version.output.project.audio.bed),
        ],
        excludeStyles: versions.map((version) => version.plan.style.id),
        variation: active.generation,
        language: languageHint(),
      };
      const variants = director.variants(analysed, planOptions);
      let plan = active.generation
        ? director.plan(analysed, planOptions)
        : variants[0];
      if (active.options.style) {
        plan =
          variants.find(
            (variant) => variant.style.id === active.options.style,
          ) ||
          director.plan(analysed, {
            ...planOptions,
            style: active.options.style,
          });
      }
      if (Number.isInteger(active.options.bed)) {
        plan = { ...plan, project: model.copy(plan.project) };
        plan.project.audio.bed = active.options.bed;
        plan.decisions = [
          ...plan.decisions,
          `Music: ${beds[active.options.bed][0]} chosen by you`,
        ];
      }
      if (options.project) {
        const preserved = model.copy(options.project);
        model.dimensions(preserved);
        if (
          !preserved.clips?.length ||
          preserved.clips.some(
            (clip) => !media.some((item) => item.id === clip.mediaId),
          )
        )
          throw new Error("The selected edit is missing its source media.");
        if (Number.isInteger(active.options.bed))
          preserved.audio.bed = active.options.bed;
        delete preserved.audio.assetId;
        preserved.audio.silent = active.options.silent;
        plan = {
          ...plan,
          project: preserved,
          decisions: [
            ...plan.decisions,
            "Visual edit and duration preserved for this soundtrack change",
          ],
        };
      }
      active.variants = variants;
      active.plan = plan;
      active.summary = summary;
      setStage(
        "story",
        "done",
        `${plan.project.clips.length} moments arranged`,
      );
      setStage("enhance", "active");
      setStage(
        "understand",
        "done",
        `${summary.dominantScene === "Uncertain" ? "Mixed scenes" : summary.dominantScene} · ${summary.photos} photo${summary.photos === 1 ? "" : "s"}, ${summary.videos} video${summary.videos === 1 ? "" : "s"} · ${plan.style.label} style${plan.removed.length ? ` · ${plan.removed.length} file${plan.removed.length === 1 ? "" : "s"} set aside` : ""}`,
      );
      active.renderer = new VibeStudio.Renderer(
        document.getElementById("autoCanvas"),
        media,
      );
      active.renderer.onUpdate = (time, total) => {
        const bar = document.getElementById("autoProgress");
        if (bar && active.renderer?.recording)
          bar.value = 45 + Math.min(45, (time / total) * 45);
        if (active.renderer?.recording)
          note(
            `Rendering ${Math.round((time / total) * 100)}% · ${Math.max(0, total - time).toFixed(0)}s remaining · keep this tab visible`,
          );
      };
      active.renderer.resize(plan.project);
      await active.renderer.render(plan.project, 0);
      const output = await produce(active, plan);
      if (session !== active || active.token !== runToken) return;
      active.output = output;
      if (active.options.seconds)
        active.options.seconds = model.duration(output.project);
      note("");
      prefs().record({
        type: "created",
        style: plan.style.id,
        platform: output.project.platform,
      });
      if (!output.project.audio.silent && !output.project.audio.assetId) {
        recentMusic.push(output.project.audio.bed);
        if (recentMusic.length > 8) recentMusic.shift();
      }
      active.versionId = model.id();
      active.versions.push({
        id: active.versionId,
        plan,
        summary,
        output,
        options: { ...active.options },
        captionDraft: active.captionDraft,
        platformSong: active.platformSong,
        recordedAcceptance: false,
      });
      await active.renderer.close();
      active.renderer = null;
      result(active);
    } catch (error) {
      if (session !== active || active.token !== runToken) return;
      note("");
      const failed = document.querySelector(
        '#autoStages [data-state="active"]',
      );
      if (failed) failed.dataset.state = "failed";
      app
        .querySelector(".auto-progress")
        .insertAdjacentHTML(
          "beforeend",
          `<p class="auto-error">${escape(error.message)}</p><div class="row"><button class="primary" id="autoRetry">Try again</button>${versions.length ? '<button class="soft" id="autoPrevious">Return to previous version</button>' : '<button class="soft" id="autoStudio">Open the studio instead</button>'}</div>`,
        );
      document.getElementById("autoRetry").onclick = () => {
        VibeStudio.activateAudio();
        return start(media, active.options, {
          versions: active.versions,
          generation: active.generation,
        });
      };
      const previous = document.getElementById("autoPrevious");
      if (previous)
        previous.onclick = () =>
          restoreVersion(active, active.returnVersionId || versions.at(-1).id);
      const studio = document.getElementById("autoStudio");
      if (studio)
        studio.onclick = () => {
          const plan = active.plan;
          openStudio(media, plan?.project, active.options.customAudio);
        };
      document.getElementById("autoCancel").hidden = true;
      draw();
    } finally {
      active.processing = false;
    }
  }

  function suggestions(
    style,
    selectedSong = null,
    queryText = "",
    collection = "Indian",
    expanded = false,
  ) {
    const language = lang || languages[0];
    const scores = new Map(
      rank(
        style.musicMoods[0],
        language,
        genres[0],
        saved || [],
        style.musicPace,
        queryText,
      ).map((track) => [track.id, track.score]),
    );
    const matches = browseTracks({
      collection,
      language,
      query: queryText,
    }).sort(
      (left, right) =>
        (scores.get(right.id) || 0) - (scores.get(left.id) || 0) ||
        left.id - right.id,
    );
    const list = expanded ? matches : matches.slice(0, 6);
    if (!list.length)
      return '<p class="auto-fine" role="status">No matching songs. Try another language or search.</p>';
    const query = (track) =>
      encodeURIComponent(`${track.title} ${track.artist} ${track.album}`);
    return `<p class="auto-fine">${list.length} of ${matches.length} songs · ${escape(collection)}</p><ul class="auto-songs">${list
      .map(
        (track) =>
          `<li><div class="row"><strong>${escape(track.title)}</strong><button type="button" class="soft" data-song="${track.id}" aria-pressed="${selectedSong === track.id}">${icon(selectedSong === track.id ? "check" : "plus")} ${selectedSong === track.id ? "Selected" : "Choose song"}</button></div><small>${escape(track.artist)} · ${escape(track.lang)} · ${escape(track.genre)}</small><span>${[
            ["Spotify", "https://open.spotify.com/search/"],
            ["Apple Music", "https://music.apple.com/us/search?term="],
            ["YouTube Music", "https://music.youtube.com/search?q="],
          ]
            .map(
              ([name, url]) =>
                `<a target="_blank" rel="noreferrer" href="${url}${query(track)}">${name}</a>`,
            )
            .join("")}</span></li>`,
      )
      .join(
        "",
      )}</ul>${matches.length > list.length ? '<button id="autoShowAllSongs" type="button" class="soft">Show all matching songs</button>' : ""}`;
  }

  function soundtrackCard(active) {
    const { output, plan } = active;
    const project = output.project;
    const custom = active.options.customAudio;
    const silent = project.audio.silent;
    const bedUrl = (index) =>
      root.VibeAssets?.[`music/${index}.mp3`] || `music/${index}.mp3`;
    const currentName = silent
      ? "No soundtrack"
      : custom
        ? custom.name
        : `${beds[project.audio.bed][0]} · ${beds[project.audio.bed][1]}`;
    const tags = (index) => beds[index][3].split(" ").join(" / ");
    return `<section id="soundtrackOptions" class="auto-soundtrack"><h2>${icon("music-2")} Soundtrack</h2>
      <p class="auto-current-track"><strong>${escape(currentName)}</strong><small>${silent ? escape(active.audioFallback || "Silent version for platform-native music") : custom ? "Your own audio file; permissions are user-confirmed" : `${escape(beds[project.audio.bed][2])} pace · ${escape(tags(project.audio.bed))} · ${Number.isInteger(active.options.bed) ? "chosen by you" : `chosen for the ${escape(plan.style.label.toLowerCase())} style`}`} ${silent ? "" : `· ${escape(output.segment)}`}</small></p>
      <p id="autoPreviewName" class="auto-fine" role="status">Preview: ${escape(currentName)}</p><audio id="autoListen" controls preload="none" src="${custom ? active.customAudioUrl : bedUrl(project.audio.bed)}" aria-label="Soundtrack preview"></audio>
      <details class="auto-details" open><summary>Choose an instrumental</summary>
      <ul class="auto-tracks">${beds
        .map(
          (bed, index) =>
            `<li class="${!silent && !custom && index === project.audio.bed ? "current" : ""}"><div><strong>${escape(bed[0])}</strong><small>${escape(bed[1])} · ${escape(bed[2])} pace</small></div><button type="button" class="icon-button" data-listen="${index}" title="Listen to ${escape(bed[0])}" aria-label="Listen to ${escape(bed[0])}" aria-pressed="false">${icon("play")}</button>${!silent && !custom && index === project.audio.bed ? `<span class="auto-tag">Selected</span>` : `<button type="button" class="soft" data-use-bed="${index}">Use this</button>`}</li>`,
        )
        .join("")}</ul></details>
      <div class="row"><button type="button" id="autoOwnAudio" class="soft" aria-describedby="audioRightsNotice">${icon("upload")} Use licensed audio</button><button type="button" id="autoSilent" class="soft" ${silent ? "disabled" : ""}>${icon("volume-x")} Silent version</button></div><small id="audioRightsNotice">Selecting your own audio confirms your permission to include it in exported videos.</small>
      <h3 id="autoSongHeading">Indian & Bollywood songs</h3><div class="paired-fields"><label>Song collection<select id="autoSongCollection">${songCollections.map((collection) => `<option ${collection === (active.songCollection || "Indian") ? "selected" : ""}>${collection}</option>`).join("")}</select></label><label>Song language<select id="autoSongLanguage">${languages.map((name) => `<option ${name === lang ? "selected" : ""}>${escape(name)}</option>`).join("")}</select></label></div><label>Search songs<input id="autoSongQuery" type="search" autocomplete="off" placeholder="Bollywood, title or artist…"></label><p id="autoSongSelection" class="auto-fine" role="status"></p><div id="autoSongResults"></div><button class="soft" type="button" onclick="browseMusic({collection:'Bollywood'})">Browse Bollywood catalog</button>
      <small class="auto-fine">Catalog links do not include audio. Availability and permitted uses depend on the destination account and region.</small>
    </section>`;
  }

  function result(active) {
    nav(0, "reel", { version: active.versionId });
    const version = active.versions.find(
      (entry) => entry.id === active.versionId,
    );
    const { output, plan, summary } = active;
    const project = output.project;
    const spec = director.platformSpec(project.platform);
    const captions = plan.captions;
    const captionText =
      active.captionDraft ??
      [captions.caption, captions.hashtags.join(" ")].join("\n\n");
    const total = model.duration(project);
    const durationChoices = [
      ...new Set(
        [
          0,
          active.options.seconds,
          6,
          10,
          15,
          20,
          30,
          45,
          60,
          90,
          120,
          180,
        ].filter((value) => Number.isFinite(value)),
      ),
    ]
      .sort((left, right) => left - right)
      .filter((value) => value <= spec.maximumSeconds);
    if (active.options.customAudio && !active.customAudioUrl) {
      active.customAudioUrl = URL.createObjectURL(active.options.customAudio);
      active.urls.push(active.customAudioUrl);
    }
    const app = document.getElementById("app");
    app.innerHTML = `<div class="wrap wide auto-view autonomous-result"><h1 class="auto-heading">${active.options.demo ? "Demo Reel" : "Your Reel"}</h1>
    <div class="auto-result">
      <section id="autoDelivery" class="auto-player"><span class="auto-pick">${icon(plan.pick && active.options.bed === null && !active.options.customAudio ? "award" : "sliders-horizontal")} ${plan.pick && active.options.bed === null && !active.options.customAudio ? "VibeSync Pick" : "Your version"} · ${escape(plan.style.label)}</span>
        <video id="autoVideo" controls playsinline preload="metadata" style="--reel-ratio:${output.metadata.width / output.metadata.height}" src="${output.url}" poster="${output.cover}" aria-label="Your finished reel"></video>
        <p class="auto-meta">${output.metadata.duration.toFixed(1)}s · ${project.resolution >= 1080 ? "Full HD" : "HD"} · ${project.audio.silent ? "No soundtrack" : escape(active.options.customAudio?.name || beds[project.audio.bed][0])}</p>
        <p class="auto-quality ${output.review.passed ? "pass" : "fail"}">${icon(output.review.passed ? "shield-check" : "shield-alert")} ${output.review.passed ? `${output.review.checks.filter((check) => check.status === "pass").length} checks passed${output.review.warnings.length ? ` · ${output.review.warnings.length} need review` : ""}` : "Quality check found problems"}${output.attempts > 1 ? " · corrected automatically once" : ""}</p>
        <div class="row auto-actions"><a id="downloadMix" class="primary" href="${output.url}" download="${escape(output.file.name)}">${icon("download")} Download</a><button id="shareMix" class="soft">${icon("share-2")} Share</button><button id="autoRegenerate" class="soft">${icon("refresh-cw")} Regenerate</button><button id="autoReset" class="soft">${icon("plus")} Create Another</button></div>
        <div id="autoSongHandoff">${platformSongActions(active.platformSong)}</div>
        <div class="auto-version-picker" ${active.versions.length < 2 ? "hidden" : ""}><label>Version<select id="autoVersion">${active.versions.map((version, index) => `<option value="${version.id}" ${version.id === active.versionId ? "selected" : ""}>${index + 1} · ${escape(version.plan.style.label)} · ${escape(version.output.project.audio.silent ? "Silent" : version.options.customAudio?.name || beds[version.output.project.audio.bed][0])}</option>`).join("")}</select></label><button id="autoRemoveVersion" class="soft icon-button" aria-label="Remove current version" title="Remove current version">${icon("trash-2")}</button></div>
        <p id="shareStatus" role="status"></p>
        <details id="autoMore" class="auto-details"><summary>Details &amp; extras</summary><div class="row"><a id="autoCoverLink" class="soft" href="${output.cover}" download="VibeSync-cover.jpg">${icon("image-down")} Cover</a><button id="autoOpenStudio" class="soft">${icon("sliders-horizontal")} Open studio</button><button type="button" id="autoSaveProject" class="soft">${icon("save")} Save project</button><span id="autoSaveStatus" role="status" class="auto-fine"></span></div><small id="instructions"></small>
        <div class="row">${["Instagram", "Facebook", "WhatsApp Status", "YouTube Shorts"].map((name) => `<button class="soft" data-destination="${name}">${name}</button>`).join("")}</div>
        <details class="auto-details"><summary>Why this edit</summary><ul>${plan.decisions.map((line) => `<li>${escape(line)}</li>`).join("")}<li>Soundtrack: ${escape(output.segment)}${output.level ? `, level set to ${Math.round(output.level.volume * 100)}%` : ""}</li></ul><small>Ranked styles: ${plan.ranked.map((row) => `${escape(row.label)} ${row.score.toFixed(1)}`).join(" · ")}</small></details>
        <details class="auto-details"><summary>Quality report</summary><ul class="auto-checks">${output.review.checks.map((check) => `<li data-status="${check.status}"><b>${escape(checkNames[check.id] || check.id)}</b><span>${escape(check.detail)}</span></li>`).join("")}</ul><small>${escape(spec.verification)}${spec.source ? ` · <a href="${spec.source}" target="_blank" rel="noreferrer">Official specifications</a>` : ""}. Camera metadata is not copied into the export.</small></details>
        </details>
      </section>
      <section class="auto-caption"><h2>Caption and hashtags</h2><textarea id="autoCaption" rows="4" maxlength="2200" aria-label="Post caption">${escape(captionText)}</textarea>
        <div class="row"><button id="autoCopyCaption" class="soft">${icon("copy")} Copy caption</button></div>
      </section>
    </div>
    <details id="autoAdjust" class="auto-adjust"><summary>Customize (optional)</summary><div class="auto-adjust-grid">
      <label>Music<select id="autoMusic"><option value="auto" ${active.options.bed === null && !project.audio.silent && !project.audio.assetId ? "selected" : ""}>AI Recommended</option>${beds.map((bed, index) => `<option value="${index}" ${!project.audio.silent && !project.audio.assetId && index === active.options.bed ? "selected" : ""}>${escape(bed[0])} · ${escape(bed[1])}</option>`).join("")}<option value="custom" ${!project.audio.silent && project.audio.assetId ? "selected" : ""}>Your own audio file…</option><option value="silent" ${project.audio.silent ? "selected" : ""}>No soundtrack</option></select></label>
      <label>Creative Style<select id="autoStyle"><option value="">AI Recommended</option>${director.styles.map((style) => `<option value="${style.id}" ${style.id === active.options.style ? "selected" : ""}>${escape(style.label)}</option>`).join("")}</select></label>
      <label>Duration<select id="autoSeconds">${durationChoices.map((value) => `<option value="${value}" ${value === (active.options.seconds || 0) ? "selected" : ""}>${value ? `${value} seconds` : "Automatic"}</option>`).join("")}</select></label>
      <input id="autoCustomAudio" type="file" accept="audio/*,.mp3,.wav,.aac,.m4a" hidden></div>
      <small id="autoCustomName">${active.options.customAudio ? escape(active.options.customAudio.name) : ""}</small>
      <details id="autoMusicOptions" class="auto-details"><summary>Music library</summary>${soundtrackCard(active)}</details>
    </details></div>`;
    draw();
    const panel = document.getElementById("autoDelivery");
    const status = document.getElementById("shareStatus");
    const video = document.getElementById("autoVideo");
    video.volume = 1;
    video.muted = active.options.demo && !active.options.demoSound;
    video.onended = () => {
      if (session === active && video.isConnected) video.load();
    };
    // Starts with sound when the browser allows it; the controls remain otherwise.
    video.play().catch(() => {
      status.textContent = "Press play to watch your Reel with its soundtrack.";
    });
    const guide = (name) => {
      document.getElementById("instructions").textContent =
        ({
          Instagram:
            "Instagram: choose the saved video in Create, then Reel, Story or Post.",
          Facebook: "Facebook: choose the saved video in Create Reel or Story.",
          "WhatsApp Status":
            "WhatsApp: open Updates, Add status, and choose the saved video.",
          "YouTube Shorts":
            "YouTube: tap Create, Upload a video, and choose the saved video.",
        }[name] || "Choose the saved video in your destination app.") +
        " Add a commercial song from the platform’s library if you want one. Confirm your audience before posting.";
    };
    const accepted = () => {
      version.delivered = true;
      if (active.recordedAcceptance) return;
      active.recordedAcceptance = prefs().record({
        type: "accepted",
        style: plan.style.id,
        bed: project.audio.assetId ? undefined : project.audio.bed,
        seconds: total,
        platform: project.platform,
        language: languageHint(),
      });
    };
    panel.addEventListener("vibesync:delivery-accepted", accepted);
    guide(project.platform);
    document.getElementById("downloadMix").onclick = () => {
      accepted();
      status.textContent = "Download started. The file is also ready to share.";
    };
    const share = async (name) => {
      guide(name);
      if (root.deviceDelivery) return panel.shareVideo?.();
      try {
        const data = { files: [output.file] };
        if (!navigator.canShare?.(data) || !navigator.share)
          throw new Error("Unavailable");
        await navigator.share(data);
        accepted();
        status.textContent =
          "Share sheet closed. Check the destination app to confirm posting.";
      } catch (error) {
        status.textContent =
          error.name === "AbortError"
            ? "Sharing cancelled."
            : "File sharing is unavailable here. Use the downloaded video.";
      }
    };
    document.getElementById("shareMix").onclick = () => share(project.platform);
    panel.querySelectorAll("[data-destination]").forEach((button) => {
      button.onclick = () => share(button.dataset.destination);
    });
    if (root.deviceDelivery) {
      const link = document.getElementById("downloadMix");
      link.onclick = null;
      root.deviceDelivery(output.file, panel).catch((error) => {
        status.textContent = error.message;
      });
    }
    document.getElementById("autoCopyCaption").onclick = async () => {
      const field = document.getElementById("autoCaption");
      try {
        await navigator.clipboard.writeText(field.value);
        document.getElementById("autoCopyCaption").textContent = "Copied";
      } catch {
        field.select();
        status.textContent = "Select and copy the caption.";
      }
    };
    document.getElementById("autoCaption").oninput = (event) => {
      active.captionDraft = event.target.value;
      version.saved = false;
      version.captionDirty = true;
    };
    document.getElementById("autoOpenStudio").onclick = () => {
      project.postCaption = document.getElementById("autoCaption").value;
      project.platformSong = active.platformSong;
      openStudio(active.media, project, active.options.customAudio);
    };
    document.getElementById("autoSaveProject").onclick = async (event) => {
      const button = event.currentTarget;
      const saveStatus = document.getElementById("autoSaveStatus");
      button.disabled = true;
      saveStatus.textContent = "Saving locally…";
      const savedCaption = document.getElementById("autoCaption").value;
      const savedAudio = active.options.customAudio;
      try {
        project.postCaption = savedCaption;
        project.platformSong = active.platformSong;
        const savedProject = model.copy(project);
        const image = new Image();
        image.src = output.cover;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = 160;
        canvas.height = Math.round(
          (160 * image.naturalHeight) / image.naturalWidth,
        );
        canvas
          .getContext("2d")
          .drawImage(image, 0, 0, canvas.width, canvas.height);
        await VibeStudio.drafts.save(
          savedProject,
          active.media,
          savedAudio,
          canvas.toDataURL("image/jpeg", 0.65),
        );
        saveStatus.textContent = "Saved in Projects on this device";
        for (const entry of active.versions) {
          if (entry.output.project.id === savedProject.id) entry.saved = false;
        }
        const currentCaption =
          active.versionId === version.id
            ? active.captionDraft
            : version.captionDraft;
        version.saved = (currentCaption ?? captionText) === savedCaption;
        if (version.saved) version.captionDirty = false;
      } catch (error) {
        saveStatus.textContent = `Not saved: ${error.message}`;
      } finally {
        button.disabled = false;
      }
    };
    document.getElementById("autoReset").onclick = () => {
      if (
        root.VibeAuto.hasUnsaved &&
        !confirm(
          "Create another Reel and discard these unsaved versions? Download or save them first to keep a copy.",
        )
      )
        return;
      dispose();
      home();
    };
    const regenerate = (overrides) => {
      if (
        active.versions.length >= 4 ||
        active.versions.reduce(
          (bytes, version) => bytes + version.output.file.size,
          0,
        ) >=
          192 * 1024 * 1024
      ) {
        status.textContent =
          "Version storage is full. Download and remove a version before creating another.";
        return;
      }
      rememberVersion(active);
      VibeStudio.activateAudio();
      const previous = plan.style.id;
      const options = {
        ...active.options,
        ...overrides,
        captionDraft: active.captionDraft,
        platformSong: active.platformSong,
      };
      if (overrides.musicOnly) options.project = output.project;
      if (
        !overrides.musicOnly &&
        (!options.style || options.style !== previous)
      )
        prefs().record({ type: "rejected", style: previous });
      const media = active.media;
      start(media, options, {
        versions: active.versions,
        generation: active.generation + 1,
        returnVersionId: active.versionId,
      });
    };
    active.regenerate = regenerate;
    document.getElementById("autoVersion").onchange = (event) =>
      restoreVersion(active, event.target.value);
    document.getElementById("autoRemoveVersion").onclick = () => {
      if (
        active.versions.length < 2 ||
        !confirm(
          "Remove this version? Download it first if you want to keep a copy.",
        )
      )
        return;
      active.versions = active.versions.filter(
        (version) => version.id !== active.versionId,
      );
      URL.revokeObjectURL(output.url);
      active.urls = active.urls.filter((url) => url !== output.url);
      restoreVersion(active, active.versions.at(-1).id);
    };
    const music = document.getElementById("autoMusic");
    const fileInput = document.getElementById("autoCustomAudio");
    let applyImmediately = false;
    music.onchange = () => {
      if (music.value === "custom") fileInput.click();
    };
    const listen = document.getElementById("autoListen");
    if (!active.options.customAudio)
      listen.dataset.track =
        root.VibeAssets?.[`music/${project.audio.bed}.mp3`] ||
        `music/${project.audio.bed}.mp3`;
    video.onplay = () => {
      listen.pause();
    };
    const bedUrl = (index) =>
      root.VibeAssets?.[`music/${index}.mp3`] || `music/${index}.mp3`;
    app.querySelectorAll("[data-listen]").forEach((button) => {
      button.onclick = async () => {
        const url = bedUrl(button.dataset.listen);
        const video = document.getElementById("autoVideo");
        if (listen.dataset.track === url && !listen.paused) {
          listen.pause();
          return;
        }
        video?.pause();
        listen.dataset.track = url;
        listen.src = url;
        document.getElementById("autoPreviewName").textContent =
          `Preview: ${beds[button.dataset.listen][0]}`;
        try {
          await listen.play();
        } catch (error) {
          status.textContent = `Preview unavailable: ${error.message}`;
        }
      };
    });
    const markPlaying = () => {
      app.querySelectorAll("[data-listen]").forEach((button) => {
        const playing =
          !listen.paused &&
          listen.dataset.track === bedUrl(button.dataset.listen);
        button.innerHTML = icon(playing ? "pause" : "play");
        button.setAttribute("aria-pressed", playing);
      });
      draw();
    };
    listen.onplay = () => {
      video.pause();
      markPlaying();
    };
    listen.onpause = listen.onended = markPlaying;
    app.querySelectorAll("[data-use-bed]").forEach((button) => {
      button.onclick = () =>
        regenerate({
          bed: Number(button.dataset.useBed),
          customAudio: null,
          customAudioId: null,
          style: plan.style.id,
          musicOnly: true,
          silent: false,
        });
    });
    document.getElementById("autoOwnAudio").onclick = () => {
      applyImmediately = true;
      fileInput.click();
    };
    document.getElementById("autoSilent").onclick = () =>
      regenerate({
        silent: true,
        customAudio: null,
        customAudioId: null,
        style: plan.style.id,
        musicOnly: true,
      });
    fileInput.oncancel = () => {
      applyImmediately = false;
      music.value = project.audio.assetId
        ? "custom"
        : String(project.audio.bed);
    };
    fileInput.onchange = () => {
      const file = fileInput.files[0];
      if (!file) {
        applyImmediately = false;
        music.value = project.audio.assetId
          ? "custom"
          : String(project.audio.bed);
        return;
      }
      if (
        file.size > 30000000 ||
        !file.size ||
        !(
          /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(file.name) ||
          file.type.startsWith("audio/")
        )
      ) {
        status.textContent = "Choose a supported audio file up to 30 MB.";
        applyImmediately = false;
        music.value = String(project.audio.bed);
        return;
      }
      if (applyImmediately) {
        regenerate({
          style: plan.style.id,
          bed: null,
          customAudio: file,
          customAudioId: model.id(),
          musicOnly: true,
          silent: false,
        });
        return;
      }
      music.value = "custom";
      active.pendingAudio = file;
      document.getElementById("autoCustomName").textContent =
        `${file.name} · applied on Regenerate`;
    };
    document.getElementById("autoRegenerate").onclick = () => {
      const seconds =
        Number(document.getElementById("autoSeconds").value) || null;
      const custom = music.value === "custom";
      regenerate({
        style: document.getElementById("autoStyle").value || null,
        seconds,
        bed:
          custom || music.value === "silent" || music.value === "auto"
            ? null
            : Number(music.value),
        silent: music.value === "silent",
        customAudio: custom
          ? active.pendingAudio || active.options.customAudio
          : null,
        customAudioId: custom
          ? active.pendingAudio
            ? model.id()
            : active.options.customAudioId
          : null,
      });
    };
    const songResults = document.getElementById("autoSongResults");
    const showSongs = () => {
      const collection = document.getElementById("autoSongCollection").value;
      document.getElementById("autoSongHeading").textContent =
        collection === "All songs"
          ? "Songs for your Reel"
          : `${collection} songs`;
      songResults.innerHTML = suggestions(
        plan.style,
        active.platformSong,
        document.getElementById("autoSongQuery").value,
        collection,
        !!active.expandedSongs,
      );
      const chosen = tracks.find((track) => track.id === active.platformSong);
      document.getElementById("autoSongSelection").textContent = chosen
        ? `Platform selection: ${chosen.title} · ${chosen.artist}. The current file's soundtrack is listed above.`
        : "";
      document.getElementById("autoSongHandoff").innerHTML =
        platformSongActions(active.platformSong);
      songResults.querySelectorAll("[data-song]").forEach((button) => {
        button.onclick = () => {
          active.platformSong = Number(button.dataset.song);
          selectPlatformSong(active.platformSong);
          showSongs();
        };
      });
      const more = document.getElementById("autoShowAllSongs");
      if (more)
        more.onclick = () => {
          active.expandedSongs = true;
          showSongs();
        };
      draw();
    };
    document.getElementById("autoSongCollection").onchange = (event) => {
      active.songCollection = event.target.value;
      active.expandedSongs = false;
      lang = "All languages";
      document.getElementById("autoSongLanguage").value = lang;
      showSongs();
    };
    document.getElementById("autoSongLanguage").onchange = (event) => {
      lang = event.target.value;
      setPreference("language", lang);
      showSongs();
    };
    document.getElementById("autoSongQuery").oninput = showSongs;
    showSongs();
  }

  root.VibeAuto = {
    start,
    dispose,
    suspend,
    pause,
    continue() {
      if (!session?.paused) return this.resume();
      const active = session;
      VibeStudio.activateAudio();
      const options = {
        ...active.options,
        captionDraft: active.captionDraft,
        platformSong: active.platformSong,
      };
      if (active.plan)
        Object.assign(options, {
          project: active.plan.project,
          style: active.plan.style.id,
          bed: active.plan.project.audio.bed,
        });
      return start(active.media, options, {
        versions: active.versions,
        generation: active.generation,
        returnVersionId: active.returnVersionId,
      });
    },
    selectSong(id) {
      if (session && tracks.some((track) => track.id === id))
        session.platformSong = id;
    },
    preparePlatformSong(id) {
      if (!session?.output || !tracks.some((track) => track.id === id))
        return false;
      session.platformSong = id;
      const active = session;
      this.resume();
      if (!active.output.project.audio.silent)
        active.regenerate({
          silent: true,
          customAudio: null,
          customAudioId: null,
          bed: null,
          style: active.plan.style.id,
          musicOnly: true,
        });
      return true;
    },
    useLicensedSong(id) {
      if (!session?.output || !tracks.some((track) => track.id === id))
        return false;
      session.platformSong = id;
      this.resume();
      document.getElementById("autoOwnAudio").click();
      return true;
    },
    resume(versionId) {
      if (!session) return false;
      if (
        versionId &&
        !session.versions.some((version) => version.id === versionId)
      )
        return false;
      if (!session.output && session.versions.length) {
        restoreVersion(
          session,
          session.returnVersionId || session.versions.at(-1).id,
        );
        return true;
      }
      if (!session.output) return false;
      suspend();
      if (
        versionId &&
        session.versions.some((version) => version.id === versionId) &&
        versionId !== session.versionId
      ) {
        restoreVersion(session, versionId);
        return true;
      }
      result(session);
      return true;
    },
    describe: directorMedia,
    setRights(value) {
      rightsConfirmed = !!value;
    },
    get rights() {
      return rightsConfirmed;
    },
    get hasUnsaved() {
      if (!session) return false;
      return session.versions.some(
        (version) =>
          (!version.delivered && !version.saved) || version.captionDirty,
      );
    },
    get session() {
      return session
        ? {
            plan: session.plan,
            variants: session.variants,
            output: session.output,
            options: session.options,
            summary: session.summary,
            platformSong: session.platformSong,
            processing: session.processing,
            paused: !!session.paused,
            versionId: session.versionId,
            versions: session.versions.map((version) => ({
              id: version.id,
              style: version.plan.style.id,
              bed: version.output.project.audio.bed,
              bytes: version.output.file.size,
            })),
          }
        : null;
    },
    preferences: prefs,
    sampleFrames,
    sampleMotion,
    measureAudio,
    chooseSegment,
    normalize,
  };
})(globalThis);
