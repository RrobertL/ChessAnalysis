import assert from "node:assert/strict";
import { chromium } from "playwright";
import { readFileSync as read } from "node:fs";
import { parse } from "./engine.js";
import { keyOf, dayKey } from "./report.js";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 920 } });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("pageerror", (e) => console.log(e.message, e.stack?.slice(0, 240)));
  await p.goto(process.env.TEST_URL || "http://localhost:3050");
  await p.waitForSelector("aside", { state: "attached" });
  const dir = process.argv[2] || "/tmp/qa";
  await (await import("node:fs/promises")).mkdir(dir, { recursive: true });
  const screens = [
    [1920, 1080],
    [1440, 900],
    [1366, 768],
    [1280, 800],
    [1024, 768],
    [768, 1024],
    [390, 844],
    [375, 812],
    [320, 568],
  ];
  async function inspect(page, all = true) {
    for (const [width, height] of all ? screens : [screens[1], screens[6]]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(100);
      const out = await p.evaluate(() => [
        document.documentElement.scrollWidth,
        document.querySelector(".board")?.getBoundingClientRect().width,
        document.querySelector(".board")?.getBoundingClientRect().bottom,
      ]);
      if (out[0] > width || (out[2] > height && page === "review"))
        console.log(page, width, out);
      await p.screenshot({
        path: dir + "/" + page + width + ".jpg",
        quality: 76,
      });
    }
    console.log(page);
  }
  async function route(name) {
    await p.evaluate((n) => (location.hash = n), name);
    await p.waitForTimeout(350);
  }
  await inspect("new");
  await route("report");
  await inspect("join");
  await route("");
  const raw = read("fixtures/examples.pgn", "utf8"),
    cache = JSON.parse(read("examples.json"));
  const games = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => {
    const j = n % 3 ? 0 : 1,
      g = parse(raw, "Chess.com", "Paul Morphy")[j];
    g.h.Date = dayKey(
      new Date(Date.now() - (n < 4 ? n : n + 3) * 86400000),
    ).replaceAll("-", ".");
    g.h.TimeControl = "600";
    g.id += "-" + n;
    g.reviewedAt = Date.now() - n * 86400000;
    g.data = cache[j];
    return g;
  });
  const saved = {
    keys: games.map(keyOf),
    source: "Chess.com",
    user: "Paul Morphy",
    settings: { speed: "Rapid", minutes: 20, focus: [], goal: 1600 },
    history: {},
    memory: {
      [games[0].fen[2].split(" ").slice(0, 4).join(" ")]: {
        first: "2020-01-01",
        last: "2020-01-01",
        level: 1,
      },
    },
    date: dayKey(),
    done: [],
  };
  await p.evaluate(
    ({ games, saved }) =>
      new Promise((resolve) => {
        localStorage.playerReport2 = JSON.stringify({
          at: Date.now(),
          payload: JSON.stringify(saved),
        });
        const req = indexedDB.open("keyval-store");
        req.onsuccess = () => {
          let tx = req.result.transaction("keyval", "readwrite");
          tx.objectStore("keyval").put(games, "games");
          tx.oncomplete = () => resolve(true);
        };
      }),
    { games, saved },
  );
  await p.reload();
  await p.waitForSelector("aside", { state: "attached" });
  for (let n of [
    "",
    "report",
    "library",
    "review",
    "analysis",
    "insights",
    "board",
    "lesson",
    "puzzles",
    "basics",
    "openings",
    "supercoach",
    "history",
    "import",
  ]) {
    await route(n);
    await inspect(n || "home");
    if (n === "report") {
      const tabs = p.locator(".rpTabs button");
      for (let i = 1; i < (await tabs.count()); i++) {
        await tabs.nth(i).evaluate((b) => b.click());
        await p.waitForTimeout(350);
        await inspect("cat" + i, false);
      }
    }
  }
  assert.deepEqual(errors, []);
  console.log("No browser exceptions");
} finally {
  await b.close();
}
