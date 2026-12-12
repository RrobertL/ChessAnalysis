import { transformWithOxc } from "vite";
import { readFileSync as read, writeFileSync as write } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import assert from "node:assert";
globalThis.window = {
  packed: Object.fromEntries(
    ["examples.pgn", "openings.tsv"].map((p) => [
      "/" + p,
      read("public/" + p, "utf8"),
    ]),
  ),
};
globalThis.location = { hash: "" };
for (const file of ["details", "art", "main"]) {
  let src = read(file + ".jsx", "utf8")
    .replace("function App()", "export default function App()")
    .replace(/createRoot\(document[^\n]*/, "")
    .replace('state("Analysis")', "state(globalThis.page)")
    .replace('[modal, M] = state("")', "[modal, M] = state(globalThis.modal)")
    .replace('from "./details"', 'from "./.details.mjs"')
    .replace('from "./art"', 'from "./.art.mjs"')
    .replaceAll('from "./engine"', 'from "./engine.js"')
    .replace('from "./tactics"', 'from "./tactics.js"')
    .replace(
      'from "./examples.json"',
      'from "./examples.json" with {type:"json"}',
    )
    .replace(/import "(?:@fontsource|\.\/style|.\/finish)[^;]+;/g, "")
    .replace('await get("games").catch(() => [])', "[]");
  write("." + file + ".mjs", (await transformWithOxc(src, file + ".jsx")).code);
}
const { default: App } = await import("./.main.mjs");
for (let page of ["Home", "Games", "Analysis", "Insights", "Report"]) {
  globalThis.page = page;
  for (let modal of page === "Analysis"
    ? [
        "",
        "Tools",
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
    assert(markup.includes("TEMPO"));
    if (page === "Analysis") assert(markup.includes("Qb8+"));
    if (page === "Insights") assert(markup.includes("Accuracy per move"));
    if (page === "Report") assert(markup.includes("Start review"));
    if (modal === "Style") assert(markup.includes("walnut"));
    console.log(page, modal, markup.length);
  }
}
