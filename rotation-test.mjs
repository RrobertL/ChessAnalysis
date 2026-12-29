import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { starter, library } from "./daily.js";
import { features, schedule, rememberPlan, practiceKey } from "./coaching.js";
import { dailyLesson } from "./report.js";
for (let i = 0; i < library.length; i++) {
  for (const [fen, side, from, to] of starter(i).positions) {
    const c = new Chess(fen);
    assert(!c.isGameOver());
    assert(c.move({ from, to }).san.endsWith("#"));
  }
}
function sample(games, n) {
  return Array.from({ length: games }, (_, game) => ({
    turns: Array.from({ length: n }, (_, i) => ({
      m: { before: game + "-" + i + " w - - 0 1", lan: "a2a4" },
      best: { lan: "a2a3" },
      tags: [],
      grade: "Blunder",
      loss: 20 + i,
    })),
  }));
}
for (const [n, k] of [
  [20, 16],
  [1, 1],
  [1, 2],
  [4, 2],
  [1, 20],
]) {
  const rows = sample(n, k);
  let shown = {},
    prior = [],
    old = [];
  const seen = new Set();
  for (let d = 1; d <= 21; d++) {
    const date = "2026-01-" + String(d).padStart(2, "0");
    const input = features(rows, { focus: [], minutes: 10 }, date, {}, shown);
    const plan = schedule(input);
    assert.deepEqual(plan, schedule(input));
    const indices = plan.groups.flatMap((g) => g.indices);
    const games = indices.map((i) => input.moves[i].game);
    games.forEach((i) => seen.add(i));
    assert(!indices.some((i) => prior.includes(i)));
    if (n > 1) assert(!games.some((i) => old.includes(i)));
    if (n > 1 || k > 1) assert(indices.length > 0);
    shown = rememberPlan(shown, plan, rows, date);
    assert.notEqual(
      dailyLesson("Blunders", plan.day)[0],
      dailyLesson("Blunders", plan.day + 1)[0],
    );
    prior = indices;
    old = games;
  }
  assert.equal(seen.size, n);
}
console.log(
  "21 days of rotation, small pools, skipped plans and all starter mates passed",
);
