(function (root) {
  "use strict";
  const scenes = [
    {
      id: "romantic",
      label: "Romantic",
      style: "romantic",
      accent: "#f5a7b8",
      highlight: "#ffe4d9",
      bed: 1,
      original: "home/romantic-portrait.jpg",
    },
    {
      id: "adventure",
      label: "Adventure",
      style: "adventure",
      accent: "#8bdfcb",
      highlight: "#d8f0a3",
      bed: 14,
    },
    {
      id: "energetic",
      label: "Energetic",
      style: "energetic",
      accent: "#f08ed8",
      highlight: "#95dff8",
      bed: 11,
    },
    {
      id: "cinematic",
      label: "Cinematic",
      style: "cinematic",
      accent: "#edbd7d",
      highlight: "#fff0ca",
      bed: 17,
    },
    {
      id: "emotional",
      label: "Memories",
      style: "emotional",
      accent: "#b8c8f6",
      highlight: "#eee1ed",
      bed: 18,
    },
    {
      id: "celebration",
      label: "Celebration",
      style: "festival",
      accent: "#f9ad90",
      highlight: "#f8dfa1",
      bed: 19,
    },
    {
      id: "dreamy",
      label: "Dreamy",
      style: "golden-hour",
      accent: "#ecc2e8",
      highlight: "#ffe1ca",
      bed: 8,
    },
    {
      id: "journey",
      label: "Cinematic",
      style: "cinematic",
      accent: "#edbd7d",
      highlight: "#fff0ca",
      bed: 17,
    },
    {
      id: "ride",
      label: "Adventure",
      style: "adventure",
      accent: "#8bdfcb",
      highlight: "#d8f0a3",
      bed: 2,
    },
    {
      id: "waterfall",
      label: "Dreamy",
      style: "peaceful",
      accent: "#b8dce2",
      highlight: "#e4ecdf",
      bed: 15,
    },
    {
      id: "portrait",
      label: "Romantic",
      style: "golden-hour",
      accent: "#f5a7b8",
      highlight: "#ffe4d9",
      bed: 16,
    },
    {
      id: "friends",
      label: "Memories",
      style: "friendship",
      accent: "#b8c8f6",
      highlight: "#eee1ed",
      bed: 9,
    },
  ];
  let active = null;
  const asset = (name) => root.VibeAssets?.[name] || name;
  const imageFor = (theme, compact = false) =>
    asset(`home/${theme.id}${compact ? "-small" : ""}.jpg`);
  function silence(state) {
    state.audioGeneration++;
    state.sound?.stop();
    state.sound?.disconnect();
    state.sound = null;
    state.audioReady = false;
    state.level = 0;
    cancelAnimationFrame(state.waveFrame);
    state.wave
      ?.getContext("2d")
      .clearRect(0, 0, state.wave.width, state.wave.height);
    state.context?.suspend().catch(() => {});
  }
  function stop() {
    if (active) {
      const state = active;
      active = null;
      clearTimeout(state.timer);
      state.events.abort();
      silence(state);
      state.context?.close().catch(() => {});
      state.video.pause();
      state.video.removeAttribute("src");
      state.video.load();
    }
    document.body.classList.remove("cinematic-home");
    document.querySelector('meta[name="theme-color"]').content =
      document.body.classList.contains("dark") ? "#171d1b" : "#f6f8f7";
  }
  function waveform(state) {
    if (active !== state || !state.sound || document.hidden || state.reduced)
      return;
    const canvas = document.getElementById("homeWave");
    const graphics = canvas.getContext("2d");
    const values = new Uint8Array(state.analyser.frequencyBinCount);
    state.analyser.getByteFrequencyData(values);
    state.level = Math.max(...values);
    graphics.clearRect(0, 0, canvas.width, canvas.height);
    graphics.fillStyle = scenes[state.index].highlight;
    for (let index = 0; index < 20; index++) {
      const height = Math.max(2, (values[index * 3] / 255) * 24);
      graphics.fillRect(index * 5, (28 - height) / 2, 3, height);
    }
    state.waveFrame = requestAnimationFrame(() => waveform(state));
  }
  async function playSound(state) {
    silence(state);
    if (
      !state.soundWanted ||
      state.paused ||
      document.hidden ||
      active !== state
    )
      return;
    const generation = state.audioGeneration;
    try {
      let timer;
      try {
        await Promise.race([
          state.context.resume(),
          new Promise((_, reject) => {
            timer = setTimeout(
              () => reject(new Error("Sound preview unavailable.")),
              5000,
            );
          }),
        ]);
      } finally {
        clearTimeout(timer);
      }
      const theme = scenes[state.index];
      const response = await fetch(asset(`music/${theme.bed}.mp3`), {
        signal: state.events.signal,
      });
      if (!response.ok) throw new Error("Sound preview unavailable.");
      const bytes = await response.arrayBuffer();
      await VibeStudio.verifyMusic(theme.bed, bytes);
      const buffer = await state.context.decodeAudioData(bytes);
      if (
        active !== state ||
        generation !== state.audioGeneration ||
        !state.soundWanted
      )
        return;
      const sound = state.context.createBufferSource();
      sound.buffer = buffer;
      sound.loop = true;
      sound.loopStart = 0;
      sound.loopEnd = Math.min(6, buffer.duration);
      sound.connect(state.gain);
      sound.start(0, state.video.currentTime % sound.loopEnd);
      state.sound = sound;
      state.audioReady = true;
      document.getElementById("homeSoundHint").textContent = "";
      waveform(state);
    } catch (error) {
      if (active !== state || error.name === "AbortError") return;
      state.soundWanted = false;
      document.getElementById("homeStatus").textContent =
        "Sound preview unavailable. Your upload is unaffected.";
      controls(state);
    }
  }
  function controls(state) {
    if (active !== state) return;
    const paused = state.reduced || state.paused || document.hidden;
    state.video.autoplay = !paused && !state.compact.matches;
    document.body.dataset.homeMotion = paused ? "paused" : "playing";
    const button = document.getElementById("homeMotion");
    button.disabled = state.reduced;
    button.setAttribute(
      "aria-label",
      state.paused ? "Resume background motion" : "Pause background motion",
    );
    button.title = state.reduced
      ? "Reduced motion enabled"
      : button.getAttribute("aria-label");
    const motionIcon = state.paused ? "play" : "pause";
    if (button.dataset.icon !== motionIcon) {
      button.innerHTML = icon(motionIcon);
      button.dataset.icon = motionIcon;
    }
    const sound = document.getElementById("homeSound");
    sound.setAttribute("aria-pressed", String(state.soundWanted));
    sound.setAttribute(
      "aria-label",
      state.soundWanted
        ? "Sound on: mute demo sound"
        : "Sound off: enable demo sound",
    );
    sound.title = sound.getAttribute("aria-label");
    const soundIcon = state.soundWanted ? "volume-2" : "volume-x";
    if (sound.dataset.icon !== soundIcon) {
      sound.innerHTML =
        icon(soundIcon) +
        `<span>Sound ${state.soundWanted ? "on" : "off"}</span>`;
      sound.dataset.icon = soundIcon;
    }
    document.getElementById("homeSoundHint").textContent =
      state.soundWanted && !state.audioReady ? "Loading sound..." : "";
    draw();
    clearTimeout(state.timer);
    if (!paused) state.timer = setTimeout(() => advance(), 11000);
    if (paused || state.compact.matches) state.video.pause();
    else if (state.video.src) state.video.play().catch(() => {});
    if (paused) silence(state);
  }
  async function showScene(state, index) {
    if (active !== state || state.loading) return;
    state.loading = true;
    const theme = scenes[index];
    const compact = innerWidth < 800 || state.reduced;
    const image = new Image();
    image.src = imageFor(theme, compact);
    try {
      await image.decode();
      if (active !== state) return;
      if (
        index !== state.index &&
        (document.hidden || state.paused || state.reduced)
      )
        return;
      const layer = document.getElementById(
        state.layer ? "homeBackdrop" : "homeBackdropNext",
      );
      layer.src = image.src;
      layer.dataset.active = "true";
      document.getElementById(
        state.layer ? "homeBackdropNext" : "homeBackdrop",
      ).dataset.active = "false";
      state.layer = !state.layer;
      state.index = index;
      document.body.dataset.homeTheme = theme.id;
      document.body.style.setProperty("--home-accent", theme.accent);
      document.body.style.setProperty("--home-highlight", theme.highlight);
      document.getElementById("homeThemeName").textContent = theme.label;
      document.getElementById("homeOriginal").src = theme.original
        ? asset(theme.original)
        : imageFor(theme, true);
      const next = scenes[(index + 1) % scenes.length];
      document.getElementById("homeNext").src = imageFor(next, true);
      document.getElementById("homeNextName").textContent = next.label;
      state.video.poster = theme.original
        ? asset(theme.original)
        : imageFor(theme, true);
      if (!state.reduced && !state.compact.matches) {
        state.video.src = asset(`home/${theme.id}.mp4`);
        state.video.muted = true;
        state.video.load();
      }
      if (state.soundWanted) playSound(state);
      controls(state);
    } catch {
      if (active === state)
        document.getElementById("homeStatus").textContent =
          "Preview unavailable. You can still upload your moments.";
    } finally {
      state.loading = false;
      if (
        active === state &&
        !state.timer &&
        !state.paused &&
        !state.reduced &&
        !document.hidden
      )
        state.timer = setTimeout(() => advance(), 11000);
    }
  }
  function start() {
    stop();
    if (root.VibeHomeBuild) return;
    if (!document.getElementById("homeBackdrop")) return;
    const state = {
      index: 0,
      paused: false,
      reduced:
        matchMedia("(prefers-reduced-motion: reduce)").matches ||
        !!navigator.connection?.saveData ||
        (navigator.deviceMemory > 0 && navigator.deviceMemory <= 2),
      motionQuery: matchMedia("(prefers-reduced-motion: reduce)"),
      economy:
        !!navigator.connection?.saveData ||
        (navigator.deviceMemory > 0 && navigator.deviceMemory <= 2),
      events: new AbortController(),
      timer: null,
      video: document.getElementById("homeReel"),
      wave: document.getElementById("homeWave"),
      compact: matchMedia("(max-height: 560px) and (orientation: landscape)"),
      audioGeneration: 0,
      soundWanted: false,
      layer: false,
      loading: false,
    };
    active = state;
    document.body.classList.add("cinematic-home");
    document.querySelector('meta[name="theme-color"]').content = "#181319";
    state.video.addEventListener(
      "canplay",
      () => {
        if (
          active === state &&
          !state.reduced &&
          !state.paused &&
          !document.hidden &&
          !state.compact.matches
        )
          state.video.play().catch(() => {});
      },
      { signal: state.events.signal },
    );
    document.getElementById("homeMotion").onclick = () => {
      state.paused = !state.paused;
      controls(state);
      if (!state.paused && state.soundWanted) playSound(state);
    };
    document.getElementById("homeSound").onclick = () => {
      state.soundWanted = !state.soundWanted;
      document.getElementById("homeStatus").textContent = "";
      if (state.soundWanted && !state.context) {
        state.context = new (root.AudioContext || root.webkitAudioContext)();
        state.gain = state.context.createGain();
        state.gain.gain.value = 0.28;
        state.analyser = state.context.createAnalyser();
        state.analyser.fftSize = 256;
        state.gain.connect(state.analyser).connect(state.context.destination);
      }
      controls(state);
      if (state.soundWanted) {
        state.context.resume().catch(() => {});
        playSound(state);
      } else silence(state);
    };
    document.addEventListener(
      "visibilitychange",
      () => {
        controls(state);
        if (!document.hidden && state.soundWanted) playSound(state);
      },
      { signal: state.events.signal },
    );
    state.motionQuery.addEventListener(
      "change",
      () => {
        state.reduced = state.motionQuery.matches || state.economy;
        if (state.reduced) {
          state.video.pause();
          state.video.removeAttribute("src");
          state.video.load();
        } else showScene(state, state.index);
        controls(state);
        if (state.soundWanted) playSound(state);
      },
      { signal: state.events.signal },
    );
    state.compact.addEventListener(
      "change",
      () => {
        if (!state.compact.matches && !state.reduced && !state.video.src)
          showScene(state, state.index);
        else controls(state);
      },
      { signal: state.events.signal },
    );
    const learned = VibeAuto.preferences().summary().styles[0];
    const index = Math.max(
      0,
      scenes.findIndex((theme) => theme.style === learned),
    );
    controls(state);
    showScene(state, index);
  }
  function advance() {
    if (
      !active ||
      active.loading ||
      active.reduced ||
      active.paused ||
      document.hidden
    )
      return false;
    clearTimeout(active.timer);
    active.timer = null;
    showScene(active, (active.index + 1) % scenes.length);
    return true;
  }
  function demo() {
    const theme = scenes[active?.index || 0];
    root.VibeDemoOptions = {
      style: theme.style,
      bed: theme.bed,
      demo: true,
      demoSound: !!active?.soundWanted,
    };
    VibeStudio.activateAudio();
    pendingAuto = true;
    setRights(true);
    loadMedia([theme.original || `home/${theme.id}.jpg`]);
  }
  async function credits() {
    VibeNavigation.openDialog("credits");
    const state = active;
    const paused = state?.paused;
    if (state) {
      state.paused = true;
      controls(state);
    }
    VibeAuto.suspend();
    document.getElementById("appMenu").open = false;
    const dialog = document.getElementById("installInfo");
    dialog.classList.add("home-credits");
    dialog.setAttribute("aria-labelledby", "homeCreditsTitle");
    dialog.innerHTML = `<div class="dialog-navigation"><button id="homeCreditsClose" class="header-back">${icon("arrow-left")} Back</button><a href="#view=home" onclick="goHome(); return false" aria-label="VibeSync home">VibeSync</a></div><h2 id="homeCreditsTitle">Visual credits</h2><div id="homeCreditsBody" role="status">Loading credits...</div>`;
    document.getElementById("homeCreditsClose").onclick = () =>
      VibeNavigation.back();
    dialog.addEventListener(
      "close",
      () => {
        dialog.classList.remove("home-credits");
        dialog.removeAttribute("aria-labelledby");
        if (active === state && state) {
          state.paused = paused;
          controls(state);
          if (state.soundWanted) playSound(state);
        }
      },
      { once: true },
    );
    dialog.showModal();
    try {
      const rights =
        root.VibeHomeRights ||
        (await fetch("home/rights.json").then((response) => {
          if (!response.ok) throw new Error();
          return response.json();
        }));
      if (!dialog.open || !document.getElementById("homeCreditsBody")) return;
      document.getElementById("homeCreditsBody").innerHTML =
        `<p>Licensed photographs and VibeSync-rendered demonstrations. People and places shown do not endorse this application.</p><ul>${rights.photos.map((photo) => `<li><strong>${reelEscape(scenes.find((theme) => theme.id === photo.id)?.label || photo.id)}</strong><a href="${reelEscape(photo.source)}" target="_blank" rel="noreferrer">Photo source</a><a href="${reelEscape(photo.licenseUrl)}" target="_blank" rel="noreferrer">${reelEscape(photo.license)}</a></li>`).join("")}</ul>`;
    } catch {
      const body = document.getElementById("homeCreditsBody");
      if (body)
        body.textContent =
          "Credits are unavailable. License records are included with the application.";
    }
  }
  root.VibeHome = {
    start,
    stop,
    advance,
    demo,
    credits,
    get state() {
      return active
        ? {
            theme: scenes[active.index].id,
            reduced: active.reduced,
            paused: active.paused,
            sound: active.soundWanted,
            loading: active.loading,
            audioPlaying: !!active.sound,
            level: active.level || 0,
          }
        : null;
    },
    scenes,
  };
})(globalThis);
