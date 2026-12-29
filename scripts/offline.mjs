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
    ...Array.from({ length: 5 }, (_, i) => "music/" + i + ".mp3"),
  ].map((f) => [f, base64(f)]),
);
const init = `
const prefs=(()=>{try{const s=window.localStorage;s.setItem('storageTest','1');s.removeItem('storageTest');return s}catch{return {removeItem(key){delete this[key]}}}})()
function bytes(s){
 const b=atob(s), a=new Uint8Array(b.length)
 for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i)
 return a
}
function localURL(data,type){return URL.createObjectURL(new Blob([bytes(data)],{type}))}
const bundled=Object.fromEntries(Object.entries(${JSON.stringify(media)}).map(([key,value])=>[key,localURL(value,key.endsWith('jpg')?'image/jpeg':'audio/mpeg')]))
const modelData=()=>bytes("${base64("model.onnx")}")
const classLabels=${JSON.stringify(read("labels.txt").split("\n"))}
const offlineWasm=bytes("${base64(moduleName + ".wasm")}")
ort.env.wasm.wasmPaths={wasm:URL.createObjectURL(new Blob([offlineWasm],{type:"application/wasm"})),mjs:localURL("${base64(moduleName + ".mjs")}","text/javascript")}
function installHelp(){
 installInfo.innerHTML='<h2>VibeSync Offline</h2><p>Photo and video analysis, background music, editing and export run on this device. External listening links and social posting need internet access.</p><button class=soft onclick="installInfo.close()">Close</button>'
 installInfo.showModal()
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
  .replaceAll("localStorage", "prefs")
  .replaceAll("src=Peaks.jpg", "src=\"${bundled['Peaks.jpg']}\"")
  .replaceAll("src=Beach.jpg", "src=\"${bundled['Beach.jpg']}\"")
  .replace("url(${x}.jpg)", 'url(${bundled[x+".jpg"]})')
  .replace("url = sample ? file :", "url = sample ? bundled[file] :")
  .replace(
    "URL.revokeObjectURL(item.url);",
    "if(!Object.values(bundled).includes(item.url))URL.revokeObjectURL(item.url);",
  )
  .replace(
    'listen.src = "music/" + i + ".mp3";',
    'listen.src = bundled["music/" + i + ".mp3"];',
  );
const editor = read("editor.js").replace(
  'fetch("music/" + chosen + ".mp3")',
  'fetch(bundled["music/" + chosen + ".mp3"])',
);
const code = {
  "lucide.min.js": read("lucide.min.js"),
  "ort.wasm.min.js": read("ort.wasm.min.js"),
  "catalog.js": read("catalog.js"),
  "vision.js": init + "\n" + analysis,
  "app.js": app,
  "editor.js": editor,
};
const html = read("index.html")
  .replace(/<link rel="(?:manifest|apple-touch-icon)" [^>]*>/g, "")
  .replace(/<script src="install.js" defer><\/script>/, "")
  .replace("Install app", "Offline")
  .replace(
    'href="icon192.png"',
    () => 'href="data:image/png;base64,' + base64("icon192.png") + '"',
  )
  .replace("localStorage.dark", "prefs.dark")
  .replace(
    '<link rel="stylesheet" href="style.css" />',
    () => "<style>" + style + "</style>",
  )
  .replace(/<script src="([^"]+)"><\/script>/g, (_, name) =>
    script(code[name]),
  );
if (
  html.includes('src="app.js"') ||
  analysis.includes('fetch("labels.txt")') ||
  editor.includes('fetch("music/')
)
  throw new Error("Incomplete offline build");
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "VibeSync.html"), html);
