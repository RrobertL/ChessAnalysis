import { parse, grades, line, names } from "./engine.js";
import { readFileSync as read } from "node:fs";
import assert from "node:assert/strict";
const games = parse(read("public/examples.pgn", "utf8"), "PGN", "Paul Morphy"),
  cache = JSON.parse(read("examples.json", "utf8"));
const book = new Map(
  read("public/openings.tsv", "utf8")
    .split("\n")
    .map((s) => {
      let [, n, p] = s.split("\t");
      return [p?.replace(/\d+\. /g, "").trim(), n];
    }),
);
assert.equal(games.length, 2);
for (let [j, g] of games.entries()) {
  const { result } = grades(g, cache[j], book);
  for (const [i, grade] of j
    ? [
        [3, 9],
        [4, 2],
      ]
    : [
        [1, 5],
        [6, 6],
        [8, 7],
        [19, 0],
        [31, 0],
      ]) {
    console.log(g.moves[i - 1].san, names[result[i - 1].grade]);
    assert.equal(result[i - 1].grade, grade);
  }
  for (const [k, r] of cache[j].entries())
    assert.equal(line(g.fen[k], r.pv).length, r.pv.length);
}
import { acceptable, describeLine } from "./engine.js";
const choice = (score, pv, d = 14, mate = 0) => ({ score, pv: [pv], d, mate });
const rows = [choice(100, "e2e4"), choice(84, "d2d4"), choice(37, "a2a3")];
assert(acceptable(rows, "d2d4", "w"));
assert(!acceptable(rows, "a2a3", "w"));
assert(!acceptable(rows, "a2a4", "w"));
assert(acceptable([choice(-50, "e7e5"), choice(-42, "d7d5")], "d7d5", "b"));
assert(
  !acceptable([choice(2000, "d1d8", 12, 1), choice(1800, "g5h6")], "g5h6", "w"),
);
assert.match(describeLine(games[0].moves[31]), /only legal/);
console.log("Alternative checks passed");
