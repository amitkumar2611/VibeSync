import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";
const base = fileURLToPath(new URL("../public/", import.meta.url));
const out = resolve(process.argv[2] || "offline");
const read = (name) => readFileSync(join(base, name), "utf8");
const base64 = (name) => readFileSync(join(base, name)).toString("base64");
const script = (src) =>
  "<script>\n" + src.replace(/<\/script/gi, "<\\/script") + "\n</script>";
const style = read("style.css").replace(
  /url\(([^()]+\.woff2)\)/g,
  (_, f) => "url(data:font/woff2;base64," + base64(f) + ")",
);
const moduleName = "ort-wasm-simd-threaded";
const media = Object.fromEntries(
  [
    ...["City", "Peaks", "Sunset", "Live", "Beach"].map((n) => n + ".jpg"),
    "face-detection.onnx",
    ...JSON.parse(read("home/rights.json")).photos.flatMap((photo) =>
      photo.files.map((file) => "home/" + file.file),
    ),
    ...JSON.parse(read("music/rights.json")).tracks.map(
      (track) => "music/" + track.file,
    ),
  ].map((f) => [f, base64(f)]),
);
const workerRuntime = `${read("opencv.js")}\n;${read("enhance.js")}\n;${read("enhance-worker.js").replace('importScripts("opencv.js", "enhance.js");', "")}`;
const init = `
function bytes(s){
 const b=atob(s), a=new Uint8Array(b.length)
 for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i)
 return a
}
function localURL(data,type){return URL.createObjectURL(new Blob([bytes(data)],{type}))}
const bundled=Object.fromEntries(Object.entries(${JSON.stringify(media)}).map(([key,value])=>[key,localURL(value,key.endsWith('jpg')?'image/jpeg':key.endsWith('onnx')?'application/octet-stream':key.endsWith('mp4')?'video/mp4':'audio/mpeg')]))
globalThis.VibeAssets=bundled
bundled["enhance-worker.js"]=localURL("${Buffer.from(workerRuntime).toString("base64")}","text/javascript")
globalThis.VibeMusicRights=${read("music/rights.json")}
globalThis.VibeCompliance=${read("compliance.json")}
globalThis.VibeHomeRights=${read("home/rights.json")}
const modelData=()=>bytes("${base64("model.onnx")}")
const classLabels=${JSON.stringify(read("labels.txt").split("\n"))}
const offlineWasm=bytes("${base64(moduleName + ".wasm")}")
ort.env.wasm.wasmPaths={wasm:URL.createObjectURL(new Blob([offlineWasm],{type:"application/wasm"})),mjs:localURL("${base64(moduleName + ".mjs")}","text/javascript")}
function installHelp(){
 VibeNavigation.openDialog('install')
 document.getElementById('appMenu').open=false
 installInfo.setAttribute('aria-label','VibeSync Offline')
 installInfo.innerHTML='<div class="dialog-navigation"><button class="header-back" onclick="VibeNavigation.back()">'+icon('arrow-left')+' Back</button><a href="#view=home" onclick="goHome(); return false" aria-label="VibeSync home">VibeSync</a></div><h2>VibeSync Offline</h2><p>Photo and video analysis, background music, editing and export run on this device. External listening links and social posting need internet access.</p>'
 installInfo.showModal()
 draw()
}
`;
const analysis = read("vision.js")
  .replace(
    'ort.InferenceSession.create("model.onnx")',
    "ort.InferenceSession.create(modelData())",
  )
  .replace(
    /fetch\("labels.txt"\)[\s\S]*?\.then\(\(s\) => s.split\("\\n"\)\)/,
    "classLabels",
  );
const app = read("app.js")
  .replace(
    /src="(Sunset|Peaks|Beach)\.jpg"/g,
    (_, name) => `src="\${bundled['${name}.jpg']}"`,
  )
  .replaceAll("src=Peaks.jpg", "src=\"${bundled['Peaks.jpg']}\"")
  .replaceAll("src=Beach.jpg", "src=\"${bundled['Beach.jpg']}\"")
  .replaceAll("url(${x}.jpg)", 'url(${bundled[x+".jpg"]})')
  .replaceAll("url(${name}.jpg)", 'url(${bundled[name+".jpg"]})')
  .replaceAll("url(${picture}.jpg)", 'url(${bundled[picture+".jpg"]})');
if (/url\(\$\{[a-z]+\}\.jpg\)/.test(app))
  throw new Error("Unbundled sample image reference in app.js");
const code = {
  "lucide.min.js": read("lucide.min.js"),
  "ort.wasm.min.js": read("ort.wasm.min.js"),
  "studio-vendor.js": read("studio-vendor.js"),
  "reel.js": read("reel.js"),
  "director.js": read("director.js"),
  "catalog.js": read("catalog.js"),
  "enhance.js": read("enhance.js"),
  "vision.js": init + "\n" + analysis,
  "studio.js": read("studio.js"),
  "app.js": app,
  "editor.js": read("editor.js"),
  "auto.js": read("auto.js"),
  "home.js": read("home.js"),
  "navigation.js": read("navigation.js"),
};
const html = read("index.html")
  .replace(/<link rel="(?:manifest|apple-touch-icon)" [^>]*>/g, "")
  .replace(/<script src="install.js" defer><\/script>/, "")
  .replace("Install app", "Offline")
  .replace(
    'href="icon192.png"',
    () => 'href="data:image/png;base64,' + base64("icon192.png") + '"',
  )
  .replace(
    '<link rel="stylesheet" href="style.css" />',
    () => "<style>" + style + "</style>",
  )
  .replace(
    '<link rel="stylesheet" href="studio.css" />',
    () => "<style>" + read("studio.css") + "</style>",
  )
  .replace(
    '<link rel="stylesheet" href="home.css" />',
    () => "<style>" + read("home.css") + "</style>",
  )
  .replace(/<script src="([^"]+)"><\/script>/g, (_, name) => {
    if (!code[name]) throw new Error("Unbundled script: " + name);
    return script(code[name]);
  });
if (
  html.includes('src="app.js"') ||
  analysis.includes('fetch("labels.txt")') ||
  html.includes('href="studio.css"')
)
  throw new Error("Incomplete offline build");
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "VibeSync.html"), html);
