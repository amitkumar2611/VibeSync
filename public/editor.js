// A recorder may report a nonempty file even if the canvas encoder never started.
async function hasPicture(url) {
  const probe = document.createElement("video");
  probe.muted = true;
  probe.playsInline = true;
  probe.preload = "auto";
  try {
    return await new Promise((resolve) => {
      const timeout = setTimeout(() => resolve(false), 8000);
      const done = (ok) => {
        clearTimeout(timeout);
        resolve(ok);
      };
      probe.onloadeddata = () =>
        done(probe.videoWidth > 0 && probe.videoHeight > 0);
      probe.onerror = () => done(false);
      probe.src = url;
    });
  } finally {
    probe.removeAttribute("src");
    probe.load();
  }
}

const reelEscape = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ],
  );
const reelClock = (seconds) =>
  `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, "0")}`;

function createReel() {
  if (batch.length && current) return edit();
  pendingReel = true;
  files.click();
}

async function renderProjects(container, compact = false) {
  try {
    await VibeStudio.drafts.expire(
      Number(getPreference("draftRetention") || 0),
    );
    const projects = await VibeStudio.drafts.list();
    if (!container.isConnected) return;
    container.innerHTML = projects.length
      ? projects
          .slice(0, compact ? 3 : 100)
          .map(
            (project) =>
              `<article class="draft-card"><button class="draft-open" data-project="${reelEscape(project.id)}">${project.thumbnail ? `<img src="${reelEscape(project.thumbnail)}" alt="">` : ""}<span><strong>${reelEscape(project.name)}</strong><small>${project.clips.length} clips · ${VibeReel.duration(project).toFixed(1)}s</small></span></button><button class="icon-button" data-delete="${reelEscape(project.id)}" title="Delete project permanently" aria-label="Delete ${reelEscape(project.name)}">${icon("trash-2")}</button></article>`,
          )
          .join("")
      : '<p class="empty-projects">No local drafts yet.</p>';
    container.querySelectorAll("[data-project]").forEach((button) => {
      button.onclick = () => openProject(button.dataset.project);
    });
    container.querySelectorAll("[data-delete]").forEach((button) => {
      button.onclick = async () => {
        if (
          !confirm(
            "Permanently delete this draft and its stored media from this browser?",
          )
        )
          return;
        try {
          await VibeStudio.drafts.remove(button.dataset.delete);
          await renderProjects(container, compact);
        } catch (error) {
          container.textContent = `Could not delete the draft: ${error.message}`;
        }
      };
    });
    draw();
  } catch {
    if (container.isConnected)
      container.textContent =
        "Local draft storage is unavailable in this browser.";
  }
}

function showProjects() {
  nav(2);
  app.innerHTML =
    '<div class="wrap wide projects-view"><div class="project-heading"><h1>Projects</h1><button class="primary" onclick="createReel()">' +
    icon("plus") +
    ' Create Reel</button></div><label class="retention-control">Retain local drafts<select id="draftRetention"><option value="30">30 days</option><option value="90">90 days</option><option value="365">1 year</option><option value="0">Until deleted</option></select></label><div id="projectList" class="project-list" aria-live="polite">Loading local drafts…</div></div>';
  const retention = document.getElementById("draftRetention");
  retention.value = getPreference("draftRetention") || "0";
  retention.onchange = async () => {
    const previous = getPreference("draftRetention") || "0";
    if (retention.value === "0") {
      setPreference("draftRetention", retention.value);
      return;
    }
    if (
      !confirm(
        "Delete local drafts older than the selected retention period? Their media and thumbnails will be removed permanently.",
      )
    ) {
      retention.value = previous;
      return;
    }
    try {
      const cutoff = Date.now() - Number(retention.value) * 86400000;
      const projects = await VibeStudio.drafts.list();
      for (const project of projects)
        if (project.updated < cutoff)
          await VibeStudio.drafts.remove(project.id);
      setPreference("draftRetention", retention.value);
      const container = document.getElementById("projectList");
      if (container) await renderProjects(container);
    } catch (error) {
      retention.value = previous;
      const container = document.getElementById("projectList");
      if (container)
        container.textContent = `Could not update retention: ${error.message}`;
    }
  };
  renderProjects(document.getElementById("projectList"));
}

let openingProject = 0;
async function openProject(projectId) {
  const request = ++openingProject;
  const revision = VibeNavigation.revision;
  try {
    const draft = await VibeStudio.drafts.load(projectId);
    if (request !== openingProject || revision !== VibeNavigation.revision)
      return;
    await loadMedia(
      draft.media.map((item) => item.file),
      draft,
    );
  } catch (error) {
    if (request === openingProject && revision === VibeNavigation.revision)
      home(`Could not open this draft: ${error.message}`, true);
  }
}

const studioViews = new Map();
window.VibeEditor = {
  resume(projectId) {
    const state = studioViews.get(projectId);
    if (
      !state ||
      !state.project.clips.every((clip) =>
        batch.some((item) => item.id === clip.mediaId),
      )
    )
      return false;
    edit(state.project, state.audio, state);
    return true;
  },
  clear() {
    studioViews.clear();
  },
};

async function edit(restored, restoredAudio, retained = null) {
  if (!batch.length || !current) return createReel();
  current.el.pause?.();
  document.getElementById("listen")?.pause();
  const model = VibeReel;
  const media = [...batch];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const defaultLength = media.every((item) => item.video)
    ? Math.min(
        30,
        media.reduce((total, item) => total + item.el.duration, 0),
      )
    : 30;
  let project;
  try {
    project = restored
      ? model.copy(restored)
      : model.create(
          media.map((item) => ({
            id: item.id,
            name: item.name,
            video: item.video,
            duration: item.el.duration,
          })),
          defaultLength,
        );
    if (!restored) {
      project.audio.bed = background(current);
      project.audio.loop = true;
      project.platform = platform;
      project.ratio = platform.endsWith("Post") ? "4:5" : "9:16";
      project.name = `${current.mood} reel`;
      if (reducedMotion)
        project.clips.forEach((clip) => {
          clip.animation = "none";
          clip.transition = "cut";
        });
    }
  } catch (error) {
    alert(error.message);
    return;
  }
  const history = retained?.history || new model.History(project);
  nav(0, "studio", { project: project.id });
  let selectedId = retained?.selectedId || project.clips[0].id;
  let exported,
    exportURL,
    saveTimer,
    saveQueue = Promise.resolve(),
    closed = false,
    closing = false,
    closeRequest = null,
    busy = false,
    nativePreparing = false,
    exportToken = 0,
    sorting,
    lastSaved = "",
    musicToken = 0;
  const audioFiles = new Map(retained?.audioFiles || []);
  if (restoredAudio && project.audio.assetId)
    audioFiles.set(project.audio.assetId, restoredAudio);
  const optionList = (entries, selected) =>
    entries
      .map(
        ([value, label]) =>
          `<option value="${reelEscape(value)}" ${String(value) === String(selected) ? "selected" : ""}>${reelEscape(label)}</option>`,
      )
      .join("");
  const tool = (id, name, label) =>
    `<button type="button" id="${id}" class="icon-button" title="${label}" aria-label="${label}">${icon(name)}</button>`;
  modal.classList.add("reel-studio");
  modal.setAttribute("aria-label", "VibeSync Reel Studio");
  modal.innerHTML = `<div class="studio-shell" data-panel="project">
    <div class="studio-topbar"><button type="button" id="closeStudio" class="header-back" aria-label="Back" title="Back">${icon("arrow-left")} Back</button><a class="studio-brand" href="#view=home" onclick="goHome(); return false" aria-label="VibeSync home">${icon("clapperboard")} <b>VibeSync</b></a><input id="projectName" aria-label="Project name" maxlength="80" value="${reelEscape(project.name)}"><span id="draftStatus" role="status">Local draft</span>${tool("undoEdit", "undo-2", "Undo")}${tool("redoEdit", "redo-2", "Redo")}${tool("saveProject", "save", "Save draft")}<button id="renderMix" class="primary" disabled>${icon("download")} Export</button></div>
    <div class="studio-workspace">
      <aside class="studio-project studio-panel"><h2>Reel</h2><label>Creative mode<select id="creationMode">${optionList(
        [
          ["director", "VibeSync Director (automatic)"],
          ["auto", "AI Auto Create"],
          ["custom", "Custom Editor"],
          ["cinematic", "Cinematic"],
          ["photo", "Photo to Video"],
          ["memories", "Memories"],
          ["template", "Template Studio"],
          ["beat", "Beat Sync"],
        ],
        project.mode,
      )}</select></label>
      <label id="templatePresetLabel">Template<select id="templatePreset">
        ${optionList(
          [
            ["Mountain Escape", "Travel · Mountain Escape"],
            ["Road Trip", "Travel · Road Trip"],
            ["Beach Diaries", "Travel · Beach Diaries"],
            ["Love Story", "Romantic · Love Story"],
            ["Wedding Highlights", "Wedding · Highlights"],
            ["Birthday Countdown", "Birthday · Countdown"],
            ["Family Moments", "Family · Beautiful Memories"],
            ["Festival Lights", "Festival · Celebration"],
          ],
          project.template || "Mountain Escape",
        )}
      </select></label>
      <button id="autoCreate" class="soft full">${icon("wand-sparkles")} Auto create</button>
        <div class="duration-presets">${[5, 10, 15, 30, 60, 90].map((duration) => `<button data-duration="${duration}">${duration}s</button>`).join("")}</div><label>Length (seconds)<input id="seconds" type="number" min="0.25" max="180" step="0.01" value="${model.duration(project)}"></label>
        <label>Destination<select id="outputPlatform">${optionList(
          [
            "Instagram Reel",
            "Instagram Story",
            "Instagram Post",
            "Facebook Reel",
            "Facebook Story",
            "WhatsApp Status",
            "YouTube Shorts",
            "Snapchat",
            "TikTok",
            "LinkedIn",
          ].map((name) => [name, name]),
          project.platform,
        )}</select></label>
        <label>Aspect ratio<select id="reelRatio">${optionList(
          [
            ["9:16", "9:16 Portrait"],
            ["1:1", "1:1 Square"],
            ["4:5", "4:5 Post"],
            ["16:9", "16:9 Landscape"],
            ["custom", "Custom"],
          ],
          ["9:16", "1:1", "4:5", "16:9"].includes(project.ratio)
            ? project.ratio
            : "custom",
        )}</select></label><div id="customRatio" class="paired-fields" hidden><label>Width<input id="ratioWidth" type="number" min="1" max="32" value="${Number(project.ratio.split(":")[0])}"></label><label>Height<input id="ratioHeight" type="number" min="1" max="32" value="${Number(project.ratio.split(":")[1])}"></label></div>
        <h2>Soundtrack</h2><label>Original instrumentals<select id="reelBed">${optionList(
          [
            ...beds.map((bed, index) => [index, `${bed[0]} · ${bed[1]}`]),
            ["silent", "No soundtrack"],
          ],
          project.audio.silent ? "silent" : project.audio.bed,
        )}</select></label><label class="file-choice">${icon("upload")} Custom audio<input id="sound" type="file" accept="audio/*,.mp3,.wav,.aac,.m4a" disabled></label><small id="soundName"></small><div class="paired-fields"><label>Audio start<input id="offset" type="number" min="0" step="0.1" value="0"></label><label>Audio end<input id="musicEnd" type="number" min="0.1" step="0.1" value="1"></label></div>
        <label>Music volume<input id="gainMix" type="range" min="0" max="100" value="75"></label><label>Original video audio<input id="originalVolume" type="range" min="0" max="100" value="0"></label><div class="check-row"><label><input id="fade" type="checkbox" checked> Fade audio</label><label><input id="loopSound" type="checkbox" checked> Loop music</label></div><div class="beat-row"><small id="beatStatus">Estimating beats…</small><button id="beatAlign" class="soft" disabled>${icon("audio-lines")} Align</button></div>
        <div class="advanced-fields"><h2>Finishing</h2><div class="paired-fields"><label>Opening<select id="introAnimation">${optionList(
          [
            ["none", "None"],
            ["fade", "Fade in"],
          ],
          project.intro,
        )}</select></label><label>Closing<select id="outroAnimation">${optionList(
          [
            ["none", "None"],
            ["fade", "Fade out"],
          ],
          project.outro,
        )}</select></label></div><div class="paired-fields"><label>Resolution<select id="resolution">${optionList(
          [
            [720, "720p HD"],
            [1080, "1080p Full HD"],
            [2160, "4K UHD"],
          ],
          project.resolution,
        )}</select></label><label>Frame rate<select id="frameRate">${optionList(
          [
            [24, "24 FPS"],
            [30, "30 FPS"],
            [60, "60 FPS"],
          ],
          project.fps,
        )}</select></label></div><label>Format<select id="exportFormat">${optionList(
          [
            ["auto", "Automatic (MP4 preferred)"],
            ["mp4", "MP4 H.264 / AAC"],
            ["webm", "WebM"],
          ],
          project.format || "auto",
        )}</select></label><label>Quality<select id="exportQuality">${optionList(
          [
            ["compact", "Compact"],
            ["standard", "Standard"],
            ["high", "High"],
          ],
          project.quality || "standard",
        )}</select></label><small id="exportEstimate"></small></div>
      </aside>
      <section class="studio-player"><div class="preview-toolbar"><div class="segmented"><button id="editedView" aria-pressed="true">Edited</button><button id="originalView" aria-pressed="false">Original</button></div><label><input id="safeAreas" type="checkbox"> Safe areas</label>${tool("fullscreenPreview", "maximize", "Full screen")}</div><div id="previewStage" class="preview-stage"><div id="previewFrame"><canvas id="screenMix" aria-label="Reel preview"></canvas><div id="safeOverlay" hidden></div></div></div><div class="preview-transport">${tool("restartMix", "skip-back", "Restart preview")}<button id="playMix" class="soft" disabled>${icon("play")} Preview</button><output id="reelTime">0:00.0</output>${tool("saveCover", "image-down", "Download cover image")}</div><form id="reelAssistant"><input id="reelCommand" aria-label="Editing instruction" placeholder="30 seconds, cinematic, softer music" maxlength="300"><button class="soft" type="submit">${icon("sparkles")} Apply</button></form><small id="commandResult" role="status"></small></section>
      <aside class="studio-properties studio-panel"><h2 id="selectedName">Clip</h2><label>Clip length (seconds)<input id="clipSeconds" type="number" min="0.25" max="180" step="0.1"></label><div id="videoTrim" class="paired-fields"><label>Trim start<input id="trimIn" type="number" min="0" step="0.1"></label><label>Trim end<input id="trimOut" type="number" min="0.25" step="0.1"></label></div><label id="speedLabel">Playback speed<select id="clipSpeed">${optionList(
        [
          [0.5, "0.5× Slow"],
          [1, "1× Original"],
          [1.5, "1.5×"],
          [2, "2× Fast"],
          [4, "4× Time-lapse"],
        ],
        1,
      )}</select></label><label>Motion<select id="clipAnimation">${optionList(
        [
          ["none", "None"],
          ["zoom", "Slow zoom in"],
          ["zoom-out", "Slow zoom out"],
          ["pan", "Gentle pan"],
        ],
        "zoom",
      )}</select></label><label>Transition<select id="clipTransition">${optionList(
        [
          ["cut", "Cut"],
          ["crossfade", "Crossfade"],
          ["slide", "Slide"],
          ["zoom", "Zoom dissolve"],
        ],
        "crossfade",
      )}</select></label><label>Transition seconds<input id="transitionSeconds" type="number" min="0" max="1.5" step="0.1"></label><button id="regenerateLook" class="soft full">${icon("refresh-cw")} Another look</button>
        <div class="advanced-fields"><h2>Transform</h2><label>Framing<select id="clipFit"><option value="cover">Fill frame</option><option value="contain">Keep whole frame</option></select></label><label>Zoom<input id="clipZoom" type="range" min="1" max="2.5" step="0.01"></label><label>Horizontal position<input id="clipPanX" type="range" min="-1" max="1" step="0.01"></label><label>Vertical position<input id="clipPanY" type="range" min="-1" max="1" step="0.01"></label><div class="row">${tool("rotateClip", "rotate-cw", "Rotate 90 degrees")}<button id="resetLook" class="soft">Reset look</button></div><h2>Colour</h2><label>Brightness<input id="clipBrightness" type="range" min="0.4" max="1.8" step="0.01"></label><label>Contrast<input id="clipContrast" type="range" min="0.4" max="1.8" step="0.01"></label><label>Saturation<input id="clipSaturation" type="range" min="0" max="2" step="0.01"></label></div>
        <h2>Caption</h2><textarea id="clipText" rows="3" maxlength="240" aria-label="Clip caption"></textarea><div class="paired-fields"><label>Position<select id="textPosition">${optionList(
          [
            ["bottom", "Lower"],
            ["center", "Centre"],
            ["top", "Upper"],
          ],
          "bottom",
        )}</select></label><label>Colour<input id="textColor" type="color" value="#ffffff"></label></div>
      </aside>
    </div>
    <div class="studio-footer"><div class="studio-mobile-tabs"><button data-panel="project" aria-pressed="true">${icon("settings-2")} Reel & music</button><button data-panel="clip" aria-pressed="false">${icon("sliders-horizontal")} Clip</button></div><div class="timeline-toolbar"><span id="clipCount"></span><div class="row">${tool("moveClipLeft", "arrow-left", "Move clip earlier")}${tool("moveClipRight", "arrow-right", "Move clip later")}${tool("splitClip", "scissors", "Split at playhead")}${tool("duplicateClip", "copy-plus", "Duplicate clip")}${tool("deleteClip", "trash-2", "Delete clip")}</div><label class="advanced-toggle"><input id="advancedMode" type="checkbox"> Advanced</label></div><input id="timelineSeek" type="range" min="0" max="30" step="0.01" value="0" aria-label="Timeline playhead"><div class="timeline-scroll"><div id="timelineClips" class="timeline-clips"></div></div><div class="audio-track"><span>${icon("music-2")}</span><canvas id="audioWave" width="720" height="28" aria-label="Soundtrack waveform"></canvas></div><div id="captionTrack" class="caption-track" role="group" aria-label="Caption track"></div><div class="studio-status"><label class="rights-check"><input id="rights" type="checkbox"> I have permission to edit and export this media and audio.</label><small id="note" role="status">Loading soundtrack…</small><button id="cancelExport" class="soft" hidden>Cancel export</button><progress id="exportProgress" aria-label="Export progress" max="100" value="0" hidden></progress></div></div>
    <section id="delivery" class="studio-delivery" hidden><div class="delivery-heading"><h2>Export ready</h2>${tool("closeDelivery", "x", "Close export panel")}</div><video id="exportPreview" controls playsinline preload="metadata"></video><a id="downloadMix" class="soft">${icon("download")} Download video</a><button id="shareMix" class="primary">${icon("share-2")} Share video</button><label>Post caption<textarea id="exportCaption" rows="3" maxlength="2200"></textarea></label><button id="copyReelCaption" class="soft">${icon("copy")} Copy caption</button><p id="shareStatus" role="status"></p><small id="instructions"></small><div class="row">${["Instagram", "Facebook", "WhatsApp Status"].map((name) => `<button class="soft" data-destination="${name}">${name}</button>`).join("")}</div></section>
  </div>`;
  modal.showModal();
  const find = (id) => modal.querySelector(`#${id}`);
  const renderer = new VibeStudio.Renderer(find("screenMix"), media);
  const thumbnails = new Map();
  const mediaById = new Map(media.map((item) => [item.id, item]));
  const shell = modal.querySelector(".studio-shell");
  const notify = (message) => {
    if (!closed) find("note").textContent = message;
  };
  const selected = () =>
    project.clips.find((clip) => clip.id === selectedId) || project.clips[0];
  const positionOf = (index) =>
    project.clips
      .slice(0, index)
      .reduce((total, clip) => total + clip.duration, 0);
  const thumbnail = (item) => {
    if (thumbnails.has(item.id)) return thumbnails.get(item.id);
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 100;
    try {
      canvas.getContext("2d").drawImage(item.el, 0, 0, 160, 100);
    } catch {}
    const url = canvas.toDataURL("image/jpeg", 0.65);
    thumbnails.set(item.id, url);
    return url;
  };
  const resizePreview = () => {
    const stage = find("previewStage");
    const ratio = renderer.canvas.width / renderer.canvas.height;
    const width = Math.min(
      Math.max(1, stage.clientWidth - 24),
      Math.max(1, stage.clientHeight - 24) * ratio,
    );
    find("previewFrame").style.width = `${width}px`;
    find("previewFrame").style.height = `${width / ratio}px`;
  };
  const observer = new ResizeObserver(resizePreview);
  observer.observe(find("previewStage"));

  function invalidateExport() {
    exported = null;
    find("delivery").hidden = true;
    find("exportPreview").pause();
    find("exportPreview").removeAttribute("src");
    if (exportURL) {
      URL.revokeObjectURL(exportURL);
      exportURL = null;
    }
  }
  function saveDraft() {
    clearTimeout(saveTimer);
    const snapshot = model.copy(project);
    const signature = JSON.stringify(snapshot);
    const audioFile = audioFiles.get(snapshot.audio.assetId);
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 160;
    canvas.getContext("2d").drawImage(renderer.canvas, 0, 0, 160, 160);
    const cover = canvas.toDataURL("image/jpeg", 0.65);
    if (!closed) find("draftStatus").textContent = "Saving locally…";
    saveQueue = saveQueue
      .catch(() => {})
      .then(async () => {
        if (signature !== lastSaved)
          await VibeStudio.drafts.save(snapshot, media, audioFile, cover);
        lastSaved = signature;
        if (!closed) find("draftStatus").textContent = "Saved locally";
        return true;
      })
      .catch((error) => {
        if (!closed)
          find("draftStatus").textContent =
            error.name === "QuotaExceededError"
              ? "Not saved: device storage full"
              : "Local save failed";
        if (!closed) notify(`Draft not saved: ${error.message}`);
        return false;
      });
    return saveQueue;
  }
  function scheduleSave() {
    if (closed) return;
    clearTimeout(saveTimer);
    find("draftStatus").textContent = "Unsaved changes";
    saveTimer = setTimeout(saveDraft, 700);
  }
  function controls() {
    if (closed) return;
    const exporting = busy || renderer.recording;
    modal
      .querySelectorAll(
        ".studio-panel input, .studio-panel select, .studio-panel textarea, .studio-panel button, .timeline-toolbar button, .timeline-clips button, #timelineSeek, #projectName, #autoCreate, #reelAssistant input, #reelAssistant button, #rights, #saveCover, #saveProject, #editedView, #originalView, #restartMix",
      )
      .forEach((element) => {
        element.disabled = exporting;
      });
    sorting?.option("disabled", exporting);
    find("sound").disabled = exporting || !find("rights").checked;
    find("renderMix").disabled =
      exporting ||
      !renderer.audio ||
      !find("rights").checked ||
      !window.MediaRecorder ||
      !renderer.canvas.captureStream;
    find("playMix").disabled = exporting || !renderer.audio;
    find("playMix").innerHTML =
      icon(renderer.playing ? "pause" : "play") +
      (renderer.playing ? " Pause" : " Preview");
    find("undoEdit").disabled = exporting || !history.past.length;
    find("redoEdit").disabled = exporting || !history.future.length;
    find("beatAlign").disabled = exporting || !renderer.beat;
    find("cancelExport").hidden = !exporting || nativePreparing;
    find("exportProgress").hidden = !exporting;
    find("moveClipLeft").disabled ||= project.clips[0].id === selectedId;
    find("moveClipRight").disabled ||= project.clips.at(-1).id === selectedId;
    find("deleteClip").disabled ||= project.clips.length < 2;
    for (const name of ["clipZoom", "clipPanX", "clipPanY"])
      find(name).disabled ||= selected().fit === "contain";
    if (!("filter" in renderer.graphics))
      for (const id of ["clipBrightness", "clipContrast", "clipSaturation"])
        find(id).disabled = true;
    draw();
  }
  function drawWave() {
    const canvas = find("audioWave");
    const graphics = canvas.getContext("2d");
    graphics.clearRect(0, 0, canvas.width, canvas.height);
    graphics.fillStyle = "#329b8e";
    const waveform = renderer.waveform || [];
    for (const [index, level] of waveform.entries()) {
      const height = Math.max(1, Math.min(26, level * 32));
      graphics.fillRect(
        (index * canvas.width) / waveform.length,
        (28 - height) / 2,
        2,
        height,
      );
    }
  }
  function properties() {
    const clip = selected();
    selectedId = clip.id;
    find("selectedName").textContent = clip.name;
    for (const [id, property] of Object.entries({
      clipSeconds: "duration",
      trimIn: "in",
      trimOut: "out",
      clipSpeed: "speed",
      clipAnimation: "animation",
      clipTransition: "transition",
      transitionSeconds: "transitionDuration",
      clipZoom: "zoom",
      clipPanX: "panX",
      clipPanY: "panY",
      clipBrightness: "brightness",
      clipContrast: "contrast",
      clipSaturation: "saturation",
      clipText: "text",
      textColor: "textColor",
    }))
      find(id).value = clip[property];
    find("textPosition").value = clip.textPosition || "bottom";
    find("clipFit").value = clip.fit || "cover";
    find("videoTrim").hidden = find("speedLabel").hidden =
      clip.kind !== "video";
    find("clipSeconds").max = model.capacity(clip);
  }
  function refresh() {
    const total = model.duration(project);
    find("projectName").value = project.name;
    find("seconds").value = total;
    find("creationMode").value = project.mode;
    find("templatePreset").value = project.template || "Mountain Escape";
    find("templatePresetLabel").hidden = project.mode !== "template";
    find("clipCount").textContent =
      `${project.clips.length} clips · ${total.toFixed(1)}s`;
    find("timelineSeek").max = total;
    find("gainMix").value = project.audio.volume * 100;
    find("originalVolume").value = (project.audio.original || 0) * 100;
    find("fade").checked = project.audio.fade;
    find("loopSound").checked = project.audio.loop !== false;
    find("offset").value = project.audio.offset || 0;
    find("musicEnd").value = (
      project.audio.end ||
      renderer.audio?.duration ||
      1
    ).toFixed(2);
    find("reelBed").value = project.audio.silent ? "silent" : project.audio.bed;
    find("reelRatio").value = ["9:16", "1:1", "4:5", "16:9"].includes(
      project.ratio,
    )
      ? project.ratio
      : "custom";
    find("customRatio").hidden = find("reelRatio").value !== "custom";
    find("outputPlatform").value = project.platform;
    for (const [id, key, fallback] of [
      ["resolution", "resolution", 720],
      ["frameRate", "fps", 30],
      ["introAnimation", "intro", "none"],
      ["outroAnimation", "outro", "none"],
      ["exportFormat", "format", "auto"],
      ["exportQuality", "quality", "standard"],
    ])
      find(id).value = project[key] || fallback;
    find("exportEstimate").textContent =
      `Estimated ${((((project.quality === "compact" ? 2500000 : project.quality === "high" ? 8000000 : 4500000) * (project.resolution / 720) ** 2 + 128000) * total) / 8000000).toFixed(1)} MB`;
    sorting?.destroy();
    find("timelineClips").style.minWidth = `${Math.max(600, total * 24)}px`;
    find("timelineClips").innerHTML = project.clips
      .map(
        (clip, index) =>
          `<button type="button" class="timeline-clip ${clip.id === selectedId ? "selected" : ""}" data-clip="${clip.id}" style="flex:${clip.duration} 0 0" aria-pressed="${clip.id === selectedId}"><img src="${thumbnail(mediaById.get(clip.mediaId))}" alt="" width="160" height="100"><span>${index + 1}. ${reelEscape(clip.name)}</span> <small>${clip.duration.toFixed(1)}s ${clip.kind === "video" ? "video" : "photo"}</small></button>`,
      )
      .join("");
    find("timelineClips")
      .querySelectorAll("[data-clip]")
      .forEach((button) => {
        button.onclick = () => {
          selectedId = button.dataset.clip;
          properties();
          refreshSelection();
          seek(
            positionOf(
              project.clips.findIndex((clip) => clip.id === selectedId),
            ),
          );
        };
      });
    sorting = VibeVendor.Sortable.create(find("timelineClips"), {
      animation: reducedMotion ? 0 : 140,
      delayOnTouchOnly: true,
      delay: 150,
      onEnd: (event) =>
        change((next) => model.move(next, event.oldIndex, event.newIndex)),
    });
    find("captionTrack").innerHTML = project.clips
      .map(
        (clip) =>
          `<span style="flex:${clip.duration} 0 0" class="${clip.text ? "has-caption" : ""}">${reelEscape(clip.text || "")}</span>`,
      )
      .join("");
    modal
      .querySelectorAll("[data-duration]")
      .forEach((button) =>
        button.setAttribute(
          "aria-pressed",
          Number(button.dataset.duration) === total,
        ),
      );
    properties();
    renderer.resize(project);
    resizePreview();
    controls();
    drawWave();
  }
  function refreshSelection() {
    find("timelineClips")
      .querySelectorAll("[data-clip]")
      .forEach((button) => {
        const active = button.dataset.clip === selectedId;
        button.classList.toggle("selected", active);
        button.setAttribute("aria-pressed", active);
      });
    controls();
  }
  async function seek(time) {
    if (busy) return;
    renderer.stop();
    try {
      await renderer.render(
        project,
        model.clamp(Number(time) || 0, 0, model.duration(project)),
      );
    } catch (error) {
      notify(error.message);
    }
  }
  function change(operation, reloadMusic = false) {
    if (busy) return;
    renderer.stop();
    try {
      project = history.apply((next) => {
        operation(next);
        model.dimensions(next);
        if (
          model.duration(next) > 180 ||
          next.clips.some(
            (clip) =>
              !Number.isFinite(clip.duration) ||
              clip.duration < 0.25 ||
              clip.duration > model.capacity(clip) + 0.001,
          )
        )
          throw new Error(
            "The edit exceeds the available footage or reel length.",
          );
      });
      invalidateExport();
      refresh();
      seek(Math.min(renderer.time, model.duration(project)));
      scheduleSave();
      if (reloadMusic) loadMusic();
      return true;
    } catch (error) {
      notify(error.message);
      refresh();
      return false;
    }
  }
  function clipChange(operation) {
    return change((next) =>
      operation(next.clips.find((clip) => clip.id === selectedId)),
    );
  }
  async function loadMusic() {
    const token = ++musicToken;
    notify("Loading soundtrack…");
    renderer.stop();
    controls();
    try {
      const file = audioFiles.get(project.audio.assetId);
      const buffer = await renderer.loadAudio(project, file);
      if (!buffer || token !== musicToken || closed) return;
      find("soundName").textContent = project.audio.silent
        ? "No soundtrack"
        : file?.name ||
          `${beds[project.audio.bed][0]} · ISC synthesized instrumental`;
      find("offset").max = buffer.duration - 0.05;
      find("musicEnd").max = buffer.duration;
      find("musicEnd").value = (project.audio.end || buffer.duration).toFixed(
        2,
      );
      find("beatStatus").textContent = "Estimating beats…";
      notify("Ready");
      controls();
      drawWave();
      await renderer.beatPromise;
      if (token !== musicToken || closed) return;
      find("beatStatus").textContent = renderer.beat
        ? `Estimated ${renderer.beat.bpm} BPM`
        : "Beat estimate unavailable";
      controls();
    } catch (error) {
      if (!closed && token === musicToken) {
        notify(error.message);
        controls();
      }
    }
  }
  function applyStyle(next, mode) {
    next.mode = mode;
    const templateName =
      find("templatePreset")?.value || next.template || "Mountain Escape";
    if (mode === "template") {
      next.template = templateName;
      const preset = {
        "Mountain Escape": {
          animation: "pan",
          transition: "crossfade",
          text: "Mountain Escape",
        },
        "Road Trip": {
          animation: "zoom",
          transition: "slide",
          text: "Road Trip",
        },
        "Beach Diaries": {
          animation: "zoom",
          transition: "crossfade",
          text: "Beach Diaries",
        },
        "Love Story": {
          animation: "zoom-out",
          transition: "crossfade",
          text: "A love story",
        },
        "Wedding Highlights": {
          animation: "pan",
          transition: "crossfade",
          text: "Wedding Highlights",
        },
        "Birthday Countdown": {
          animation: "zoom",
          transition: "flash",
          text: "Happy Birthday",
        },
        "Family Moments": {
          animation: "pan",
          transition: "crossfade",
          text: "Beautiful memories",
        },
        "Festival Lights": {
          animation: "zoom",
          transition: "flash",
          text: "Festival lights",
        },
      }[templateName] || {
        animation: "zoom",
        transition: "crossfade",
        text: templateName,
      };
      next.clips.forEach((clip, index) => {
        clip.animation = reducedMotion ? "none" : preset.animation;
        clip.transition = reducedMotion ? "cut" : preset.transition;
        clip.transitionDuration = 0.5;
        if (
          index === 0 &&
          (!clip.text ||
            /^(Mountain Escape|Road Trip|Beach Diaries|A love story|Wedding Highlights|Happy Birthday|Beautiful memories|Festival lights)$/i.test(
              clip.text,
            ))
        )
          clip.text = preset.text;
        if (!clip.textPosition) clip.textPosition = "bottom";
      });
    } else {
      next.template = templateName;
    }
    for (const [index, clip] of next.clips.entries()) {
      if (mode === "template") continue;
      clip.animation =
        reducedMotion || (clip.kind === "video" && mode !== "photo")
          ? "none"
          : mode === "photo"
            ? "zoom"
            : mode === "memories"
              ? "pan"
              : index % 2
                ? "zoom-out"
                : "zoom";
      clip.transition =
        reducedMotion || mode === "beat"
          ? "cut"
          : mode === "cinematic"
            ? "crossfade"
            : "slide";
      clip.transitionDuration = mode === "memories" ? 0.7 : 0.4;
      clip.contrast = mode === "cinematic" ? 1.08 : 1;
      clip.saturation = mode === "memories" ? 0.85 : 1;
    }
    if (mode === "beat") model.align(next, renderer.beats(next));
  }
  function autoCreate() {
    const mode = find("creationMode").value;
    if (mode === "director") {
      const previousBed = project.audio.bed;
      const changed = change((next) => {
        const planned = VibeDirector.plan(VibeAuto.describe(media), {
          platform: next.platform,
          seconds: Number(find("seconds").value),
          beds,
          occasion: current?.occasion,
          reducedMotion,
          preferences: VibeAuto.preferences(),
        });
        next.clips = planned.project.clips;
        next.mode = "director";
        next.style = planned.style.id;
        next.intro = planned.project.intro;
        next.outro = planned.project.outro;
        next.name = planned.project.name;
        if (!next.audio.assetId) {
          next.audio.bed = planned.project.audio.bed;
          next.audio.offset = 0;
          delete next.audio.end;
        }
        next.audio.original = planned.project.audio.original;
        next.audio.volume = planned.project.audio.volume;
        find("commandResult").textContent = planned.decisions.join(" · ");
      });
      if (changed && project.audio.bed !== previousBed) loadMusic();
      seek(0);
      return;
    }
    change((next) => {
      model.fit(next, Number(find("seconds").value));
      if (mode === "auto" || mode === "cinematic") {
        const priority = (clip) => {
          const item = mediaById.get(clip.mediaId);
          if (/Warm/.test(item.tone || "")) return 3;
          if (/Outdoor|Coast|landscape/i.test(item.scene || "")) return 0;
          return clip.kind === "video" ? 2 : 1;
        };
        next.clips.sort((left, right) => priority(left) - priority(right));
      }
      applyStyle(next, mode);
    });
    seek(0);
  }
  function instruction(text) {
    const query = text.trim();
    const lower = query
      .toLowerCase()
      .replace(/(\d)\s*[-–]\s*(second|sec)/g, "$1 $2");
    const length = lower.match(/\b(\d+(?:\.\d+)?)\s*(?:seconds?|secs?|s)\b/);
    const mode = /cinematic/.test(lower)
      ? "cinematic"
      : /memories|nostalgic|emotional/.test(lower)
        ? "memories"
        : /beat|synchron/.test(lower)
          ? "beat"
          : null;
    const title = query.match(/(?:caption|title|text)\s+["“]([^"”]+)["”]/i);
    const quiet = /softer|reduce.*music|lower.*music|quiet.*music/.test(lower);
    const original = /keep.*(?:voice|original)|original audio/.test(lower);
    const ratio = lower.match(/\b(9:16|16:9|1:1|4:5)\b/);
    if (/^undo[.!]?$/i.test(query)) {
      find("undoEdit").click();
      return;
    }
    if (!length && !mode && !title && !quiet && !original && !ratio) {
      find("commandResult").textContent =
        "That instruction is not supported yet. No edits applied.";
      return;
    }
    const applied = change((next) => {
      if (length) model.fit(next, Number(length[1]));
      if (mode) applyStyle(next, mode);
      if (title)
        next.clips.find((clip) => clip.id === selectedId).text = title[1].slice(
          0,
          240,
        );
      if (quiet) next.audio.volume = 0.25;
      if (original) next.audio.original = 1;
      if (ratio) next.ratio = ratio[1];
    });
    find("commandResult").textContent = applied
      ? [
          length && `${length[1]} seconds`,
          mode,
          title && "caption updated",
          quiet && "music 25%",
          original && "original audio 100%",
          ratio?.[1],
        ]
          .filter(Boolean)
          .join(" · ")
      : "No edits applied.";
  }

  renderer.onUpdate = (time, total) => {
    if (closed) return;
    find("timelineSeek").value = time;
    find("reelTime").textContent = `${reelClock(time)} / ${reelClock(total)}`;
    find("exportProgress").value = Math.min(100, (time / total) * 100);
    if (renderer.recording)
      notify(
        renderer.encodedOutput
          ? `Encoding ${Math.round((time / total) * 100)}%`
          : `Exporting ${Math.round((time / total) * 100)}% · ${Math.max(0, total - time).toFixed(0)}s remaining`,
      );
  };
  renderer.onState = controls;
  find("rights").onchange = controls;
  async function closeEditor() {
    if (closed) return true;
    if (closeRequest) return closeRequest;
    closeRequest = (async () => {
      closing = true;
      if (modal.contains(document.activeElement)) document.activeElement.blur();
      exportToken++;
      find("exportPreview").pause();
      renderer.stop(busy ? new Error("Export cancelled.") : undefined);
      const saved = await saveDraft();
      if (
        !saved &&
        !confirm(
          "This draft could not be saved. Close the editor and discard these unsaved changes?",
        )
      )
        return false;
      if (saved) {
        studioViews.set(project.id, {
          project: model.copy(project),
          audio: audioFiles.get(project.audio.assetId),
          audioFiles,
          history,
          selectedId,
          time: renderer.time,
          panel: shell.dataset.panel,
          advanced: find("advancedMode").checked,
          rights: find("rights").checked,
          exported,
          delivery: {
            hidden: find("delivery").hidden,
            caption: find("exportCaption").value,
            status: find("shareStatus").textContent,
            instructions: find("instructions").textContent,
          },
        });
        while (studioViews.size > 4)
          studioViews.delete(studioViews.keys().next().value);
      }
      const finished = new Promise((resolve) =>
        modal.addEventListener("close", resolve, { once: true }),
      );
      modal.close();
      await finished;
      return true;
    })();
    try {
      return await closeRequest;
    } finally {
      closing = false;
      closeRequest = null;
    }
  }
  find("closeStudio").onclick = () => VibeNavigation.back();
  modal.oncancel = (event) => {
    event.preventDefault();
    VibeNavigation.back();
  };
  find("saveProject").onclick = saveDraft;
  find("projectName").onchange = () =>
    change((next) => {
      next.name =
        find("projectName").value.trim().slice(0, 80) || "Untitled reel";
    });
  find("seconds").onchange = () =>
    change((next) => model.fit(next, Number(find("seconds").value)));
  modal.querySelectorAll("[data-duration]").forEach((button) => {
    button.onclick = () =>
      change((next) => model.fit(next, Number(button.dataset.duration)));
  });
  find("creationMode").onchange = () =>
    change((next) => {
      next.mode = find("creationMode").value;
      find("templatePresetLabel").hidden = next.mode !== "template";
    });
  find("templatePreset").onchange = () =>
    change((next) => {
      next.template = find("templatePreset").value;
      if (next.mode === "template") applyStyle(next, "template");
    });
  find("autoCreate").onclick = autoCreate;
  find("advancedMode").onchange = () =>
    shell.classList.toggle("advanced", find("advancedMode").checked);
  modal.querySelectorAll("[data-panel]").forEach((button) => {
    if (button.tagName === "BUTTON")
      button.onclick = () => {
        shell.dataset.panel = button.dataset.panel;
        modal
          .querySelectorAll("button[data-panel]")
          .forEach((tab) => tab.setAttribute("aria-pressed", tab === button));
      };
  });
  find("timelineSeek").oninput = () => seek(find("timelineSeek").value);
  find("restartMix").onclick = () => seek(0);
  find("playMix").onclick = async () => {
    if (renderer.playing) return renderer.stop();
    try {
      await renderer.play(
        project,
        renderer.time >= model.duration(project) - 0.01 ? 0 : renderer.time,
      );
      if (!closed) notify("Preview paused");
    } catch (error) {
      notify(error.message);
    }
  };
  for (const [id, backward] of [
    ["undoEdit", true],
    ["redoEdit", false],
  ])
    find(id).onclick = () => {
      renderer.stop();
      project = backward ? history.undo() : history.redo();
      invalidateExport();
      refresh();
      seek(Math.min(renderer.time, model.duration(project)));
      loadMusic();
      scheduleSave();
    };
  find("moveClipLeft").onclick = () =>
    change((next) => {
      const index = next.clips.findIndex((clip) => clip.id === selectedId);
      model.move(next, index, index - 1);
    });
  find("moveClipRight").onclick = () =>
    change((next) => {
      const index = next.clips.findIndex((clip) => clip.id === selectedId);
      model.move(next, index, index + 1);
    });
  find("splitClip").onclick = () =>
    change((next) => model.split(next, renderer.time));
  find("duplicateClip").onclick = () =>
    change((next) =>
      model.duplicate(
        next,
        next.clips.findIndex((clip) => clip.id === selectedId),
      ),
    );
  find("deleteClip").onclick = () =>
    change((next) =>
      model.remove(
        next,
        next.clips.findIndex((clip) => clip.id === selectedId),
      ),
    );
  for (const [id, property] of Object.entries({
    clipSeconds: "duration",
    clipFit: "fit",
    clipAnimation: "animation",
    clipTransition: "transition",
    transitionSeconds: "transitionDuration",
    clipZoom: "zoom",
    clipPanX: "panX",
    clipPanY: "panY",
    clipBrightness: "brightness",
    clipContrast: "contrast",
    clipSaturation: "saturation",
    clipText: "text",
    textPosition: "textPosition",
    textColor: "textColor",
  })) {
    find(id).onchange = () =>
      clipChange((clip) => {
        const element = find(id);
        clip[property] = ["range", "number"].includes(element.type)
          ? Number(element.value)
          : element.value;
      });
  }
  for (const id of ["trimIn", "trimOut", "clipSpeed"])
    find(id).onchange = () =>
      clipChange((clip) => {
        const start = Number(find("trimIn").value),
          end = Number(find("trimOut").value),
          speed = Number(find("clipSpeed").value);
        if (
          !Number.isFinite(start) ||
          !Number.isFinite(end) ||
          start < 0 ||
          end > mediaById.get(clip.mediaId).el.duration ||
          end - start < 0.25 ||
          speed <= 0
        )
          throw new Error("Choose valid video trim points.");
        clip.in = start;
        clip.out = end;
        clip.speed = speed;
        clip.duration = Math.min(clip.duration, model.capacity(clip));
      });
  find("rotateClip").onclick = () =>
    clipChange((clip) => {
      clip.rotation = (clip.rotation + 90) % 360;
    });
  find("resetLook").onclick = () =>
    clipChange((clip) =>
      Object.assign(clip, {
        zoom: 1,
        panX: 0,
        panY: 0,
        rotation: 0,
        brightness: 1,
        contrast: 1,
        saturation: 1,
      }),
    );
  find("regenerateLook").onclick = () =>
    clipChange((clip) => {
      const looks = ["zoom", "pan", "zoom-out", "none"];
      clip.animation = reducedMotion
        ? "none"
        : looks[(looks.indexOf(clip.animation) + 1) % looks.length];
      clip.transition = clip.transition === "crossfade" ? "slide" : "crossfade";
    });
  find("reelBed").onchange = () =>
    change((next) => {
      next.audio.silent = find("reelBed").value === "silent";
      if (!next.audio.silent) next.audio.bed = Number(find("reelBed").value);
      delete next.audio.assetId;
      next.audio.offset = 0;
      delete next.audio.end;
    }, true);
  find("sound").onchange = () => {
    const file = find("sound").files[0];
    if (!file) return;
    if (
      file.size > 30000000 ||
      !file.size ||
      !(
        /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(file.name) ||
        file.type.startsWith("audio/")
      )
    ) {
      notify("Choose a supported audio file up to 30 MB.");
      return;
    }
    const assetId = model.id();
    audioFiles.set(assetId, file);
    change((next) => {
      next.audio.assetId = assetId;
      next.audio.silent = false;
      next.audio.offset = 0;
      delete next.audio.end;
    }, true);
  };
  for (const [id, property] of [
    ["gainMix", "volume"],
    ["originalVolume", "original"],
  ])
    find(id).onchange = () =>
      change((next) => {
        next.audio[property] = Number(find(id).value) / 100;
      });
  for (const [id, property] of [
    ["fade", "fade"],
    ["loopSound", "loop"],
  ])
    find(id).onchange = () =>
      change((next) => {
        next.audio[property] = find(id).checked;
      });
  for (const id of ["offset", "musicEnd"])
    find(id).onchange = () =>
      change((next) => {
        const start = Number(find("offset").value),
          end = Number(find("musicEnd").value);
        if (
          !renderer.audio ||
          !Number.isFinite(start) ||
          !Number.isFinite(end) ||
          start < 0 ||
          end > renderer.audio.duration + 0.01 ||
          end - start < 0.1
        )
          throw new Error("Choose valid soundtrack start and end points.");
        next.audio.offset = start;
        next.audio.end = Math.min(end, renderer.audio.duration);
      });
  find("beatAlign").onclick = () =>
    change((next) => model.align(next, renderer.beats(next)));
  for (const [id, property] of [
    ["resolution", "resolution"],
    ["frameRate", "fps"],
    ["introAnimation", "intro"],
    ["outroAnimation", "outro"],
    ["exportFormat", "format"],
    ["exportQuality", "quality"],
  ])
    find(id).onchange = () =>
      change((next) => {
        next[property] = ["resolution", "fps"].includes(property)
          ? Number(find(id).value)
          : find(id).value;
      });
  find("outputPlatform").onchange = () =>
    change((next) => {
      next.platform = find("outputPlatform").value;
      next.ratio = next.platform.endsWith("Post")
        ? "4:5"
        : next.platform === "LinkedIn"
          ? "16:9"
          : "9:16";
    });
  find("reelRatio").onchange = () => {
    if (find("reelRatio").value === "custom") {
      find("customRatio").hidden = false;
      return;
    }
    change((next) => {
      next.ratio = find("reelRatio").value;
    });
  };
  for (const id of ["ratioWidth", "ratioHeight"])
    find(id).onchange = () =>
      change((next) => {
        next.ratio = `${Number(find("ratioWidth").value)}:${Number(find("ratioHeight").value)}`;
      });
  find("reelAssistant").onsubmit = (event) => {
    event.preventDefault();
    instruction(find("reelCommand").value);
  };
  find("safeAreas").onchange = () => {
    find("safeOverlay").hidden = !find("safeAreas").checked;
  };
  for (const [id, original] of [
    ["editedView", false],
    ["originalView", true],
  ])
    find(id).onclick = () => {
      renderer.original = original;
      find("editedView").setAttribute("aria-pressed", !original);
      find("originalView").setAttribute("aria-pressed", original);
      seek(renderer.time);
    };
  find("fullscreenPreview").disabled = !find("previewStage").requestFullscreen;
  const mp4Supported = [
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/mp4",
  ].some((type) => window.MediaRecorder?.isTypeSupported(type));
  find("exportFormat").querySelector('option[value="mp4"]').disabled =
    !mp4Supported;
  find("exportFormat").querySelector('option[value="webm"]').disabled =
    !window.MediaRecorder?.isTypeSupported("video/webm");
  find("fullscreenPreview").onclick = () =>
    find("previewStage")
      .requestFullscreen?.()
      .catch((error) => notify(error.message));
  find("saveCover").onclick = async () => {
    try {
      renderer.stop();
      renderer.original = false;
      renderer.resize(project, true);
      await renderer.render(project, renderer.time);
      const blob = await new Promise((resolve) =>
        renderer.canvas.toBlob(resolve, "image/jpeg", 0.92),
      );
      if (!blob) throw new Error("Cover generation failed.");
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "VibeSync-cover.jpg";
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (error) {
      notify(error.message);
    } finally {
      if (!closed) {
        renderer.resize(project);
        await renderer.render(project, renderer.time);
        resizePreview();
      }
    }
  };
  function guide(name) {
    find("instructions").textContent =
      {
        Instagram:
          "Instagram: choose the saved video in Create, Reel, Story or Post.",
        Facebook: "Facebook: choose the saved video in Create Reel or Story.",
        "WhatsApp Status":
          "WhatsApp: open Updates, Add status, and choose the saved video.",
      }[name] || "Choose the saved video in your destination app.";
    find("instructions").textContent +=
      " Confirm your audience before posting.";
  }
  async function share(name) {
    guide(name);
    if (!exported) return;
    if (window.deviceDelivery) return find("delivery").shareVideo?.();
    try {
      const data = { files: [exported] };
      if (!navigator.canShare?.(data) || !navigator.share)
        throw new Error("Unavailable");
      await navigator.share(data);
      find("shareStatus").textContent =
        "Share sheet closed. Check the destination app to confirm posting.";
    } catch (error) {
      find("shareStatus").textContent =
        error.name === "AbortError"
          ? "Sharing cancelled."
          : "File sharing unavailable. Use the downloaded video.";
    }
  }
  find("shareMix").onclick = () => share(project.platform);
  modal.querySelectorAll("[data-destination]").forEach((button) => {
    button.onclick = () => share(button.dataset.destination);
  });
  find("copyReelCaption").onclick = async () => {
    try {
      await navigator.clipboard.writeText(find("exportCaption").value);
      find("copyReelCaption").textContent = "Copied";
    } catch {
      find("exportCaption").select();
      find("shareStatus").textContent = "Select and copy the caption.";
    }
  };
  find("exportCaption").oninput = () => {
    project.postCaption = find("exportCaption").value;
    scheduleSave();
  };
  find("closeDelivery").onclick = () => {
    find("exportPreview").pause();
    find("delivery").hidden = true;
  };
  find("cancelExport").onclick = () => {
    exportToken++;
    renderer.stop(new Error("Export cancelled. Your draft is unchanged."));
    notify("Export cancelled. Your draft is unchanged.");
  };
  find("renderMix").onclick = async () => {
    if (!find("rights").checked || busy) return;
    const token = ++exportToken;
    busy = true;
    invalidateExport();
    controls();
    try {
      const result = await renderer.export(
        model.copy(project),
        project.format || "auto",
      );
      if (closed) return;
      if (token !== exportToken)
        throw new Error("Export cancelled. Your draft is unchanged.");
      exported = result.file;
      exportURL = URL.createObjectURL(exported);
      notify("Checking recorded frames…");
      if (!(await hasPicture(exportURL)))
        throw new Error(
          "The recorded video could not be decoded. Try another format.",
        );
      if (closed) return;
      if (token !== exportToken)
        throw new Error("Export cancelled. Your draft is unchanged.");
      find("delivery").hidden = false;
      find("exportPreview").src = exportURL;
      find("exportCaption").value =
        [
          ...new Set(project.clips.map((clip) => clip.text).filter(Boolean)),
        ].join("\n") ||
        project.postCaption ||
        document.getElementById("copyText")?.value ||
        project.name;
      find("shareStatus").textContent =
        `${result.metadata.width} × ${result.metadata.height} · ${result.metadata.duration.toFixed(1)}s · ${(exported.size / 1000000).toFixed(1)} MB`;
      guide(project.platform);
      notify("Export complete");
      if (window.deviceDelivery) {
        nativePreparing = true;
        controls();
        find("delivery").shareVideo = null;
        try {
          await window.deviceDelivery(exported, find("delivery"));
        } finally {
          nativePreparing = false;
        }
      } else {
        find("downloadMix").href = exportURL;
        find("downloadMix").download = exported.name;
        find("downloadMix").click();
      }
      await saveDraft();
    } catch (error) {
      if (!closed) {
        invalidateExport();
        notify(error.message);
      }
    } finally {
      busy = false;
      if (!closed) {
        controls();
        resizePreview();
      }
    }
  };
  const visibility = () => {
    if (document.hidden && (renderer.playing || busy) && !nativePreparing) {
      if (busy) exportToken++;
      renderer.stop(
        busy
          ? new Error(
              "Export interrupted. Keep the app visible and export again.",
            )
          : undefined,
      );
    }
  };
  const leaving = (event) => {
    if (!closed && JSON.stringify(project) !== lastSaved) {
      event.preventDefault();
      event.returnValue = "";
    }
  };
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("beforeunload", leaving);
  modal.onclose = () => {
    if (closed) return;
    saveDraft();
    closed = true;
    musicToken++;
    clearTimeout(saveTimer);
    observer.disconnect();
    sorting?.destroy();
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("beforeunload", leaving);
    renderer.close().catch(() => {});
    if (exportURL) URL.revokeObjectURL(exportURL);
    modal.classList.remove("reel-studio");
    modal.oncancel = null;
    modal.innerHTML = "";
    window.reelEditor = null;
  };
  window.reelEditor = {
    get project() {
      return model.copy(project);
    },
    renderer,
    save: saveDraft,
    close: closeEditor,
    command: instruction,
  };
  refresh();
  try {
    if (retained) {
      shell.dataset.panel = retained.panel;
      find("advancedMode").checked = retained.advanced;
      find("advancedMode").dispatchEvent(new Event("change"));
      find("rights").checked = retained.rights;
    }
    await renderer.render(project, retained?.time || 0);
    await loadMusic();
    if (retained?.exported && !closed) {
      exported = retained.exported;
      exportURL = URL.createObjectURL(exported);
      find("delivery").hidden = retained.delivery.hidden;
      find("exportPreview").src = exportURL;
      find("exportCaption").value = retained.delivery.caption;
      find("shareStatus").textContent = retained.delivery.status;
      find("instructions").textContent = retained.delivery.instructions;
      if (window.deviceDelivery)
        await window.deviceDelivery(exported, find("delivery"));
      else {
        find("downloadMix").href = exportURL;
        find("downloadMix").download = exported.name;
      }
    }
    scheduleSave();
  } catch (error) {
    notify(error.message);
  }
}
