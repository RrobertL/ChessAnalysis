import { readFileSync as read } from "node:fs";
import { parse } from "./engine.js";
import { keyOf, dayKey } from "./report.js";
export async function seedReport(
  p,
  base = process.env.TEST_URL || "http://localhost:3050",
  index = 1,
) {
  await p.goto(base);
  await p.locator("aside").waitFor({ state: "attached" });
  const raw = read("fixtures/examples.pgn", "utf8"),
    cache = JSON.parse(read("examples.json"));
  const game = parse(raw, "Chess.com", "Paul Morphy")[index];
  game.h.Date = dayKey().replaceAll("-", ".");
  game.h.TimeControl = "600";
  game.reviewedAt = Date.now();
  game.data = cache[index];
  const games = [game];
  const saved = {
    keys: games.map(keyOf),
    source: "Chess.com",
    user: "Paul Morphy",
    settings: { speed: "Rapid", minutes: 20, focus: [], goal: 1600 },
    history: {},
    memory: {},
    date: dayKey(),
    done: [],
  };
  await p.evaluate(
    ({ games, saved }) =>
      new Promise((resolve) => {
        if (window.testCycle) saved.cycle = window.testCycle;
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
  await p.locator("aside [title=Train]").waitFor({ state: "attached" });
}
