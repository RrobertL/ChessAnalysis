import { explain } from "./tactics.js";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse, grades } from "./engine.js";
import { collect, summarize, daily, pace } from "./report.js";
const raw = readFileSync("fixtures/examples.pgn", "utf8");
const cache = JSON.parse(readFileSync("examples.json"));
const book = new Map();
const [opera, fool] = parse(raw, "PGN", "Paul Morphy");
opera.data = cache[0];
fool.data = cache[1];
const white = summarize(fool, book),
  black = summarize({ ...fool, user: "black" }, book);
assert.match(explain(fool.moves.at(-1)), /Checkmate/);
assert.equal(white.result, "Loss");
assert.equal(black.result, "Win");
assert.equal(white.turns.at(-1).grade, "Blunder");
assert.equal(white.turns.at(-1).allowed, "Checkmate");
assert.equal(black.turns.at(-1).type, "Checkmate");
assert.equal(black.turns.at(-1).found, true);
assert.equal(
  white.turns.some((t) => t.clock !== null),
  false,
);
const plan = (date) => daily([white, white], date).drills.map((t) => t.i);
assert.deepEqual(plan("2026-12-01"), plan("2026-12-01"));
assert.equal(plan("2026-12-01").length, new Set(plan("2026-12-01")).size);
assert.equal(pace("600"), "Rapid");
assert.equal(pace("180+2"), "Blitz");
const signal = new AbortController().signal;
const fixture = fool.raw.replace("Paul Morphy", "Tester");
const mock = async (url) =>
  Response.json(
    url.endsWith("archives")
      ? { archives: ["x/2026/01", "x/2026/02"] }
      : {
          games: [
            ...Array.from({ length: 12 }, (_, i) => ({
              pgn: fixture.replace(
                "2026.12.11",
                "2026." + url.slice(-2) + "." + (10 + i),
              ),
              rules: "chess",
              end_time: i,
            })),
            { pgn: "bad", rules: "chess" },
            { pgn: fixture, rules: "chess960" },
          ],
        },
  );
const rows = await collect("Chess.com", "tester", signal, mock);
assert.equal(rows.length, 20);
assert.equal(rows[0].h.Date, "2026.02.21");
assert.equal(rows[12].h.Date, "2026.01.21");
assert.equal(
  (
    await collect(
      "Lichess.org",
      "Tester",
      signal,
      async () => new Response(fixture + "\n\n" + fixture),
    )
  ).length,
  1,
);
await assert.rejects(
  collect(
    "Chess.com",
    "Tester",
    signal,
    async () => new Response("", { status: 429 }),
  ),
  /Rate limit/,
);
const [g] = parse("1. e4 d5 2. Bb5+ *", "PGN", "Tester");
const scores = g.moves
  .map((m) => ({ pv: [m.lan], score: 0 }))
  .concat({ pv: [], score: 0 });
assert.equal(grades(g, scores, book).result.at(-1).grade, 2);
console.log(
  "Report, provider, color, mate, clock, classification and plan tests passed",
);
