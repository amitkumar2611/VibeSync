// Autonomous creation pipeline: Upload → Analyze → Understand → Select music →
// Enhance → Edit → Synchronize → Generate → Validate → Ready to share.
(function (root) {
  "use strict";

  const model = root.VibeReel;
  const director = root.VibeDirector;
  const stages = [
    ["understand", "Understanding your moments"],
    ["music", "Finding the perfect soundtrack"],
    ["enhance", "Enhancing your visuals"],
    ["create", "Creating your Reel"],
    ["check", "Final quality check"],
  ];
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

  function dispose() {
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
    for (const url of old.urls) URL.revokeObjectURL(url);
  }
  function suspend() {
    document
      .querySelectorAll("#autoVideo, #autoListen, #listen")
      .forEach((element) => element.pause());
  }

  const reducedMotion = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches;

  function directorMedia(media) {
    return media.map((item) => ({
      id: item.id,
      name: item.name,
      video: item.video,
      duration: item.video ? item.el.duration : undefined,
      scene: item.scene,
      mood: item.mood,
      autoMood: item.autoMood,
      pace: item.pace,
      tone: item.tone,
      metrics: item.metrics,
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

  function createMeter(renderer) {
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
      document.getElementById("autoMonitor")?.checked !== false;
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
    let context;
    try {
      context = new (root.AudioContext || root.webkitAudioContext)();
      const buffer = await context.decodeAudioData(await file.arrayBuffer());
      let peak = 0,
        sum = 0,
        count = 0;
      for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        const data = buffer.getChannelData(channel);
        for (let index = 0; index < data.length; index += 8) {
          const value = Math.abs(data[index]);
          if (value > peak) peak = value;
          sum += value * value;
          count++;
        }
      }
      return { peak: round(peak), rms: round(Math.sqrt(sum / (count || 1))) };
    } catch {
      return null;
    } finally {
      if (context && context.state !== "closed")
        context.close().catch(() => {});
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
      <section class="auto-stage card"><div class="auto-canvas-wrap"><canvas id="autoCanvas" aria-label="Reel being created"></canvas></div>
      <div class="auto-progress"><h2>VibeSync Creative Engine</h2><ul id="autoStages" aria-live="polite">${stages.map(([id, label]) => `<li data-stage="${id}"><span class="auto-dot"></span><span>${label}</span><small></small></li>`).join("")}</ul>
      <div id="autoRights" class="auto-rights" hidden><label><input id="autoRightsCheck" type="checkbox"> I have permission to edit and share these ${media.length} file${media.length === 1 ? "" : "s"} and the selected music.</label><button class="primary" id="autoRightsContinue">Continue</button></div>
      <progress id="autoProgress" max="100" value="0" aria-label="Creation progress" hidden></progress><small id="autoNote" role="status"></small><label class="auto-monitor"><input id="autoMonitor" type="checkbox" checked> Play the soundtrack out loud while the Reel renders</label><button class="soft" id="autoCancel">Cancel</button></div></section></div>`;
  }

  function setStage(id, state, detail = "") {
    const row = document.querySelector(`#autoStages [data-stage="${id}"]`);
    if (!row) return;
    row.dataset.state = state;
    row.querySelector("small").textContent = detail;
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
    const button = document.getElementById("autoRightsContinue");
    button.disabled = true;
    check.onchange = () => {
      button.disabled = !check.checked;
    };
    return new Promise((resolve) => {
      active.confirmation = (confirmed) => {
        active.confirmation = null;
        panel.hidden = true;
        resolve(confirmed);
      };
      button.onclick = () => {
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
    setStage(
      "enhance",
      "done",
      `${project.clips.length} clips prepared · ${project.clips.filter((clip) => clip.kind === "video").length} video segment${project.clips.filter((clip) => clip.kind === "video").length === 1 ? "" : "s"} selected · ${project.framing === "contain" ? "whole frame retained" : "fill-frame crop"}`,
    );
    renderer.resize(project);
    await renderer.render(project, Math.min(0.5, model.duration(project) / 2));
    setStage("create", "active");
    if (!(await confirmRights(active)) || token !== active.token)
      throw new Error("Creation cancelled.");
    await renderer.prepare(project);
    if (token !== active.token) throw new Error("Creation cancelled.");
    if (!root.MediaRecorder || !renderer.canvas.captureStream)
      throw new Error("Video export is unavailable in this browser.");
    renderer.resize(project, true);
    await renderer.render(project, model.duration(project) * 0.4);
    const cover = renderer.canvas.toDataURL("image/jpeg", 0.85);
    renderer.resize(project);
    document.getElementById("autoProgress").hidden = false;
    const meter = createMeter(renderer);
    const exporting = renderer.export(project, "auto");
    meter.start();
    let result,
      measured = null;
    try {
      result = await exporting;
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
    const [frames, decoded] = await Promise.all([
      picture ? sampleFrames(url, project) : null,
      measured ? null : measureAudio(result.file),
    ]);
    const audio = measured || decoded;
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
      hasPicture: picture,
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
      ["clipping", "frames"].includes(id),
    );
    if (
      !review.passed &&
      attempt === 0 &&
      correctable.length === review.failed.length
    ) {
      note(`Correcting ${correctable.join(" and ")} and rendering again…`);
      setStage("check", "active", "Automatic correction in progress");
      const corrected = model.copy(plan.project);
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
      segment,
      attempts: attempt + 1,
    };
  }

  function openStudio(media, project, customAudio) {
    dispose();
    current = media[0];
    edit(project, customAudio);
    if (modal.open)
      modal.addEventListener("close", () => home(), { once: true });
  }

  async function start(media, options = {}) {
    dispose();
    if (!media?.length) throw new Error("Choose photos or videos first.");
    nav(0);
    const app = document.getElementById("app");
    app.innerHTML = stageView(media);
    draw();
    const active = {
      token: 0,
      media,
      urls: [],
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
        framing: options.framing === "cover" ? "cover" : "contain",
      },
      captionDraft: options.captionDraft,
      platformSong: tracks.some((track) => track.id === options.platformSong)
        ? options.platformSong
        : null,
      renderer: null,
      processing: true,
    };
    session = active;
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
      dispose();
      home();
    };
    try {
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
      };
      const variants = director.variants(analysed, planOptions);
      let plan = variants[0];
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
        if (bar) bar.value = Math.min(100, (time / total) * 100);
        if (active.renderer.recording)
          note(
            `Rendering ${Math.round((time / total) * 100)}% · ${Math.max(0, total - time).toFixed(0)}s remaining · keep this tab visible`,
          );
      };
      const output = await produce(active, plan);
      if (session !== active) return;
      active.output = output;
      if (active.options.seconds)
        active.options.seconds = model.duration(output.project);
      note("");
      prefs().record({
        type: "created",
        style: plan.style.id,
        platform: output.project.platform,
      });
      result(active);
    } catch (error) {
      if (session !== active) return;
      note("");
      const failed = document.querySelector(
        '#autoStages [data-state="active"]',
      );
      if (failed) failed.dataset.state = "failed";
      app
        .querySelector(".auto-progress")
        .insertAdjacentHTML(
          "beforeend",
          `<p class="auto-error">${escape(error.message)}</p><div class="row"><button class="primary" id="autoRetry">Try again</button><button class="soft" id="autoStudio">Open the studio instead</button></div>`,
        );
      document.getElementById("autoRetry").onclick = () =>
        start(media, active.options);
      document.getElementById("autoStudio").onclick = () => {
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
      <div class="row"><button type="button" id="autoOwnAudio" class="soft">${icon("upload")} Use my own audio file</button><button type="button" id="autoSilent" class="soft" ${silent ? "disabled" : ""}>${icon("volume-x")} Silent version</button></div>
      <h3 id="autoSongHeading">Indian & Bollywood songs</h3><div class="paired-fields"><label>Song collection<select id="autoSongCollection">${songCollections.map((collection) => `<option ${collection === (active.songCollection || "Indian") ? "selected" : ""}>${collection}</option>`).join("")}</select></label><label>Song language<select id="autoSongLanguage">${languages.map((name) => `<option ${name === lang ? "selected" : ""}>${escape(name)}</option>`).join("")}</select></label></div><label>Search songs<input id="autoSongQuery" type="search" autocomplete="off" placeholder="Bollywood, title or artist…"></label><p id="autoSongSelection" class="auto-fine" role="status"></p><div id="autoSongResults"></div><button class="soft" type="button" onclick="browseMusic({collection:'Bollywood'})">Browse Bollywood catalog</button>
      <small class="auto-fine">Platform-only songs; not embedded in this file. Availability and permitted uses depend on the destination account and region.</small>
    </section>`;
  }

  async function covers(active) {
    const renderer = active.renderer;
    const output = {};
    for (const variant of active.variants) {
      if (session !== active) return output;
      if (variant.style.id === active.plan.style.id) continue;
      try {
        renderer.resize(variant.project);
        await renderer.render(
          variant.project,
          model.duration(variant.project) * 0.4,
        );
        output[variant.style.id] = renderer.canvas.toDataURL("image/jpeg", 0.7);
      } catch {}
    }
    renderer.resize(active.output.project);
    await renderer.render(active.output.project, 0).catch(() => {});
    return output;
  }

  function result(active) {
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
    app.innerHTML = `<div class="wrap wide auto-view"><h1 class="auto-heading">Your Reel</h1><ol class="auto-steps"><li class="done">${icon("check")} Upload</li><li class="done">${icon("check")} Create automatically</li><li class="active">${icon("share-2")} Download or share</li></ol>
    <div class="auto-result">
      <section id="autoDelivery" class="auto-player"><span class="auto-pick">${icon(plan.pick && active.options.bed === null && !active.options.customAudio ? "award" : "sliders-horizontal")} ${plan.pick && active.options.bed === null && !active.options.customAudio ? "VibeSync Pick" : "Your version"} · ${escape(plan.style.label)}</span>
        <div class="row auto-shortcuts"><button type="button" id="autoPlay" class="soft" aria-label="Play reel with sound" title="Play reel with sound">${icon("play")} Play</button><a class="soft" href="#soundtrackOptions">${icon("music-2")} Soundtrack</a><a class="soft" href="#autoAdjust">${icon("sliders-horizontal")} Style</a></div>
        <video id="autoVideo" controls playsinline preload="metadata" src="${output.url}" poster="${output.cover}" aria-label="Your finished reel"></video>
        <p class="auto-meta">${escape(spec.name)} · ${escape(project.ratio)} · ${output.metadata.width} × ${output.metadata.height} · ${output.metadata.duration.toFixed(1)}s · ${(output.file.size / 1000000).toFixed(1)} MB · ${escape(output.file.type === "video/mp4" ? "MP4 H.264/AAC" : "WebM")}</p>
        <p class="auto-quality ${output.review.passed ? "pass" : "fail"}">${icon(output.review.passed ? "shield-check" : "shield-alert")} ${output.review.passed ? `${output.review.checks.filter((check) => check.status === "pass").length} checks passed${output.review.warnings.length ? ` · ${output.review.warnings.length} need review` : ""}` : "Quality check found problems"}${output.attempts > 1 ? " · corrected automatically once" : ""}</p>
        <div class="row auto-actions"><a id="downloadMix" class="primary" href="${output.url}" download="${escape(output.file.name)}">${icon("download")} Download</a><button id="shareMix" class="soft">${icon("share-2")} Share</button><a id="autoCoverLink" class="soft" href="${output.cover}" download="VibeSync-cover.jpg">${icon("image-down")} Cover</a><button id="autoOpenStudio" class="soft">${icon("sliders-horizontal")} Fine-tune in studio</button><button id="autoReset" class="soft">${icon("rotate-ccw")} Start over</button></div>
        <div class="row"><button type="button" id="autoSaveProject" class="soft">${icon("save")} Save project</button><span id="autoSaveStatus" role="status" class="auto-fine"></span></div><p id="shareStatus" role="status"></p><small id="instructions"></small>
        <div class="row">${["Instagram", "Facebook", "WhatsApp Status", "YouTube Shorts"].map((name) => `<button class="soft" data-destination="${name}">${name}</button>`).join("")}</div>
        <details class="auto-details"><summary>Why this edit</summary><ul>${plan.decisions.map((line) => `<li>${escape(line)}</li>`).join("")}<li>Soundtrack: ${escape(output.segment)}${output.level ? `, level set to ${Math.round(output.level.volume * 100)}%` : ""}</li></ul><small>Ranked styles: ${plan.ranked.map((row) => `${escape(row.label)} ${row.score.toFixed(1)}`).join(" · ")}</small></details>
        <details class="auto-details"><summary>Quality report</summary><ul class="auto-checks">${output.review.checks.map((check) => `<li data-status="${check.status}"><b>${escape(checkNames[check.id] || check.id)}</b><span>${escape(check.detail)}</span></li>`).join("")}</ul><small>${escape(spec.verification)}${spec.source ? ` · <a href="${spec.source}" target="_blank" rel="noreferrer">Official specifications</a>` : ""}. Camera metadata is not copied into the export.</small></details>
      </section>
      ${soundtrackCard(active)}
      <section class="auto-caption"><h2>Caption and hashtags</h2><textarea id="autoCaption" rows="4" maxlength="2200" aria-label="Post caption">${escape(captionText)}</textarea>
        <div class="row"><button id="autoCopyCaption" class="soft">${icon("copy")} Copy caption</button><select id="autoCaptionStyle" aria-label="Caption alternatives"><option value="">Alternatives…</option><option value="${escape(captions.quote)}">Short quote</option><option value="${escape(captions.title)}">Reel title</option><option value="${escape(captions.description)}">Description</option><option value="${escape(captions.story)}">Story text</option>${captions.alternatives.map((entry) => `<option value="${escape(entry.text)}">${escape(entry.language)} · ${escape(entry.text)}</option>`).join("")}</select></div>
        <small class="auto-fine">Captions describe the detected scene and chosen style. No text or watermark is burned into the video.</small>
      </section>
    </div>
    <section class="auto-variants"><h2>Other versions</h2><p>Each version uses different pacing, transitions, colour and music. Creating one renders a new video.</p><div id="autoVariantList" class="auto-variant-list">${active.variants
      .filter((variant) => variant.style.id !== plan.style.id)
      .map(
        (variant) =>
          `<article class="auto-variant" data-style="${variant.style.id}"><div class="auto-cover" data-cover="${variant.style.id}"></div><strong>${escape(variant.label)}</strong><small>${escape(variant.style.label)} · ${model.duration(variant.project).toFixed(0)}s · ${escape(beds[variant.project.audio.bed][0])} · ${escape(variant.style.transition === "cut" ? "hard cuts" : variant.style.transition)}</small><p>${escape(variant.style.summary)}</p><button class="soft" data-create="${variant.style.id}">${icon("wand-sparkles")} Create this version</button></article>`,
      )
      .join("")}</div></section>
    <section id="autoAdjust" class="auto-adjust"><h2>Adjust and regenerate</h2><div class="auto-adjust-grid">
      <label>Style<select id="autoStyle">${director.styles.map((style) => `<option value="${style.id}" ${style.id === plan.style.id ? "selected" : ""}>${escape(style.label)}</option>`).join("")}</select></label>
      <label>Music<select id="autoMusic">${beds.map((bed, index) => `<option value="${index}" ${!project.audio.silent && !project.audio.assetId && index === project.audio.bed ? "selected" : ""}>${escape(bed[0])} · ${escape(bed[1])}</option>`).join("")}<option value="custom" ${!project.audio.silent && project.audio.assetId ? "selected" : ""}>Your own audio file…</option><option value="silent" ${project.audio.silent ? "selected" : ""}>No soundtrack</option></select></label>
      <label>Length<select id="autoSeconds">${durationChoices.map((value) => `<option value="${value}" ${value === (active.options.seconds || 0) ? "selected" : ""}>${value ? `${value} seconds` : `Automatic (${total.toFixed(1)}s)`}</option>`).join("")}</select></label>
      <label>Destination<select id="autoPlatform">${director.platforms.map((name) => `<option ${name === project.platform ? "selected" : ""}>${escape(name)}</option>`).join("")}</select></label>
      <label>Aspect ratio<select id="autoRatio"><option value="">Destination default</option>${["9:16", "16:9", "1:1", "4:5"].map((ratio) => `<option ${active.options.ratio === ratio ? "selected" : ""}>${ratio}</option>`).join("")}</select></label>
      <label>Framing<select id="autoFraming"><option value="contain" ${project.framing === "contain" ? "selected" : ""}>Keep whole frame</option><option value="cover" ${project.framing === "cover" ? "selected" : ""}>Fill frame</option></select></label>
      <label>Occasion<select id="autoOccasion">${["Not specified", "Family gathering", "Friends", "Romantic", "Wedding", "Birthday", "Festival", "Fitness", "Food", "Pets"].map((name) => `<option ${name === active.options.occasion ? "selected" : ""}>${escape(name)}</option>`).join("")}</select></label>
      <input id="autoCustomAudio" type="file" accept="audio/*,.mp3,.wav,.aac,.m4a" hidden></div>
      <small id="autoCustomName">${active.options.customAudio ? escape(active.options.customAudio.name) : ""}</small>
      <div class="row"><button id="autoRegenerate" class="primary">${icon("refresh-cw")} Regenerate</button></div>
      <label class="auto-learn"><input id="autoLearn" type="checkbox" ${prefs().consent ? "checked" : ""}> Remember my style, music, length and destination choices on this device (no photos or videos are stored)</label><button id="autoForget" class="soft" ${prefs().consent ? "" : "hidden"}>Forget my preferences</button>
    </section></div>`;
    draw();
    const panel = document.getElementById("autoDelivery");
    const status = document.getElementById("shareStatus");
    const video = document.getElementById("autoVideo");
    video.volume = 1;
    video.muted = false;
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
      if (active.recordedAcceptance) return;
      active.recordedAcceptance = prefs().record({
        type: "accepted",
        style: plan.style.id,
        bed: project.audio.assetId ? undefined : project.audio.bed,
        seconds: total,
        platform: project.platform,
        language: lang,
      });
    };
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
    };
    document.getElementById("autoCaptionStyle").onchange = (event) => {
      const value = event.target.value;
      if (!value) return;
      const field = document.getElementById("autoCaption");
      field.value = `${value}\n\n${captions.hashtags.join(" ")}`;
      active.captionDraft = field.value;
      event.target.value = "";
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
      try {
        project.postCaption = document.getElementById("autoCaption").value;
        project.platformSong = active.platformSong;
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
          project,
          active.media,
          active.options.customAudio,
          canvas.toDataURL("image/jpeg", 0.65),
        );
        saveStatus.textContent = "Saved in Projects on this device";
      } catch (error) {
        saveStatus.textContent = `Not saved: ${error.message}`;
      } finally {
        button.disabled = false;
      }
    };
    document.getElementById("autoReset").onclick = () => {
      dispose();
      home();
    };
    const regenerate = (overrides) => {
      const previous = plan.style.id;
      const options = {
        ...active.options,
        ...overrides,
        captionDraft: active.captionDraft,
        platformSong: active.platformSong,
      };
      if (overrides.musicOnly) options.project = output.project;
      if (options.style && options.style !== previous)
        prefs().record({ type: "rejected", style: previous });
      const media = active.media;
      dispose();
      start(media, options);
    };
    app.querySelectorAll("[data-create]").forEach((button) => {
      button.onclick = () =>
        regenerate({
          style: button.dataset.create,
          bed: null,
          customAudio: null,
          customAudioId: null,
          silent: false,
        });
    });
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
    const playbackState = () => {
      const button = document.getElementById("autoPlay");
      if (!button || session !== active) return;
      button.innerHTML =
        icon(video.paused ? "play" : "pause") +
        (video.paused ? " Play" : " Pause");
      button.setAttribute(
        "aria-label",
        video.paused ? "Play reel with sound" : "Pause reel",
      );
      draw();
    };
    video.onplay = () => {
      listen.pause();
      playbackState();
    };
    video.onpause = video.onended = playbackState;
    document.getElementById("autoPlay").onclick = () => {
      if (!video.paused) video.pause();
      else {
        video.muted = false;
        video.play().catch(() => {
          status.textContent =
            "Playback unavailable. Try downloading the video.";
        });
      }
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
        style: document.getElementById("autoStyle").value,
        seconds,
        platform: document.getElementById("autoPlatform").value,
        occasion: document.getElementById("autoOccasion").value,
        ratio: document.getElementById("autoRatio").value || null,
        framing: document.getElementById("autoFraming").value,
        bed: custom || music.value === "silent" ? null : Number(music.value),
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
    const learn = document.getElementById("autoLearn");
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
        ? `For ${project.platform}: ${chosen.title} · ${chosen.artist}. Not embedded in this video.`
        : "";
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
    learn.onchange = () => {
      prefs().setConsent(learn.checked);
      document.getElementById("autoForget").hidden = !learn.checked;
    };
    document.getElementById("autoForget").onclick = () => {
      prefs().forget();
      learn.checked = false;
      document.getElementById("autoForget").hidden = true;
      status.textContent = "Saved preferences removed from this device.";
    };
    covers(active).then((images) => {
      if (session !== active) return;
      for (const [id, image] of Object.entries(images)) {
        const slot = document.querySelector(`[data-cover="${id}"]`);
        if (slot) slot.innerHTML = `<img src="${image}" alt="">`;
      }
    });
  }

  root.VibeAuto = {
    start,
    dispose,
    suspend,
    selectSong(id) {
      if (session && tracks.some((track) => track.id === id))
        session.platformSong = id;
    },
    resume() {
      if (!session?.output) return false;
      suspend();
      nav(0);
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
    get session() {
      return session
        ? {
            plan: session.plan,
            variants: session.variants,
            output: session.output,
            options: session.options,
            summary: session.summary,
          }
        : null;
    },
    preferences: prefs,
    sampleFrames,
    measureAudio,
    chooseSegment,
    normalize,
  };
})(globalThis);
