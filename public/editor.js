// A recorder may report a nonempty file even if the canvas encoder never started.
async function hasPicture(url) {
  const probe = document.createElement("video");
  probe.muted = true;
  probe.playsInline = true;
  probe.preload = "metadata";
  try {
    return await new Promise((resolve) => {
      const timeout = setTimeout(() => resolve(false), 8000);
      const done = (ok) => {
        clearTimeout(timeout);
        resolve(ok);
      };
      probe.onloadedmetadata = () =>
        done(probe.videoWidth > 0 && probe.videoHeight > 0);
      probe.onerror = () => done(false);
      probe.src = url;
    });
  } finally {
    probe.removeAttribute("src");
    probe.load();
  }
}

function edit() {
  current.el.pause?.();
  listen.pause();
  const chosen = background(current);
  const mime = [
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/mp4",
    "video/webm",
  ].find((t) => window.MediaRecorder?.isTypeSupported(t));
  const mp4 = mime?.startsWith("video/mp4");
  let generation = 0,
    exported;
  let ctx = new AudioContext(),
    audio,
    source,
    rec,
    frame,
    link,
    stream;
  let video = current.video ? current.el : null,
    photos = video ? [] : batch.filter((x) => !x.video).map((x) => x.el);
  modal.innerHTML = `<button style="float:right" onclick="modal.close()">Close</button><h2>Sync your audio</h2>
 <canvas id=screenMix width=540 height=${platform.endsWith("Post") ? 675 : 960}></canvas>
 <small>${video ? "Current video · original sound muted" : "All photos · " + photos.length + " frame(s)"} · Center crop</small>
 <label><input type=checkbox id=rights> I own or have permission to edit and export this audio and media.</label>
 <small>Selected instrumental · ${beds[chosen][0]} · or upload your own</small>
 <input id=sound type=file accept="audio/*" disabled><small id=note>Loading selected track…</small>
 <fieldset disabled style="border:0;padding:0" id=controls>
 <label>Start <output id=pos>0</output>s <input class=full type=range id=offset step=.1 value=0></label>
 <div class=row>Length (s) <input id=seconds type=number min=1 max=60 value=15 style="width:76px"> Volume <input id=gainMix type=range value=75></div>
 <label><input type=checkbox id=fade checked> Fade in and out</label>
 <button class=soft id=playMix>Preview</button> <button class=primary id=renderMix>Export ${window.deviceDelivery ? "video" : mp4 ? "MP4" : "WebM"}</button></fieldset><div id=delivery hidden><a id=downloadMix>Download edit</a><button class=soft id=shareMix>Share video</button><button onclick="copyCaption(this)">Copy caption</button>
 <p id=shareStatus></p><small id=instructions></small>
 <div class=row>${["Instagram", "Facebook", "WhatsApp Status"].map((n) => `<button class=soft onclick="shareEdit('${n}')">${n}</button>`).join("")}</div></div>`;
  modal.showModal();
  if (!mime || !screenMix.captureStream) {
    renderMix.disabled = true;
    renderMix.textContent = "Export unavailable in this browser";
  }
  const target = platform.startsWith("Instagram")
    ? "Instagram"
    : platform.startsWith("Facebook")
      ? "Facebook"
      : platform;
  function guide(name) {
    instructions.textContent =
      {
        Instagram:
          "Instagram · Select Instagram in Share or open Create → Reel, Story or Post and choose the saved video.",
        Facebook:
          "Facebook · Select Facebook in Share or open Create Reel or Story and choose the saved video.",
        "WhatsApp Status":
          "WhatsApp · Choose My Status if offered, or open Updates → Add status and choose the saved video on your phone.",
      }[name] || "Select your app or upload the downloaded video.";
    instructions.textContent +=
      " Review the audience before posting." +
      (mp4 || window.deviceDelivery
        ? ""
        : " If WebM is rejected, convert to MP4 using the README.");
  }
  window.shareEdit = async (name) => {
    guide(name);
    if (!exported) return;
    if (window.deviceDelivery) return delivery.shareVideo?.();
    let data = { files: [exported] };
    try {
      if (!navigator.canShare?.(data) || !navigator.share) throw Error();
      await navigator.share(data);
      shareStatus.textContent =
        "Share sheet closed. Check your app to confirm posting.";
    } catch (e) {
      shareStatus.textContent =
        e.name === "AbortError"
          ? "Sharing cancelled."
          : "File sharing unavailable. Use the downloaded video.";
    }
  };
  shareMix.onclick = () => shareEdit(target);
  modal.oninput = () => {
    delivery.hidden = true;
    exported = null;
  };
  let c = screenMix,
    g = c.getContext("2d"),
    w = c.width,
    h = c.height,
    original = video?.muted;
  function paint(el, z = 1) {
    let iw = el.videoWidth || el.naturalWidth,
      ih = el.videoHeight || el.naturalHeight,
      k = Math.max(w / iw, h / ih) * z;
    g.drawImage(el, (w - iw * k) / 2, (h - ih * k) / 2, iw * k, ih * k);
  }
  paint(video || photos[0]);
  rights.onchange = () => {
    sound.disabled = !rights.checked;
    controls.disabled = !audio || !rights.checked;
  };
  offset.oninput = () => (pos.value = offset.value);
  sound.onchange = () => decode();
  async function decode() {
    const seq = ++generation;
    audio = null;
    controls.disabled = true;
    try {
      let file = sound.files[0];
      if (file && (file.size > 3e7 || !file.type.startsWith("audio/")))
        throw Error();
      note.textContent = "Decoding audio…";
      let buffer = await ctx.decodeAudioData(
        await (file || (await fetch("music/" + chosen + ".mp3"))).arrayBuffer(),
      );
      if (seq !== generation || ctx.state === "closed") return;
      let max = Math.floor(
        Math.min(60, file ? buffer.duration : 60, video?.duration || 60),
      );
      if (max < 1) throw Error();
      audio = buffer;
      offset.max = buffer.duration - 1;
      offset.value = pos.value = 0;
      seconds.max = max;
      seconds.value = video ? max : Math.min(15, max);
      controls.disabled = !rights.checked;
      note.textContent = "Ready · " + buffer.duration.toFixed(1) + " seconds";
    } catch {
      if (modal.open && seq === generation)
        note.textContent =
          "Choose a valid audio file and media at least one second long.";
    }
  }
  decode();
  function finish() {
    cancelAnimationFrame(frame);
    const finalizing = rec?.state === "recording";
    if (finalizing) rec.stop();
    stream?.getTracks().forEach((t) => t.stop());
    if (video) {
      video.pause();
      video.muted = original;
    }
    if (finalizing) return;
    controls.disabled = !rights.checked;
    sound.disabled = !rights.checked;
    rights.disabled = false;
  }
  modal.onclose = () => {
    if (source) {
      source.onended = null;
      source.stop();
    }
    finish();
    ctx.close();
    if (link) URL.revokeObjectURL(link);
    modal.innerHTML = "";
  };
  async function run(save) {
    if (!audio || !rights.checked) return;
    let start = +offset.value,
      len = Math.min(
        +seconds.value,
        sound.files.length ? audio.duration - start : 60,
        +seconds.max,
      );
    if (len < 0.1) {
      note.textContent = "Choose a longer segment.";
      return;
    }
    delivery.hidden = true;
    controls.disabled = sound.disabled = rights.disabled = true;
    try {
      await ctx.resume();
      let cuts = [0],
        samples = audio.getChannelData(0),
        sr = audio.sampleRate;
      for (let i = 1; i < photos.length; i++) {
        let center = (i * len) / photos.length,
          span = Math.min(0.35, (len / photos.length) * 0.25),
          best = -Infinity,
          cut = center;
        for (let s = center - span; s < center + span; s += 0.01) {
          let index = Math.floor((start + s) * sr),
            energy = 0;
          for (let j = 0; j < sr * 0.04; j += 8)
            energy +=
              Math.abs(samples[(index + j) % samples.length]) -
              Math.abs(
                samples[(index - 1 - j + samples.length) % samples.length],
              );
          if (energy > best) {
            best = energy;
            cut = s;
          }
        }
        cuts.push(cut);
      }
      cuts.push(len);
      if (video) {
        video.muted = true;
        video.currentTime = 0;
        await video.play();
      }
      source = ctx.createBufferSource();
      source.buffer = audio;
      source.loop = !sound.files.length;
      let gain = ctx.createGain();
      source.connect(gain);
      if (save) {
        let dest = ctx.createMediaStreamDestination();
        gain.connect(dest);
        stream = c.captureStream(30);
        stream.addTrack(dest.stream.getAudioTracks()[0]);
        rec = new MediaRecorder(stream, { mimeType: mime });
        let chunks = [];
        rec.ondataavailable = (e) => chunks.push(e.data);
        rec.onstop = async () => {
          if (!modal.open || ctx.state === "closed") return;
          if (link) URL.revokeObjectURL(link);
          exported = new File(chunks, mp4 ? "VibeSync.mp4" : "VibeSync.webm", {
            type: mp4 ? "video/mp4" : "video/webm",
          });
          if (!exported.size) {
            finish();
            note.textContent = "No video recorded. Try another browser.";
            return;
          }
          link = URL.createObjectURL(exported);
          const ok = await hasPicture(link);
          if (!modal.open || ctx.state === "closed") return;
          finish();
          if (!ok) {
            note.textContent =
              "Video frames missing. Keep the app visible and retry with a longer clip.";
            exported = null;
            return;
          }
          note.textContent = "Export complete";
          delivery.hidden = false;
          guide(target);
          shareStatus.textContent =
            "Choose a destination. Your device controls which apps appear.";
          delivery.scrollIntoView({ block: "nearest" });
          if (window.deviceDelivery) {
            const panel = delivery;
            panel.shareVideo = null;
            controls.disabled = rights.disabled = sound.disabled = true;
            try {
              await window.deviceDelivery(exported, panel);
            } finally {
              if (panel.isConnected) {
                rights.disabled = false;
                controls.disabled = sound.disabled = !rights.checked;
              }
            }
            return;
          }
          downloadMix.href = link;
          downloadMix.download = exported.name;
          downloadMix.hidden = false;
          downloadMix.click();
        };
        rec.start();
        // Paint into the captured canvas before starting the audio clock.
        paint(video || photos[0]);
        stream.getVideoTracks()[0]?.requestFrame?.();
        await new Promise((resolve) => requestAnimationFrame(resolve));
        if (ctx.state === "closed") return;
        paint(video || photos[0]);
        stream.getVideoTracks()[0]?.requestFrame?.();
      } else gain.connect(ctx.destination);
      let begin = ctx.currentTime,
        vol = gainMix.value / 100,
        f = Math.min(0.6, len / 3);
      gain.gain.setValueAtTime(fade.checked ? 0 : vol, begin);
      if (fade.checked)
        gain.gain
          .linearRampToValueAtTime(vol, begin + f)
          .setValueAtTime(vol, begin + len - f)
          .linearRampToValueAtTime(0, begin + len);
      function tick() {
        let t = Math.min(len - 0.00001, ctx.currentTime - begin),
          i = cuts.findIndex((x) => x > t) - 1;
        if (video) paint(video);
        else {
          let progress = (t - cuts[i]) / (cuts[i + 1] - cuts[i]);
          paint(photos[i], 1 + 0.07 * progress);
          if (i < photos.length - 1 && progress > 0.8) {
            g.globalAlpha = (progress - 0.8) * 5;
            paint(photos[i + 1]);
            g.globalAlpha = 1;
          }
        }
        note.textContent =
          (save ? "Recording " : "Playing ") +
          t.toFixed(1) +
          " / " +
          len.toFixed(1) +
          " s";
        frame = requestAnimationFrame(tick);
      }
      source.onended = () => {
        finish();
        note.textContent = save ? "Checking video…" : "Preview complete";
      };
      source.start(begin, start, len);
      tick();
    } catch (e) {
      console.warn(e);
      finish();
      note.textContent = "Playback or video recording unavailable. Try Chrome.";
    }
  }
  playMix.onclick = () => run(false);
  renderMix.onclick = () => run(true);
}
