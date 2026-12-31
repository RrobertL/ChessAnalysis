import { readFileSync as read, writeFileSync, readdirSync } from "node:fs";
const text = (p) => read("dist/" + p, "utf8"),
  encoded = (p) => read("dist/" + p).toString("base64");
const assets = readdirSync("dist/assets");
const asset = (ext) =>
  "assets/" + assets.find((n) => n.startsWith("index-") && n.endsWith(ext));
let css = text(asset(".css")).replace(
  /url\(["']?\/(assets\/[^)"']+\.woff2)["']?\)/g,
  (_, p) => "url(data:font/woff2;base64," + encoded(p) + ")",
);
const files = {
  ...Object.fromEntries(
    ["orbit.webp", "prism.webp", "studies.webp"].map((name) => [
      "/" + name,
      "data:image/webp;base64," + encoded(name),
    ]),
  ),
};
for (const folder of [
  "tempo",
  "walnut",
  "slate",
  "honey",
  "cburnett",
  "merida",
  "chessnut",
  "fantasy",
  "spatial",
  "celtic",
  "shapes",
])
  for (const image of readdirSync("dist/" + folder)) {
    let p = folder + "/" + image;
    files["/" + p] = "data:image/svg+xml;base64," + encoded(p);
  }
for (const p of [
  "font-licenses.txt",
  "puzzles.json",
  "openings.tsv",
  "credits.txt",
  "Copying.txt",
])
  files["/" + p] = text(p);
const engine = "stockfish-19-lite-single";
let bootstrap =
  "window.packed=" +
  JSON.stringify(files) +
  ';window.fish=URL.createObjectURL(new Blob([atob("' +
  encoded(engine + ".js") +
  '")],{type:"text/javascript"}))+"#"+URL.createObjectURL(new Blob([Uint8Array.from(atob("' +
  encoded(engine + ".wasm") +
  '"),c=>c.charCodeAt(0))],{type:"application/wasm"}));';
let html = text("index.html")
  .replace(/<script[^>]*><\/script>/, "")
  .replace(/<link rel="stylesheet"[^>]+>/, () => "<style>" + css + "</style>")
  .replace(
    "</html>",
    () =>
      '<script type="module">' +
      (bootstrap + "\n" + text(asset(".js"))).replace(
        /<\/script/gi,
        "<\\/script",
      ) +
      "</script></html>",
  );
writeFileSync("dist/Chesslab.html", html);
