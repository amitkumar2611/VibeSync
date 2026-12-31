let pendingInstall,
  offlineReady = false;
const standalone = () =>
  navigator.standalone || matchMedia("(display-mode: standalone)").matches;
function updateInstall() {
  installApp.textContent = standalone() ? "Share app" : "Install app";
}
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  pendingInstall = e;
  updateInstall();
});
window.addEventListener("appinstalled", () => {
  pendingInstall = null;
  if (installInfo.open && VibeNavigation.current.dialog === "install")
    VibeNavigation.back();
  updateInstall();
});
updateInstall();
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("./sw.js", { updateViaCache: "none" })
    .then(() => navigator.serviceWorker.ready)
    .then((registration) => checkOffline(registration.active))
    .catch(console.warn);

function checkOffline(worker) {
  if (!worker) return;
  const channel = new MessageChannel();
  const timer = setTimeout(() => channel.port1.close(), 5000);
  channel.port1.onmessage = ({ data }) => {
    clearTimeout(timer);
    channel.port1.close();
    offlineReady = data === true;
    const status = document.querySelector("#offlineStatus");
    if (status)
      status.textContent = offlineReady
        ? "Ready for offline editing on this device."
        : "Some files are still missing. Stay online while using the editor.";
  };
  worker.postMessage("check-offline", [channel.port2]);
}
navigator.serviceWorker?.addEventListener("controllerchange", () =>
  checkOffline(navigator.serviceWorker.controller),
);

async function installHelp() {
  if (pendingInstall && !standalone() && !VibeNavigation.restoring) {
    const prompt = pendingInstall;
    pendingInstall = null;
    await prompt.prompt();
    if ((await prompt.userChoice).outcome === "accepted") return;
  }
  VibeNavigation.openDialog("install");
  document.getElementById("appMenu").open = false;
  installInfo.setAttribute("aria-label", "Install VibeSync");
  installInfo.innerHTML = `<div class="dialog-navigation"><button class="header-back" onclick="VibeNavigation.back()">${icon("arrow-left")} Back</button><a href="#view=home" onclick="goHome(); return false" aria-label="VibeSync home">VibeSync</a></div><h2>VibeSync</h2>
 <p>Open this link in your regular browser outside Instagram or WhatsApp.</p>
 <p><b>iPhone or iPad</b><br>In Safari, tap Share, then Add to Home Screen. Enable Open as Web App if shown and tap Add.</p>
 <p><b>Android</b><br>In Chrome, open the menu and choose Install app or Add to Home screen.</p>
 <p><b>Computer</b><br>Use the install icon in Chrome or Edge. In recent versions of Safari on Mac, choose File → Add to Dock.</p>
 <small id=offlineStatus>${offlineReady ? "Ready for offline editing on this device." : "Stay online for the first launch to cache the editor and music."}</small>
 <button class=soft id=shareApp>Share app link</button><input id=appAddress class=full readonly aria-label="App link">`;
  appAddress.value = new URL("./", location.href).href;
  shareApp.onclick = async () => {
    try {
      if (navigator.share)
        await navigator.share({ title: "VibeSync", url: appAddress.value });
      else {
        await navigator.clipboard.writeText(appAddress.value);
        shareApp.textContent = "Copied";
      }
    } catch {
      appAddress.select();
    }
  };
  installInfo.showModal();
  draw();
  checkOffline(navigator.serviceWorker?.controller);
}
