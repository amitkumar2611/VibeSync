const icon = (n) => '<i aria-hidden="true" data-lucide="' + n + '"></i>',
  draw = () => lucide.createIcons();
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
    ? "#161320"
    : "#faf9ff";
}
let saved = trackPreference("saved"),
  recent = trackPreference("recent").slice(0, 20),
  batch = [],
  current,
  analysisController,
  epoch = 0,
  page = 0,
  pendingReel = false,
  lang = languages.find((v) => v === getPreference("language")) || languages[0],
  genre = genres.find((v) => v === getPreference("genre")) || genres[0],
  platform = "Instagram Reel";
const options = (items, v) =>
  items
    .map((x) => `<option ${v === x ? "selected" : ""}>${x}</option>`)
    .join("");
if (getPreference("dark") === "true") {
  document.body.classList.add("dark");
  document.documentElement.style.colorScheme = "dark";
  document.querySelector('meta[name="theme-color"]').content = "#161320";
}
function nav(n) {
  page = n;
  document
    .querySelectorAll("nav button")
    .forEach((b, i) => b.classList.toggle("active", i === n));
}
function clearMedia() {
  epoch++;
  analysisController?.abort();
  for (let item of batch) {
    item.el.pause?.();
    item.el.removeAttribute("src");
    if (item.video) item.el.load();
    if (item.file) URL.revokeObjectURL(item.url);
  }
  batch = [];
  current = null;
  files.value = "";
}
function home(error = "") {
  clearMedia();
  nav(0);
  let bars = Array.from(
    { length: 40 },
    (_, i) =>
      `<i style="height:${8 + Math.sin(i * 0.08) ** 2 * (22 + 130 * Math.sin(i * 0.32) ** 4 + 42 * Math.cos(i * 1.2) ** 2)}px"></i>`,
  ).join("");
  app.innerHTML = `<h1>Every moment deserves<br><em>a soundtrack.</em></h1>
 <div class=wrap><div class=wave>${bars}</div><div class="wave r">${bars}</div>
 <div class=drop><div class=inside onclick="pendingReel=false;files.click()">
 <div class=art><img src=Peaks.jpg alt=""><span class=tile>${icon("music-2")}</span><img src=Beach.jpg alt=""></div>
 <h2>${window.deviceDelivery ? "Choose photos or videos" : "Drop your photos or videos here"}</h2><div class=muted>${reelEscape(error || "Select one or multiple files to get started")}</div>
 <button class=primary>${icon("upload")} Upload media</button><small>JPG, PNG, WebP, MP4, MOV, WebM · Up to 100 MB each</small></div></div>
 <small class=privacy>${icon("lock-keyhole")} Your media stays private and is processed on this device.</small><div class="home-actions"><button class="primary" onclick="createReel()">${icon("clapperboard")} Create Reel</button><button class="soft" onclick="pendingReel=false;files.click()">${icon("music-2")} Find music</button></div>
 <h2 class=section>Try a sample</h2><div class=examples>${["Sunset", "Peaks", "Live", "City"].map((x, i) => `<button class=example style="--pic:url(${x}.jpg)" onclick="loadMedia(['${x}.jpg'])">${["Golden hour", "Adventure", "Live music", "City life"][i]} ${icon("arrow-up-right")}</button>`).join("")}</div><div class="recent-heading"><h2>Recent projects</h2><button onclick="go(3)">View all ${icon("arrow-right")}</button></div><div id="recentProjects" class="project-list"></div></div>`;
  draw();
  renderProjects(document.getElementById("recentProjects"), true);
}
files.onchange = () => loadMedia([...files.files]);
files.oncancel = () => {
  pendingReel = false;
};
document.ondragover = (e) => {
  e.preventDefault();
  document.querySelector(".inside")?.classList.add("over");
};
document.ondragleave = () =>
  document.querySelector(".inside")?.classList.remove("over");
document.ondrop = (e) => {
  e.preventDefault();
  if (modal.open) return;
  loadMedia([...e.dataTransfer.files]);
};
async function loadMedia(items, draft) {
  const openEditor = pendingReel || !!draft;
  pendingReel = false;
  clearMedia();
  nav(0);
  analysisController = new AbortController();
  const signal = analysisController.signal;
  let token = epoch;
  if (!items.length || items.length > 12) return home("Choose 1–12 files.");
  if (items.reduce((total, item) => total + (item.size || 0), 0) > 300000000)
    return home("Keep the combined media selection under 300 MB.");
  try {
    for (const [index, file] of items.entries()) {
      if (token !== epoch) return;
      app.innerHTML = `<h2>Analyzing media · ${batch.length + 1} of ${items.length}</h2><p>Checking the scene, light and color…</p><button class=soft onclick="home()">Cancel</button>`;
      const sample = typeof file === "string";
      if (
        !sample &&
        (!/^(image\/(jpeg|png|webp|heic|heif)|video\/(mp4|webm|quicktime))$/.test(
          file.type,
        ) ||
          file.size > 1e8)
      )
        return home("Unsupported file type or file over 100 MB.");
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
        id: draft?.media[index]?.id || VibeReel.id(),
      };
      batch.push(item);
      el.controls = true;
      el.playsInline = true;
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
      if (video && (!Number.isFinite(el.duration) || !el.duration))
        throw Error();
      Object.assign(
        item,
        draft?.media[index]?.analysis || (await analyze(el, signal)),
      );
    }
    if (token === epoch) {
      show(batch[0]);
      if (openEditor) await edit(draft?.project, draft?.audioFile);
    }
  } catch (e) {
    if (e.name !== "AbortError") console.warn(e);
    if (token === epoch)
      home("Could not decode this media. Try a JPEG or H.264 MP4.");
  }
}
function go(n) {
  if (!n) return current ? show(current) : home();
  if (batch.length && !current) clearMedia();
  current?.el.pause?.();
  if (n === 3) return showProjects();
  nav(n);
  let ids = n === 1 ? saved : recent;
  app.innerHTML = `<div class=wrap><h1>${n === 1 ? "Saved" : "History"}</h1><p>${n === 1 ? "Tracks you’ve liked" : "Recent top matches"} on this device</p>${ids.length ? ids.map((i) => card(tracks[i])).join("") : "<p>No songs here yet.</p>"}<button class=soft onclick="go(0)">Back to Discover</button> ${ids.length ? '<button onclick="clearList()">Clear list</button>' : ""}</div>`;
  draw();
}
function clearList() {
  if (page === 1) {
    saved = [];
    removePreference("saved");
  } else {
    recent = [];
    removePreference("recent");
  }
  go(page);
}
function like(i, b) {
  saved = saved.includes(i) ? saved.filter((j) => j !== i) : [i, ...saved];
  setPreference("saved", JSON.stringify(saved));
  if (page === 1) go(page);
  else b.querySelector("svg").classList.toggle("saved");
}
function card(t) {
  let q = encodeURIComponent(t.title + " " + t.artist + " " + t.album);
  return `<article class=card><div class=track><div style="text-align:left"><strong>${t.title}</strong><small>${t.artist} · ${t.album}</small></div>${t.score ? `<b class=soft style="padding:6px;border-radius:8px">${t.direct || t.adjacent ? "Fit " + t.score : "Found"}</b>` : ""}<button aria-label="Toggle saved" onclick="like(${t.id},this)"><i class="${saved.includes(t.id) ? "saved" : ""}" data-lucide=heart></i></button></div>
 <p>${t.lang} · ${t.genre} · ${t.tags.split(" ").join(" / ")}${t.score ? "<br>" + ((t.direct ? "Matches " + current.mood : t.adjacent ? "Related mood · " + t.adjacent : "Catalog search match") + " · " + t.speed + " pace" + (t.speed === current.pace ? " matches your edit" : "") + (t.favorite ? " · Saved artist" : "")) : ""}</p>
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
  nav(0);
  current?.el.pause?.();
  current = item;
  app.innerHTML = `<div class="wrap wide"><div class=row style="margin-bottom:18px"><button class=soft onclick="home()">${icon("arrow-left")} Remove media</button>${batch.length > 1 ? batch.map((t, i) => `<button class="${t === item ? "active" : ""}" onclick="show(batch[${i}])">${i + 1}</button>`).join("") : ""}</div>
 <div class=grid><section class=card><div id=viewer></div><h2>Visual analysis</h2><p>Scene estimate · ${reelEscape(item.scene)}<br>${reelEscape(item.tone)}</p><details class="analysis-evidence"><summary>Analysis evidence</summary>${(item.evidence || []).map((line) => `<small>${reelEscape(line)}</small>`).join("")}</details>
 <label>Mood <select onchange="current.mood=this.value;current.track=null;current.search='';refresh()">${options(moods, item.mood)}</select></label>
 <label>Occasion (optional)<select aria-label="Occasion" onchange="setOccasion(this.value)">${options(["Not specified", "Family gathering", "Friends", "Romantic", "Wedding", "Birthday", "Festival", "Fitness", "Food", "Pets"], item.occasion || "Not specified")}</select></label>
 <label>Music pace <select aria-label=Pace onchange="current.manualPace=true;current.pace=this.value;current.track=null;refresh()">${options(["Gentle", "Medium", "Fast"], item.pace)}</select></label>
<button class=soft onclick="Object.assign(current,{track:null,mood:current.autoMood,pace:current.autoPace,manualPace:false});show(current)">Restore automatic match</button>
<h2>Background music</h2><small id=why></small>
<select class=full id=bedChoice aria-label="Background music" onchange="current.track=this.selectedIndex;updateBed()">${options(beds.map((b) => b[0] + " · " + b[1]))}</select>
<audio controls preload=none id=listen></audio>
<select aria-label=Platform class=full onchange="platform=this.value;caption()">${options(["Instagram Reel", "Instagram Story", "Instagram Post", "Facebook Reel", "Facebook Story", "WhatsApp Status", "YouTube Shorts", "Snapchat", "TikTok"], platform)}</select>
 <p id=tip></p><button class="primary full" onclick="edit()">${icon("clapperboard")} Create Reel</button>
 <h2>Caption studio</h2><select id=styleChoice aria-label="Caption style" onchange="caption()">${options(["Cinematic", "Minimal", "Professional", "Emotional", "Humorous", "Romantic"])}</select>
 <input class=full id=place aria-label="Location" placeholder="Location (optional)" oninput="caption()"><textarea rows=5 id=copyText aria-label="Caption"></textarea><button onclick="copyCaption(this)">${icon("copy")} Copy caption</button></section>
 <section><h2 style="margin-top:0">Your soundtrack</h2><form onsubmit="ask(event)"><input id=query aria-label="Music search" placeholder="Title, artist, album, language or mood…" value="${reelEscape(item.search || "")}"><button class=soft>Ask ${icon("sparkles")}</button></form>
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
      Pets: "Family",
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
function caption() {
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
home();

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
