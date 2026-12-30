import { explain } from "./tactics.js";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse, grades } from "./engine.js";
import {
  collect,
  summarize,
  pace,
  pgnArchive,
  readPlayerGames,
} from "./report.js";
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

import { features, schedule, recordAttempt, dayNumber } from "./coaching.js";
import handler from "./api/coach.js";
const day = "2026-12-01",
  today = dayNumber(day);
const data = features([white, white], { minutes: 10, focus: ["Tactics"] }, day);
const result = schedule(data);
assert.equal(
  result.groups.flatMap((x) => x.indices).length,
  Math.ceil(new Set(data.moves.map((x) => x.id)).size / 2),
);
const offered = result.groups
  .flatMap((g) => g.indices)
  .map((i) => data.moves[i].id);
const nextDay = schedule({
  ...data,
  day: today + 1,
  moves: data.moves.map((m) => ({
    ...m,
    seen: offered.includes(m.id) ? today : 0,
  })),
});
const nextIds = nextDay.groups
  .flatMap((g) => g.indices)
  .map((i) => data.moves[i].id);
assert.deepEqual(
  new Set([...offered, ...nextIds]),
  new Set(data.moves.map((m) => m.id)),
);
assert(!nextIds.some((i) => offered.includes(i)));
assert(!JSON.stringify(data).includes("Morphy"));
assert(result.leaks.some((x) => x.subject === "Tactics" && x.games === 2));
assert(!result.leaks.some((x) => x.subject === "Clock"));
assert.deepEqual(result, schedule(data));
const retry = recordAttempt(null, day, false);
assert.equal(retry.due, today + 2);
assert.equal(recordAttempt(null, day, true).due, today + 3);
assert.equal(recordAttempt({ level: 1 }, day, true).due, today + 7);
const sample = {
  ...data,
  moves: Array.from({ length: 100 }, (_, id) => ({
    id,
    loss: 11,
    game: id % 20,
    due: null,
    tactic: id % 2 === 0,
    opening: id % 2 !== 0,
  })),
};
const count = (p) => p.groups.flatMap((g) => g.indices).length;
assert(count(schedule(sample)) < count(schedule({ ...sample, minutes: 35 })));
for (const minutes of [10, 20, 35])
  assert(schedule({ ...sample, minutes }).seconds <= minutes * 60);
assert.equal(schedule(sample).groups[0].subject, "Tactics");
assert.equal(
  schedule({ ...sample, focus: ["Openings"] }).groups[0].subject,
  "Openings",
);
const waiting = {
  ...sample,
  moves: sample.moves.map((m) => ({ ...m, due: today + 1 })),
};
assert.equal(count(schedule(waiting)), 0);
assert(count(schedule({ ...waiting, day: today + 1 })) > 0);
assert.throws(() => schedule({ ...sample, minutes: 0 }));
assert.throws(() =>
  schedule({ ...sample, focus: ["Clock", "Tactics", "Blunders"] }),
);
const output = {
  setHeader() {},
  status(code) {
    this.code = code;
    return this;
  },
  json(body) {
    this.body = body;
  },
};
handler(
  {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: data,
  },
  output,
);
assert.equal(output.code, 200);
assert.deepEqual(output.body, result);
handler(
  { method: "POST", headers: { "content-type": "application/json" }, body: {} },
  output,
);
assert.equal(output.code, 400);
console.log(
  "Coaching endpoint, duplicate handling, budget, focus, privacy and review intervals passed",
);
const archive = pgnArchive(raw + "\n" + raw);
const selected = await readPlayerGames(
  archive,
  "Paul Morphy",
  new AbortController().signal,
);
assert.equal(selected.length, 2);
assert.equal(selected[0].h.Black, "Black");
assert.throws(() => pgnArchive("1. e4 *"));
await assert.rejects(
  readPlayerGames(archive, "Unknown", new AbortController().signal),
);
