// Only loaded in the packaged Android and iOS clients.
ort.env.wasm.wasmPaths = {
  mjs: new URL("ort-wasm-simd-threaded.js", document.baseURI).href,
  wasm: new URL("ort-wasm-simd-threaded.wasm", document.baseURI).href,
};
const studio = window.Capacitor.Plugins.StudioExport;
const nativeApp = window.Capacitor.Plugins.App;
const nativeShare = window.Capacitor.Plugins.Share;
const androidDevice = window.Capacitor.getPlatform() === "android";
const publicLink = "https://amitkumar2611.github.io/VibeSync/";
document.body.classList.add("packaged");
if (androidDevice)
  nativeApp.addListener("backButton", () => {
    if (installInfo.open) VibeNavigation.back();
    else if (modal.open) {
      if (window.reelEditor?.close) VibeNavigation.back();
      else modal.close();
    } else if (VibeNavigation.current.view !== "home") VibeNavigation.back();
    else nativeApp.minimizeApp();
  });
function installHelp() {
  VibeNavigation.openDialog("install");
  document.getElementById("appMenu").open = false;
  installInfo.setAttribute("aria-label", "VibeSync app");
  installInfo.innerHTML = `<div class="dialog-navigation"><button class="header-back" onclick="VibeNavigation.back()">${icon("arrow-left")} Back</button><a href="#view=home" onclick="goHome(); return false" aria-label="VibeSync home">VibeSync</a></div>
 <h2>VibeSync · 2.0 beta</h2><p>Your photos, videos and song matching stay on this device. Listening links open other services and send the song search terms.</p>
 <p>Clear favourites and recent matches from Saved and History. Delete local drafts and their stored media from Projects. Choose Remove media to release your current selection.</p>
 <p>Save keeps a copy in ${androidDevice ? "Movies/VibeSync" : "Photos"}. Share opens the system app chooser. Temporary exports older than a day are removed at the next app launch.</p>
 <button class=soft id=sendApp>Share web app</button><small id=appMessage></small>`;
  sendApp.onclick = async () => {
    try {
      await nativeShare.share({ url: publicLink, title: "VibeSync" });
    } catch {
      appMessage.textContent = "Sharing closed.";
    }
  };
  installInfo.showModal();
  draw();
}
function chunkData(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Unable to read the edit."));
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.readAsDataURL(blob);
  });
}
let deliveryQueue = Promise.resolve();
window.deviceDelivery = function (file, panel) {
  const task = deliveryQueue
    .catch(() => {})
    .then(() => prepareDelivery(file, panel));
  deliveryQueue = task;
  return task;
};
async function prepareDelivery(file, panel) {
  if (!panel.isConnected) return false;
  const status = panel.querySelector("#shareStatus");
  const button = panel.querySelector("#downloadMix");
  const choices = panel.querySelectorAll("button");
  const disabled = new Map(
    Array.from(choices, (choice) => [choice, choice.disabled]),
  );
  const lock = (value) => {
    for (const choice of choices)
      choice.disabled = value || disabled.get(choice);
  };
  panel.shareVideo = null;
  button.hidden = true;
  lock(true);
  try {
    status.textContent = "Preparing your video…";
    await studio.begin({ size: file.size, mp4: file.type === "video/mp4" });
    const bytes = 256 * 1024;
    for (let i = 0; i < file.size; i += bytes) {
      if (!panel.isConnected) return;
      await studio.append({ data: await chunkData(file.slice(i, i + bytes)) });
    }
    status.textContent = "Finishing your video…";
    const { uri } = await studio.finish();
    if (!panel.isConnected) return;
    const isMP4 = uri.endsWith(".mp4");
    status.textContent = isMP4
      ? "MP4 ready to save or share."
      : "WebM ready. Some social apps require MP4.";
    lock(false);
    panel
      .querySelectorAll("#shareMix, button[data-destination]")
      .forEach((choice) => {
        choice.disabled = false;
      });
    button.hidden = false;
    button.className = "soft";
    button.textContent = androidDevice ? "Save to Movies" : "Save to Photos";
    button.href = "#";
    let busy = false;
    button.onclick = async (event) => {
      event.preventDefault();
      if (busy) return;
      busy = true;
      try {
        await studio.save();
        button.hidden = true;
        status.textContent = androidDevice
          ? "Saved to Movies/VibeSync."
          : "Saved to Photos.";
        panel.dispatchEvent(new Event("vibesync:delivery-accepted"));
      } catch (e) {
        status.textContent = e.message || "Try Share instead.";
      } finally {
        busy = false;
      }
    };
    panel.shareVideo = async () => {
      if (busy) return;
      busy = true;
      try {
        await nativeShare.share({ files: [uri], dialogTitle: "Share video" });
        status.textContent = "Check the destination app to confirm posting.";
        panel.dispatchEvent(new Event("vibesync:delivery-accepted"));
        return true;
      } catch {
        status.textContent =
          "Sharing closed. You can save the video or try again.";
      } finally {
        busy = false;
      }
    };
    return true;
  } catch (e) {
    if (!panel.isConnected) return false;
    lock(false);
    panel
      .querySelectorAll("#shareMix, button[data-destination]")
      .forEach((choice) => {
        choice.disabled = true;
      });
    button.hidden = false;
    button.href = "#";
    button.textContent = "Retry save";
    button.onclick = (event) => {
      event.preventDefault();
      window.deviceDelivery(file, panel);
    };
    status.textContent =
      e.message || "Unable to prepare video. Try a shorter edit.";
    return false;
  }
}
