import { transformWithOxc } from "vite";
import { readFileSync as read, writeFileSync as write } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import assert from "node:assert";
globalThis.window = {
  packed: Object.fromEntries(
    ["openings.tsv"].map((p) => ["/" + p, read("public/" + p, "utf8")]),
  ),
};
globalThis.location = { hash: "" };
for (const file of [
  "PuzzleLab",
  "Journey",
  "Growth",
  "PlayerReport",
  "details",
  "art",
  "supercoach",
  "main",
]) {
  let src = read(file + ".jsx", "utf8")
    .replace(
      "shared.start =",
      "shared.data = globalThis.cached; shared.start =",
    )
    .replace("function App()", "export default function App()")
    .replace(/createRoot\(document[^\n]*/, "")
    .replace(
      "state(initialPage)",
      "state(globalThis.page || (location.hash==='#supercoach'?'Super Coach':initialPage))",
    )
    .replace(
      '[modal, M] = state(location.hash === "#import" ? "Import games" : "")',
      "[modal, M] = state(globalThis.modal)",
    )
    .replace('from "./PuzzleLab.jsx"', 'from "./.PuzzleLab.mjs"')
    .replace('from "./Journey.jsx"', 'from "./.Journey.mjs"')
    .replace('from "./Growth.jsx"', 'from "./.Growth.mjs"')
    .replace('from "./PlayerReport.jsx"', 'from "./.PlayerReport.mjs"')
    .replace('import "./report.css";', "")
    .replace('import "./workspace.css";', "")
    .replace('from "./supercoach.jsx"', 'from "./.supercoach.mjs"')
    .replace('from "./details"', 'from "./.details.mjs"')
    .replace('from "./art"', 'from "./.art.mjs"')
    .replaceAll('from "./engine"', 'from "./engine.js"')
    .replace('from "./tactics"', 'from "./tactics.js"')
    .replace(
      'from "./examples.json"',
      'from "./examples.json" with {type:"json"}',
    )
    .replace(/import "(?:@fontsource|\.\/style|.\/finish)[^;]+;/g, "")
    .replace('get(scoped("games")).catch(() => [])', "[]");
  write("." + file + ".mjs", (await transformWithOxc(src, file + ".jsx")).code);
}
const { default: Fresh } = await import("./.main.mjs?fresh");
const home = renderToStaticMarkup(createElement(Fresh));
assert(
  home.includes("Review a game") &&
    home.includes("Daily lesson") &&
    !home.includes("Opera Game"),
);
globalThis.location.hash = "#supercoach";
assert(renderToStaticMarkup(createElement(Fresh)).includes("Start training"));
globalThis.location.hash = "";
globalThis.page = "Games";
assert(renderToStaticMarkup(createElement(Fresh)).includes("EXAMPLE REVIEW"));
globalThis.page = "";
globalThis.location.hash =
  "#game=" +
  encodeURIComponent(
    JSON.stringify([
      read("fixtures/examples.pgn", "utf8").split(/\n(?=\[Event )/)[0],
      31,
    ]),
  );
globalThis.cached = JSON.parse(read("examples.json", "utf8"))[0];
const { default: App } = await import("./.main.mjs");
assert(renderToStaticMarkup(createElement(App)).includes("Qb8+"));
for (let page of ["Home", "Games", "Analysis", "Insights", "Report"]) {
  globalThis.page = page;
  for (let modal of page === "Analysis"
    ? [
        "",
        "Tools",
        "Account",
        "Train",
        "Game",
        "Style",
        "Review",
        "Theme",
        "Import games",
        "Deep review",
        "Share this move",
        "Checkmate finish",
        "Fork",
        "Opening course",
      ]
    : [""]) {
    globalThis.modal = modal;
    const markup = renderToStaticMarkup(createElement(App));
    assert(markup.includes("Chesslab"));
    if (page === "Analysis") assert(markup.includes("Qb8+"));
    if (page === "Insights") assert(markup.includes("Accuracy per move"));
    if (page === "Report") assert(markup.includes("Start review"));
    if (modal === "Style") assert(markup.includes("walnut"));
    console.log(page, modal, markup.length);
  }
}
