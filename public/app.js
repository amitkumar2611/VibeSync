const icon = (n) => '<i aria-hidden="true" data-lucide="' + n + '"></i>',
  draw = () => {
    lucide.createIcons();
    document
      .querySelectorAll("svg[data-lucide]")
      .forEach((element) => element.removeAttribute("data-lucide"));
  };
const transientPreferences = new Map();
function getPreference(key) {
  try {
    return localStorage.getItem(key) ?? transientPreferences.get(key);
  } catch {
    return transientPreferences.get(key);
  }
}
function setPreference(key, value) {
  transientPreferences.set(key, String(value));
  try {
    localStorage.setItem(key, String(value));
  } catch {}
}
function removePreference(key) {
  transientPreferences.delete(key);
  try {
    localStorage.removeItem(key);
  } catch {}
}
function trackPreference(key) {
  try {
    const values = JSON.parse(getPreference(key) || "[]");
    return Array.isArray(values)
      ? [
          ...new Set(
            values.filter(
              (value) =>
                Number.isInteger(value) && value >= 0 && value < tracks.length,
            ),
          ),
        ]
      : [];
  } catch {
    return [];
  }
}
function toggleTheme() {
  const dark = document.body.classList.toggle("dark");
  setPreference("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]').content = dark
    ? "#171d1b"
    : "#f6f8f7";
  if (window.VibeHome?.state)
    document.querySelector('meta[name="theme-color"]').content = "#181319";
}
let saved = trackPreference("saved"),
  recent = trackPreference("recent").slice(0, 20),
  batch = [],
  current,
  analysisController,
  epoch = 0,
  page = 0,
  listKind = "saved",
  pendingReel = false,
  pendingAuto = false,
  pendingPlatformMusic = null,
  pendingWork = null,
  lang = languages.find((v) => v === getPreference("language")) || languages[0],
  genre = genres.find((v) => v === getPreference("genre")) || genres[0],
  platform =
    VibeDirector.platforms.find((v) => v === getPreference("platform")) ||
    "Instagram Reel",
  occasion = "Not specified";
const options = (items, v) =>
  items
    .map((x) => `<option ${v === x ? "selected" : ""}>${x}</option>`)
    .join("");
if (getPreference("dark") === "true") {
  document.body.classList.add("dark");
  document.documentElement.style.colorScheme = "dark";
  document.querySelector('meta[name="theme-color"]').content = "#171d1b";
}
function nav(
  n,
  view = ["home", "music", "projects", "compliance", "preferences"][n],
  params = {},
  options = {},
) {
  window.VibeNavigation?.enter(view, params, options);
  window.VibeHome?.stop();
  page = n;
  const menu = document.getElementById("appMenu");
  if (menu) {
    if (menu.contains(document.activeElement))
      app.focus({ preventScroll: true });
    menu.open = false;
  }
  document.querySelectorAll("nav button").forEach((button, index) => {
    button.classList.toggle("active", index === n);
    button.setAttribute("aria-current", index === n ? "page" : "false");
  });
}
async function showCompliance() {
  nav(3);
  app.innerHTML =
    '<div class="wrap wide compliance-view"><div class="project-heading"><h1>Compliance</h1><span class="compliance-disclaimer">Read-only release status</span></div><p>License, dependency, vulnerability, music, and asset findings. This dashboard does not provide legal advice or guarantee infringement-free use.</p><div id="complianceContent" aria-live="polite">Loading compliance inventory…</div></div>';
  const container = document.getElementById("complianceContent");
  try {
    let report = window.VibeCompliance;
    if (!report) {
      const response = await fetch("compliance.json", { cache: "no-store" });
      if (!response.ok)
        throw new Error("The compliance inventory is unavailable.");
      report = await response.json();
    }
    if (!container.isConnected) return;
    const statusClass = (status) =>
      status === "Approved"
        ? "approved"
        : status === "Restricted" || status === "Incompatible"
          ? "blocked"
          : "review";
    container.innerHTML = `<section class="compliance-summary"><b class="compliance-decision ${report.decision === "APPROVED" ? "approved" : "review"}">${reelEscape(report.decision)}</b><div><strong>${report.summary.approved}</strong><small>Approved</small></div><div><strong>${report.summary.reviewRequired}</strong><small>Review required</small></div><div><strong>${report.summary.restrictedOrIncompatible}</strong><small>Restricted or incompatible</small></div></section><h2>Component status</h2><div class="compliance-list">${report.components.map((component) => `<article class="compliance-row"><div><strong>${reelEscape(component.name)}</strong><small>${reelEscape(component.version)} · ${reelEscape(component.type)}</small></div><div><b class="${statusClass(component.status)}">${reelEscape(component.status)}</b><small>${reelEscape(component.license)}</small></div><p>${reelEscape(component.commercialUse)}</p></article>`).join("")}</div><p class="compliance-legal">No component can be represented as copyrighted-free, legally immune, or guaranteed not to face objections. Obtain professional legal review before commercial release.</p>`;
  } catch (error) {
    if (container.isConnected) container.textContent = error.message;
  }
}
function clearMedia() {
  pendingWork = null;
  window.VibeEditor?.clear();
  epoch++;
  analysisController?.abort();
  VibeAuto.dispose();
  for (let item of batch) {
    item.el.pause?.();
    item.el.removeAttribute("src");
    if (item.video) item.el.load();
    if (item.file) URL.revokeObjectURL(item.url);
    if (item.proxyUrl) URL.revokeObjectURL(item.proxyUrl);
  }
  batch = [];
  current = null;
  files.value = "";
}
function setCurrent(item) {
  current = item;
}
function startUpload(auto, songId = null) {
  pendingAuto = !!auto;
  pendingReel = false;
  pendingPlatformMusic = tracks.some((track) => track.id === songId)
    ? songId
    : null;
  if (auto) VibeStudio.activateAudio();
  files.click();
}
function setRights(checked) {
  VibeAuto.setRights(checked);
}
function setLearning(checked) {
  VibeAuto.preferences().setConsent(checked);
}
function showPreferences() {
  VibeAuto.suspend();
  nav(4);
  const preferences = VibeAuto.preferences();
  app.innerHTML = `<section class="wrap preferences-view"><h1>Preferences</h1><label class="auto-learn"><input id="homeLearn" type="checkbox" ${preferences.consent ? "checked" : ""} onchange="setLearning(this.checked)"> Remember my creative choices on this device</label><p class="auto-fine">Optional. Only style, music, language, length and format choices are remembered. Your media is not used for training.</p><button id="forgetPreferences" class="soft">${icon("eraser")} Forget preferences</button><p id="preferenceStatus" role="status"></p></section>`;
  document.getElementById("forgetPreferences").onclick = () => {
    preferences.forget();
    for (const key of ["language", "genre", "platform", "selectedPlatformSong"])
      removePreference(key);
    lang = languages[0];
    genre = genres[0];
    platform = "Instagram Reel";
    document.getElementById("homeLearn").checked = false;
    document.getElementById("preferenceStatus").textContent =
      "Preferences removed from this device.";
  };
  draw();
}
function selectedPlatformSong() {
  const value = getPreference("selectedPlatformSong");
  return /^\d+$/.test(value || "") &&
    tracks.some((track) => track.id === Number(value))
    ? Number(value)
    : null;
}
function selectPlatformSong(id) {
  const track = tracks.find((entry) => entry.id === id);
  if (!track) return;
  setPreference("selectedPlatformSong", String(id));
  VibeAuto.selectSong(id);
}
function platformSongActions(id) {
  const track = tracks.find((entry) => entry.id === id);
  if (!track) return "";
  const active = VibeAuto.session;
  const ready = !!active?.output;
  const silent = ready && active.output.project.audio.silent;
  const custom = ready && !!active.output.project.audio.assetId;
  return `<section class="song-handoff" aria-label="Selected platform song"><h2>${reelEscape(track.title)} <small>${reelEscape(track.artist)}</small></h2>
    <p>${custom ? "Your imported audio is embedded in this version." : silent ? "Silent Reel ready. Add this song in your destination app's licensed music library." : "This song is not embedded. Prepare a silent Reel, then add the song in your destination app, or import a licensed recording."}</p>
    <div class="row"><button id="preparePlatformSong" class="soft" onclick="preparePlatformSong(${track.id})">${icon("clapperboard")} ${silent ? "View prepared Reel" : ready ? "Prepare for platform song" : "Upload media for this song"}</button><button id="useLicensedSong" class="soft" ${ready ? "" : "disabled"} onclick="VibeAuto.useLicensedSong(${track.id})" aria-describedby="songAudioRights">${icon("upload")} Use licensed recording</button><button id="copyPlatformSong" class="soft" onclick="copyPlatformSong(${track.id})">${icon("copy")} Copy song name</button></div>
    <small id="songAudioRights">${ready ? "Import only audio you have permission to include in exported videos." : "Selecting media confirms your permission to edit and share it. Audio import is available after creation."}</small><small id="songActionStatus" role="status"></small></section>`;
}
function preparePlatformSong(id) {
  selectPlatformSong(id);
  if (!VibeAuto.preparePlatformSong(id)) startUpload(true, id);
}
async function copyPlatformSong(id) {
  const track = tracks.find((entry) => entry.id === id);
  if (!track) return;
  const text = `${track.title} - ${track.artist}`;
  const status = document.getElementById("songActionStatus");
  try {
    await navigator.clipboard.writeText(text);
    if (status?.isConnected)
      status.textContent =
        "Song name copied. Add it from your destination app's music library.";
  } catch {
    if (status?.isConnected)
      status.textContent = `Could not copy automatically: ${text}`;
  }
}
let musicFilters = {
  collection: "Indian",
  language: "All languages",
  query: "",
};
function browseMusic(initial = null, error = "") {
  current?.el.pause?.();
  document.getElementById("listen")?.pause();
  VibeAuto.suspend();
  nav(1);
  if (initial)
    musicFilters = {
      collection: songCollections.includes(initial.collection)
        ? initial.collection
        : "Indian",
      language: languages.includes(initial.language)
        ? initial.language
        : "All languages",
      query: String(initial.query || "").slice(0, 200),
    };
  app.innerHTML = `<div class="wrap wide music-library"><div class="project-heading"><h1>Music</h1><div class="row"><button class="soft icon-button" aria-label="Match media" title="Match music to photos or videos" onclick="startUpload(false)">${icon("upload")}</button><button class="soft icon-button" aria-label="Open studio" title="Open the Reel Studio" onclick="createReel()">${icon("clapperboard")}</button><button class="soft icon-button" aria-label="Saved songs" title="Saved songs" onclick="showList('saved')">${icon("heart")}</button><button class="soft icon-button" aria-label="History" title="Song history" onclick="showList('recent')">${icon("history")}</button></div></div>
    ${error ? `<p role="alert">${reelEscape(error)}</p>` : ""}
    <div class="music-collections" role="group" aria-label="Song collection">${songCollections.map((collection) => `<button class="soft" data-collection="${collection}" aria-pressed="${collection === musicFilters.collection}">${reelEscape(collection)} <span>${browseTracks({ collection }).length}</span></button>`).join("")}</div>
    <div class="music-filters"><label>Search songs<input id="catalogSearch" type="search" maxlength="200" autocomplete="off" placeholder="Bollywood, Ilahi, Arijit Singh…" value="${reelEscape(musicFilters.query)}"></label><label>Song language<select id="catalogLanguage">${options(languages, musicFilters.language)}</select></label><button id="catalogReset" class="soft">Reset</button></div>
    <p id="catalogSelection" class="music-selection" role="status"></p><div id="catalogHandoff"></div><p class="music-notice">Catalog links are recommendations, not audio files. Their recordings are not downloaded or embedded automatically.</p><p id="catalogCount" class="auto-fine" role="status"></p><div id="catalogSongs" class="catalog-songs"></div>
    <details class="music-match" open><summary>Media matching</summary>${current ? `<button class="soft" onclick="show(current)">Current media match</button>` : ""}<div class="examples">${["Sunset", "Peaks", "Live", "City"].map((name, index) => `<button class="example" style="--pic:url(${name}.jpg)" onclick="loadMedia(['${name}.jpg'])">${["Golden hour", "Adventure", "Live music", "City life"][index]} ${icon("arrow-up-right")}</button>`).join("")}</div></details></div>`;
  const render = () => {
    const found = browseTracks(musicFilters);
    const selected = selectedPlatformSong();
    const chosen = tracks.find((track) => track.id === selected);
    document.getElementById("catalogSelection").textContent = chosen
      ? `Selected for platform music: ${chosen.title} · ${chosen.artist}`
      : "";
    document.getElementById("catalogHandoff").innerHTML =
      platformSongActions(selected);
    document.getElementById("catalogCount").textContent =
      `${found.length} songs · ${musicFilters.collection} collection`;
    document.getElementById("catalogSongs").innerHTML = found.length
      ? found
          .map(
            (track) =>
              `<div class="catalog-entry" data-catalog-id="${track.id}">${card(track, true)}<button class="soft catalog-choose" data-catalog-song="${track.id}" aria-pressed="${track.id === selected}" aria-label="${track.id === selected ? "Selected for platform" : "Choose for platform"}: ${reelEscape(track.title)}">${icon(track.id === selected ? "check" : "plus")} ${track.id === selected ? "Selected for platform" : "Choose for platform"}</button></div>`,
          )
          .join("")
      : '<p role="status">No matching songs. Change the collection, language or search.</p>';
    app.querySelectorAll("[data-catalog-song]").forEach((button) => {
      button.onclick = () => {
        const id = Number(button.dataset.catalogSong);
        selectPlatformSong(id);
        render();
        document
          .querySelector(`[data-catalog-song="${id}"]`)
          ?.focus({ preventScroll: true });
      };
    });
    app
      .querySelectorAll("[data-collection]")
      .forEach((button) =>
        button.setAttribute(
          "aria-pressed",
          button.dataset.collection === musicFilters.collection,
        ),
      );
    const route = new URLSearchParams({
      view: "music",
      collection: musicFilters.collection,
      language: musicFilters.language,
    });
    if (musicFilters.query) route.set("query", musicFilters.query);
    VibeNavigation.update(Object.fromEntries(route));
    draw();
  };
  app.querySelectorAll("[data-collection]").forEach((button) => {
    button.onclick = () => {
      musicFilters.collection = button.dataset.collection;
      musicFilters.language = "All languages";
      document.getElementById("catalogLanguage").value = musicFilters.language;
      render();
    };
  });
  document.getElementById("catalogSearch").oninput = (event) => {
    musicFilters.query = event.target.value;
    render();
  };
  document.getElementById("catalogLanguage").onchange = (event) => {
    musicFilters.language = event.target.value;
    render();
  };
  document.getElementById("catalogReset").onclick = () =>
    browseMusic({ collection: "Indian" });
  render();
  window.scrollTo(0, 0);
}
function pauseWork() {
  if (pendingWork?.running) {
    epoch++;
    analysisController?.abort();
    pendingWork.running = false;
  }
  for (const item of batch) item.el.pause?.();
  VibeAuto.pause();
}
function resumeCreation() {
  if (pendingWork && !pendingWork.running) {
    VibeStudio.activateAudio();
    const work = pendingWork;
    return loadMedia(work.items, work.draft, work);
  }
  if (VibeAuto.session?.paused) return VibeAuto.continue();
  if (VibeAuto.resume()) return;
  if (current && batch.length) return show(current);
  return goHome();
}
function showPausedWork() {
  nav(0, "processing");
  app.innerHTML = `<section class="wrap analysis-view"><h1>Creation paused</h1><p>${pendingWork?.items.length || batch.length} selected file${(pendingWork?.items.length || batch.length) === 1 ? "" : "s"} retained on this device.</p><button id="resumeProcessing" class="primary" onclick="resumeCreation()">${icon("play")} Continue creating</button></section>`;
  draw();
}
function goHome() {
  if ((window.reelEditor && modal.open) || installInfo.open)
    return VibeNavigation.request("home");
  pauseWork();
  return home("", !!batch.length || !!VibeAuto.session || !!pendingWork);
}
function home(error = "", preserve = false) {
  VibeStudio.releaseAudio();
  pendingPlatformMusic = null;
  if (preserve) VibeAuto.suspend();
  else clearMedia();
  nav(0);
  app.innerHTML = `<div class="home-backdrops" aria-hidden="true"><img id="homeBackdrop" class="home-backdrop" alt="" data-active="false"><img id="homeBackdropNext" class="home-backdrop" alt="" data-active="false"></div><section class="wrap upload-workspace inside" aria-labelledby="uploadHeading">
    <div id="homeThemeName" class="home-theme-name" aria-hidden="true"></div>
    <div class="home-reel-stage"><figure class="home-reel home-reel-original"><img id="homeOriginal" width="360" height="640" alt="Original demonstration photo"><figcaption>Original</figcaption></figure><figure class="home-reel home-reel-main"><video id="homeReel" width="360" height="640" muted autoplay loop playsinline preload="none" aria-label="Cinematic demonstration Reel"></video><figcaption>${icon("sparkles")} VibeSync edit</figcaption></figure><figure class="home-reel home-reel-next" aria-hidden="true"><img id="homeNext" width="360" height="640" alt=""><figcaption id="homeNextName"></figcaption></figure></div>
    <h1 id="uploadHeading" translate="no">VibeSync</h1>
    <p class="upload-tagline">You capture the moment. <em>AI creates the magic.</em></p>
    <div class="upload-command"><button class="primary" id="uploadMedia" aria-describedby="uploadNotice" onclick="startUpload(true)">${icon("upload")} Upload Photos &amp; Videos</button><p class="upload-drop">${window.deviceDelivery ? "Camera or gallery. Leave the rest to AI." : "Drop your moments here. Leave the rest to AI."}</p></div>
    <p id="uploadError" class="upload-error" role="status">${reelEscape(error)}</p>
    <small id="uploadNotice">By selecting or dropping media, you confirm you have permission to edit and share it.</small>
    <button id="tryDemo" class="upload-demo" onclick="VibeHome.demo()">${icon("play")} Try a Demo</button>
    ${preserve && (batch.length || pendingWork) ? `<button id="resumeReel" class="soft" onclick="resumeCreation()">${icon("film")} ${VibeAuto.session?.output ? "Return to your Reel" : pendingWork || VibeAuto.session?.paused ? "Resume creation" : "Return to your media"}</button>` : ""}
    <div class="home-utilities"><small class="privacy">${icon("lock-keyhole")} Private, on-device processing</small><div class="home-playback"><canvas id="homeWave" width="100" height="28" aria-hidden="true"></canvas><button id="homeMotion" class="home-motion" type="button" aria-label="Pause background motion" title="Pause background motion">${icon("pause")}</button><button id="homeSound" class="home-sound" type="button" aria-describedby="homeSoundHint" aria-label="Sound off: enable demo sound" aria-pressed="false" title="Enable demo sound">${icon("volume-x")}<span>Sound off</span></button><span id="homeSoundHint" class="sr-only" role="status"></span></div></div><small id="homeStatus" role="status"></small>
  </section>`;
  draw();
  window.VibeHome?.start();
}
function musicHome(error = "") {
  if (
    !error &&
    hasUnsavedWork() &&
    !confirm(
      "Remove the current media and unsaved work? Save or download it first to keep a copy.",
    )
  )
    return;
  clearMedia();
  browseMusic(null, error);
}
function hasUnsavedWork() {
  return (
    VibeAuto.hasUnsaved ||
    !!pendingWork ||
    !!VibeAuto.session?.paused ||
    batch.some((item) => item.unsavedChanges)
  );
}
files.onchange = () => {
  if (page === 0 && !pendingReel) pendingAuto = true;
  if (pendingAuto && files.files.length) setRights(true);
  loadMedia([...files.files]);
};
files.oncancel = () => {
  VibeStudio.releaseAudio();
  pendingPlatformMusic = null;
  pendingReel = false;
  pendingAuto = false;
};
document.ondragover = (e) => {
  if (!Array.from(e.dataTransfer?.types || []).includes("Files")) return;
  e.preventDefault();
  document.querySelector(".inside")?.classList.add("over");
};
document.ondragleave = () =>
  document.querySelector(".inside")?.classList.remove("over");
document.ondrop = (e) => {
  if (!Array.from(e.dataTransfer?.types || []).includes("Files")) return;
  e.preventDefault();
  if (modal.open) return;
  pendingAuto = page === 0;
  pendingPlatformMusic = null;
  if (pendingAuto && e.dataTransfer.files.length) VibeStudio.activateAudio();
  if (pendingAuto && e.dataTransfer.files.length) setRights(true);
  loadMedia([...e.dataTransfer.files]);
};
async function loadMedia(items, draft, continuation = null) {
  if (!items?.length) return;
  if (
    !continuation &&
    hasUnsavedWork() &&
    !confirm(
      "Replace the current unsaved Reel and its versions? Download or save them first to keep a copy.",
    )
  ) {
    files.value = "";
    pendingAuto = pendingReel = false;
    pendingPlatformMusic = null;
    delete window.VibeDemoOptions;
    return;
  }
  globalThis.VibeEnhance?.retry();
  const openEditor = continuation?.openEditor ?? (pendingReel || !!draft);
  const autoCreate = continuation?.autoCreate ?? (pendingAuto && !draft);
  const platformMusic = continuation?.platformMusic ?? pendingPlatformMusic;
  const demoOptions = continuation?.demoOptions || window.VibeDemoOptions || {};
  delete window.VibeDemoOptions;
  pendingPlatformMusic = null;
  const fail = (message) => (autoCreate ? home(message) : musicHome(message));
  pendingReel = false;
  pendingAuto = false;
  clearMedia();
  const work = {
    items,
    draft,
    openEditor,
    autoCreate,
    platformMusic,
    demoOptions,
    analyses: continuation?.analyses || [],
    ids: continuation?.ids || [],
    running: true,
  };
  pendingWork = work;
  nav(autoCreate ? 0 : 1, "processing");
  analysisController = new AbortController();
  const signal = analysisController.signal;
  let token = epoch;
  if (!items.length || items.length > 12) return fail("Choose 1–12 files.");
  if (items.reduce((total, item) => total + (item.size || 0), 0) > 300000000)
    return fail("Keep the combined media selection under 300 MB.");
  try {
    for (const [index, file] of items.entries()) {
      if (token !== epoch) return;
      app.innerHTML = `<section class="wrap analysis-view"><h1>${autoCreate ? "Understanding your moments" : "Analyzing media"}</h1><div id="analysisPreview" class="analysis-frame"></div><p role="status">${index + 1} of ${items.length}</p><progress id="analysisProgress" value="${index}" max="${items.length}" aria-label="Media analyzed"></progress><button class="soft" onclick="VibeNavigation.back()">Cancel</button></section>`;
      draw();
      const sample = typeof file === "string";
      if (
        !sample &&
        (!/^(image\/(jpeg|png|webp|heic|heif)|video\/(mp4|webm|quicktime))$/.test(
          file.type,
        ) ||
          file.size > 1e8)
      )
        return fail("Unsupported file type or file over 100 MB.");
      let video = !sample && file.type.startsWith("video"),
        el = document.createElement(video ? "video" : "img"),
        url = sample
          ? window.VibeAssets?.[file] || file
          : URL.createObjectURL(file);
      const item = {
        el,
        url,
        video,
        file: sample ? null : file,
        name: sample ? file.replace(/\.jpg$/i, "") : file.name,
        id: draft?.media[index]?.id || work.ids[index] || VibeReel.id(),
        captured: sample ? index : file.lastModified,
      };
      batch.push(item);
      work.ids[index] = item.id;
      el.controls = !autoCreate;
      el.playsInline = true;
      if (video) el.setAttribute("aria-label", "Selected video");
      else el.alt = "Selected photo";
      if (autoCreate && video) el.muted = true;
      if (video) el.preload = "auto";
      el.className = "preview";
      await VibeStudio.mediaReady(
        el,
        video ? "loadeddata" : "load",
        () => {
          el.src = url;
        },
        signal,
      );
      if (token !== epoch) return;
      if (!video && Math.max(el.naturalWidth, el.naturalHeight) > 2048) {
        const canvas = document.createElement("canvas");
        const scale = 2048 / Math.max(el.naturalWidth, el.naturalHeight);
        canvas.width = Math.max(1, Math.round(el.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(el.naturalHeight * scale));
        canvas
          .getContext("2d")
          .drawImage(el, 0, 0, canvas.width, canvas.height);
        const proxy = await new Promise((resolve) =>
          canvas.toBlob(resolve, "image/webp", 0.94),
        );
        canvas.width = canvas.height = 1;
        if (token !== epoch) return;
        if (!proxy)
          throw new Error(
            "The image could not be prepared within the memory budget.",
          );
        item.sourceDimensions = {
          width: el.naturalWidth,
          height: el.naturalHeight,
        };
        item.proxyUrl = URL.createObjectURL(proxy);
        el.removeAttribute("src");
        el = document.createElement("img");
        el.alt = "Selected photo";
        el.className = "preview";
        item.el = el;
        await VibeStudio.mediaReady(
          el,
          "load",
          () => {
            el.src = item.proxyUrl;
          },
          signal,
        );
        if (token !== epoch) return;
      }
      if (autoCreate) document.getElementById("analysisPreview").append(el);
      if (video && (!Number.isFinite(el.duration) || !el.duration))
        throw Error();
      const analysis =
        draft?.media[index]?.analysis ||
        work.analyses[index] ||
        (await analyze(el, signal));
      if (token !== epoch) return;
      Object.assign(item, analysis);
      work.analyses[index] = analysis;
      if (token === epoch)
        document.getElementById("analysisProgress").value = index + 1;
    }
    if (token === epoch) {
      work.running = false;
      pendingWork = null;
      if (autoCreate) {
        current = batch[0];
        await VibeAuto.start(batch, {
          platform: VibeAuto.preferences().preferredPlatform() || platform,
          occasion,
          platformSong: platformMusic ?? selectedPlatformSong(),
          silent: platformMusic !== null,
          ...demoOptions,
        });
        return;
      }
      show(batch[0]);
      if (openEditor) await edit(draft?.project, draft?.audioFile);
    }
  } catch (e) {
    if (e.name !== "AbortError") console.warn(e);
    if (token === epoch)
      fail("Could not decode this media. Try a JPEG or H.264 MP4.");
  }
}
function go(n) {
  if (!n) {
    current?.el.pause?.();
    if (pendingWork?.running || VibeAuto.session?.processing) return;
    if (pendingWork || VibeAuto.session?.paused) return showPausedWork();
    if (VibeAuto.resume()) return;
    if (current && batch.length) return show(current);
    return home();
  }
  pauseWork();
  current?.el.pause?.();
  VibeAuto.suspend();
  if (n === 1) return browseMusic();
  if (n === 2) return showProjects();
  if (n === 3) return showCompliance();
  if (n === 4) return showPreferences();
}
function showList(kind) {
  current?.el.pause?.();
  if (VibeAuto.session?.output) VibeAuto.suspend();
  nav(1, kind === "recent" ? "recent" : "saved");
  listKind = kind;
  let ids = kind === "saved" ? saved : recent;
  app.innerHTML = `<div class=wrap id="songList"><h1>${kind === "saved" ? "Saved" : "History"}</h1><p>${kind === "saved" ? "Tracks you’ve liked" : "Recent top matches"} on this device</p>${ids.length ? ids.map((i) => card(tracks[i])).join("") : "<p>No songs here yet.</p>"}<button class=soft onclick="go(1)">Back to Music</button> ${ids.length ? '<button onclick="clearList()">Clear list</button>' : ""}</div>`;
  draw();
}
function clearList() {
  if (listKind === "saved") {
    saved = [];
    removePreference("saved");
  } else {
    recent = [];
    removePreference("recent");
  }
  showList(listKind);
}
function like(i, b) {
  saved = saved.includes(i) ? saved.filter((j) => j !== i) : [i, ...saved];
  setPreference("saved", JSON.stringify(saved));
  if (b.closest("#songList")) showList(listKind);
  else b.querySelector("svg").classList.toggle("saved");
}
function card(t, concise = false) {
  let q = encodeURIComponent(t.title + " " + t.artist + " " + t.album);
  return `<article class=card><div class=track><div style="text-align:left"><strong>${t.title}</strong><small>${t.artist} · ${t.album}</small></div>${t.score ? `<b class=soft style="padding:6px;border-radius:8px">${t.direct || t.adjacent ? "Fit " + t.score : "Found"}</b>` : ""}<button aria-label="Toggle saved" onclick="like(${t.id},this)"><i class="${saved.includes(t.id) ? "saved" : ""}" data-lucide=heart></i></button></div>
 <p>${t.lang} · ${t.genre} · ${t.tags.split(" ").join(" / ")}${concise ? "" : "<br>Copyright-protected metadata only · no recording or export rights granted"}${t.score ? "<br>" + ((t.direct ? "Matches " + current.mood : t.adjacent ? "Related mood · " + t.adjacent : "Catalog search match") + " · " + t.speed + " pace" + (t.speed === current.pace ? " matches your edit" : "") + (t.favorite ? " · Saved artist" : "")) : ""}</p>
 <div class=row>${[
   ["Spotify", "https://open.spotify.com/search/"],
   ["Apple Music", "https://music.apple.com/us/search?term="],
   ["YouTube Music", "https://music.youtube.com/search?q="],
 ]
   .map(
     ([name, url]) =>
       `<a target=_blank rel=noreferrer href="${url + q}">${name} ${icon("arrow-up-right")}</a>`,
   )
   .join("")}</div></article>`;
}
function show(item) {
  nav(1, "match", { media: item.id });
  current?.el.pause?.();
  current = item;
  app.innerHTML = `<div class="wrap wide"><div class=row style="margin-bottom:18px"><button class=soft onclick="musicHome()">${icon("arrow-left")} Remove media</button>${batch.length > 1 ? batch.map((t, i) => `<button class="${t === item ? "active" : ""}" onclick="show(batch[${i}])">${i + 1}</button>`).join("") : ""}</div>
 <div class=grid><section class=card><div id=viewer></div><h2>Visual analysis</h2><p>Scene estimate · ${reelEscape(item.scene)}<br>${reelEscape(item.tone)}</p><details class="analysis-evidence"><summary>Analysis evidence</summary>${(item.evidence || []).map((line) => `<small>${reelEscape(line)}</small>`).join("")}</details>
 <label>Mood <select onchange="current.mood=this.value;current.track=null;current.search='';refresh()">${options(moods, item.mood)}</select></label>
 <label>Occasion (optional)<select aria-label="Occasion" onchange="setOccasion(this.value)">${options(["Not specified", "Family gathering", "Friends", "Romantic", "Wedding", "Birthday", "Festival", "Fitness", "Food", "Pets"], item.occasion || "Not specified")}</select></label>
 <label>Music pace <select aria-label=Pace onchange="current.manualPace=true;current.pace=this.value;current.track=null;refresh()">${options(["Gentle", "Medium", "Fast"], item.pace)}</select></label>
<button class=soft onclick="Object.assign(current,{track:null,mood:current.autoMood,pace:current.autoPace,manualPace:false});show(current)">Restore automatic match</button>
<h2>Background music</h2><small id=why></small>
<select class=full id=bedChoice aria-label="Background music" onchange="current.track=this.selectedIndex;updateBed()">${options(beds.map((b) => b[0] + " · " + b[1]))}</select>
<audio controls preload=none id=listen></audio>
<select aria-label=Platform class=full onchange="platform=this.value;setPreference('platform',platform);caption()">${options(VibeDirector.platforms, platform)}</select>
 <p id=tip></p><button class="primary full" onclick="VibeAuto.start(batch,{platform,occasion:current.occasion,bed:current.track,platformSong:selectedPlatformSong()})">${icon("wand-sparkles")} Create automatically</button><button class="soft full" onclick="edit()">${icon("clapperboard")} Open studio</button>
 <h2>Caption studio</h2><select id=styleChoice aria-label="Caption style" onchange="caption(true)">${options(["Cinematic", "Minimal", "Professional", "Emotional", "Humorous", "Romantic"], item.captionStyle)}</select>
 <input class=full id=place aria-label="Location" placeholder="Location (optional)" value="${reelEscape(item.captionPlace || "")}" oninput="caption(true)"><textarea rows=5 id=copyText aria-label="Caption" oninput="current.captionDraft=this.value;current.unsavedChanges=true"></textarea><button onclick="copyCaption(this)">${icon("copy")} Copy caption</button></section>
 <section><h2 style="margin-top:0">Your soundtrack</h2><form onsubmit="ask(event)"><input id=query aria-label="Music search" placeholder="Title, artist, album, language or mood…" value="${reelEscape(item.queryDraft ?? item.search ?? "")}" oninput="current.queryDraft=this.value"><button class=soft>Ask ${icon("sparkles")}</button></form>
 <div class=row><select aria-label=Language onchange="lang=this.value;refresh()">${options(languages, lang)}</select><select aria-label=Genre onchange="genre=this.value;refresh()">${options(genres, genre)}</select><button onclick="resetFilters()">Reset</button></div>
 <p id=answer style="font-size:14px;margin:10px 0"></p><small style="margin:12px 0">Song scores use mood, pace and saved artists. Language and genre apply to these suggestions only. Open a service to listen. Check availability and add the song in your social app.</small><div id=results></div></section></div></div>`;
  viewer.append(item.el);
  refresh();
}
function resetFilters() {
  lang = languages[0];
  genre = genres[0];
  current.search = "";
  show(current);
}
function setOccasion(value) {
  current.occasion = value;
  current.mood =
    {
      "Family gathering": "Family",
      Friends: "Family",
      Romantic: "Romantic",
      Wedding: "Romantic",
      Birthday: "Party",
      Festival: "Party",
      Fitness: "Energetic",
      Food: "Relaxing",
      Pets: "Relaxing",
    }[value] || current.autoMood;
  current.track = null;
  current.search = "";
  refresh();
}
function refresh() {
  setPreference("language", lang);
  setPreference("genre", genre);
  updateBed();
  let list = rank(
    current.mood,
    lang,
    genre,
    saved,
    current.pace,
    current.search || "",
  );
  if (list.length) {
    let id = list[0].id;
    recent = [id, ...recent.filter((i) => i !== id)].slice(0, 20);
    setPreference("recent", JSON.stringify(recent));
  }
  results.innerHTML =
    list.slice(0, 8).map(card).join("") ||
    "<p>No related songs match these preferences. Reset the filters to explore more songs.</p>";
  caption();
  draw();
}
function ask(e) {
  e.preventDefault();
  let q = query.value
    .toLowerCase()
    .replace(/without lyrics|no lyrics|background music/g, "instrumental")
    .replace("bollywood", "hindi")
    .replace(/\b(old|evergreen)\b/g, "classic")
    .replace(/road trip|adventure/, "travel")
    .replace(/friends\w*/, "family")
    .replace("sunset", "dreamy");
  let match = (a) => a.find((s) => q.includes(s.toLowerCase()));
  let l = match(languages),
    g = match(genres),
    m = match(moods);
  lang = l || lang;
  genre = g || genre;
  if (m) current.track = null;
  current.mood = m || current.mood;
  current.search = searchTracks(q).length ? q : "";
  show(current);
  answer.textContent =
    (q.includes("trend") ? "Live trends unavailable. " : "") +
    (current.search
      ? "Catalog matches · " + query.value
      : l || g || m
        ? "Showing " + [current.mood, lang, genre].join(" · ")
        : "Try naming a mood, language or genre.");
}
function caption(reset = false) {
  current.captionStyle = styleChoice.value;
  current.captionPlace = place.value;
  if (reset) {
    delete current.captionDraft;
    current.unsavedChanges = true;
  }
  let m = current.mood,
    d = current.video
      ? Math.min(60, Math.ceil(current.el.duration))
      : platform.includes("Story")
        ? 10
        : 15;
  tip.textContent =
    (platform.endsWith("Post") ? "4:5" : "9:16") +
    " suggested · " +
    d +
    "s edit · Try a " +
    Math.min(5, d) +
    "s opening hook.";
  let line = {
    Travel: "The road keeps calling",
    Dreamy: "Somewhere between sleep and sunlight",
    Energetic: "Turn the volume up",
    Peaceful: "A little room to breathe",
    Family: "Together is my favorite place",
    Romantic: "Just us",
    Cinematic: "One frame, a thousand stories",
    Party: "One more dance",
    Classic: "Never out of style",
    Relaxing: "Taking it slow",
    Emotional: "Wish I could keep this moment",
  }[m];
  copyText.value =
    current.captionDraft ??
    [
      line + ".",
      "Just this.",
      m + " moments from the latest shoot.",
      "Keeping this one close. " + line + ".",
      "My camera roll called. It wants more of this.",
      "With you, even time slows down.",
    ][styleChoice.selectedIndex] +
      (place.value ? " 📍 " + place.value : "") +
      "\n\n#" +
      m +
      " #" +
      current.tone.split(" · ")[0].replace(" ", "") +
      " #" +
      platform.replaceAll(" ", "");
}
async function copyCaption(b) {
  try {
    await navigator.clipboard.writeText(copyText.value);
    b.textContent = "Copied";
  } catch {
    copyText.select();
    b.textContent = "Select and copy";
  }
}
function renderRoute(route) {
  current?.el.pause?.();
  VibeAuto.suspend();
  if (route.view === "music") return browseMusic(route);
  if (route.view === "projects") return showProjects();
  if (route.view === "preferences") return showPreferences();
  if (route.view === "compliance") return showCompliance();
  if (route.view === "saved" || route.view === "recent")
    return showList(route.view);
  if (route.view === "studio" && window.VibeEditor?.resume(route.project))
    return;
  if (route.view === "reel" && VibeAuto.resume(route.version)) return;
  if (route.view === "processing" && (pendingWork || VibeAuto.session?.paused))
    return showPausedWork();
  if (route.view === "match" && batch.some((item) => item.id === route.media))
    return show(batch.find((item) => item.id === route.media));
  if (route.view !== "home") {
    VibeNavigation.update({ view: "home" });
    return home(
      "That view is no longer available in this session. Open a saved project or continue your current work.",
      true,
    );
  }
  return goHome();
}
VibeNavigation.init(
  (route) => {
    renderRoute(route);
    if (route.dialog === "credits") VibeHome.credits();
    if (route.dialog === "install") {
      if (typeof installHelp === "function") installHelp();
      else
        addEventListener(
          "DOMContentLoaded",
          () => {
            if (VibeNavigation.current.dialog === "install") installHelp();
          },
          { once: true },
        );
    }
  },
  (next, fromHistory) => {
    if (
      fromHistory ||
      next.dialog ||
      !["processing", "reel", "match", "studio"].includes(next.view)
    )
      pauseWork();
  },
  async (next) => {
    if (installInfo.open) {
      const closed = new Promise((resolve) =>
        installInfo.addEventListener("close", resolve, { once: true }),
      );
      installInfo.close();
      await closed;
    }
    if (
      window.reelEditor &&
      modal.open &&
      (next.view !== "studio" || next.project !== reelEditor.project.id)
    )
      return reelEditor.close();
    return true;
  },
);
addEventListener("beforeunload", (event) => {
  if (hasUnsavedWork() || VibeAuto.session?.processing) {
    event.preventDefault();
    event.returnValue = "";
  }
});

function updateBed() {
  const i = background(current);
  bedChoice.selectedIndex = i;
  const musicPath = "music/" + i + ".mp3";
  listen.src = window.VibeAssets?.[musicPath] || musicPath;
  why.textContent =
    (current.track != null ? "Your selection" : "Automatic selection") +
    " · " +
    beds[i][2] +
    " instrumental. " +
    (current.mood === current.autoMood
      ? "Suggested from " +
        (current.scene === "Uncertain" ? "lighting and color" : current.scene) +
        " · " +
        current.tone
      : "Mood override · " + current.mood) +
    "." +
    (current.manualPace ? " Your pace override takes priority." : "") +
    (current.occasion && current.occasion !== "Not specified"
      ? ` ${current.occasion} is your selected occasion, not a relationship inferred from the image.`
      : "");
}
