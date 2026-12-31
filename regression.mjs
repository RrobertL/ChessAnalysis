import { parse, grades, line, names } from "./engine.js";
import { readFileSync as read } from "node:fs";
import assert from "node:assert/strict";
const games = parse(
    read("fixtures/examples.pgn", "utf8"),
    "PGN",
    "Paul Morphy",
  ),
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

import { accuracy, phases, performance } from "./engine.js";
import { explain } from "./tactics.js";
const pin = parse(
  "1. e4 e5 2. Nf3 Nc6 3. Bb5 d6 4. d4 Bg4 *",
  "PGN",
  "Guest",
)[0];
assert.match(
  explain(pin.moves.at(-1)),
  /pins the knight on f3 to the king|attacks the knight/,
);
const absolute = parse("1. e4 d5 2. exd5 Nc6 3. Bb5 *", "PGN", "Guest")[0];
assert.match(
  explain(absolute.moves.at(-1)),
  /pins the knight on c6 to the king on e8/,
);
const clocks = parse("1. e4 e5 {[%clk 0:02:58]} 2. Nf3 *", "PGN", "Guest")[0];
assert.deepEqual(clocks.clocks, ["", "02:58", ""]);
assert.equal(
  parse(read("fixtures/examples.pgn", "utf8").replaceAll("\n", "\r\n")).length,
  2,
);
assert.equal(
  accuracy(
    pin.moves,
    [{ acc: 100 }, { acc: 20 }, { acc: 0, forced: true }],
    "w",
  ),
  "100.0",
);
assert.equal(
  accuracy(pin.moves, [{ acc: 100 }, { acc: 20 }, { acc: 20 }], "w"),
  "46.7",
);
assert.equal(performance({}, 90, 80, 40), null);
assert.deepEqual(
  performance({ WhiteElo: "1500", BlackElo: "1500" }, 90, 80, 40),
  [1625, 1375],
);
const late = [{ before: "4k3/8/8/8/8/8/8/4K2R w - - 0 1" }];
assert.deepEqual(phases(late, new Map()).at(-1), ["Endgame", 0, 1]);
assert.equal(phases(pin.moves, new Map())[0][2], 8);
console.log(
  "PGN, clocks, pins, game phases, accuracy and rating checks passed",
);

import { Chess } from "chess.js";
import { sacrificeCost } from "./engine.js";
// Reconstruct the c-file from the screenshot. Black's queen is immediately
// recoverable because Rc1 has a clear path to c7 once White's queen moves.
const tradeBoard = new Chess(
  "r4rk1/2p1nppp/p2qpn2/8/P2P4/3NPN2/1PQ2PPP/2R2RK1 w - - 0 17",
);
const trade = tradeBoard.move("Qxc7");
assert.equal(sacrificeCost(trade), 0);
assert.deepEqual(
  line(trade.after, ["d6c7", "c1c7"]).map((m) => m.san),
  ["Qxc7", "Rxc7"],
);
for (const pv of [["d6c7", "c1c7"], ["d6d8"]]) {
  const scored = grades(
    { moves: [trade] },
    [
      { pv: ["c2c7"], score: 468 },
      { pv, score: 470 },
    ],
    new Map(),
  );
  assert.equal(scored.result[0].grade, 2);
}
assert.equal(sacrificeCost(games[0].moves[30]), 9);
assert(sacrificeCost(games[0].moves[18]) > 0);
console.log("Qxc7 trade and genuine sacrifice checks passed");

// Best exchange sacrifices still count in winning positions and book lines.
const testGrade = (
  move,
  score = 0,
  after = score,
  lan = move.lan,
  opening = new Map(),
) =>
  grades(
    { moves: [move] },
    [
      { score, pv: [lan] },
      { score: after, pv: [] },
    ],
    opening,
  ).result[0];
const rook = games[0].moves[24];
assert.equal(grades(games[0], cache[0], book).result[24].grade, 0);
assert.equal(
  testGrade(rook, 762, 740, rook.lan, new Map([[rook.san, "Study"]])).grade,
  0,
);
assert.equal(testGrade(rook).sacrifice.cost, 2);
assert.notEqual(testGrade(rook, 130, -25, "h1g1").grade, 0);
const black = new Chess(
  "2kr4/ppp2ppp/1q6/4p3/4P1b1/4Q3/P2N1PPP/4KB1R b K - 0 16",
).move("Qb1+");
assert.equal(testGrade(black, -2000).sacrifice.san, "Nxb1");
const legalTrap = parse(
  "1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 *",
)[0].moves.at(-1);
assert.equal(testGrade(legalTrap).sacrifice.square, "d1");
const pinned = new Chess("4k3/4n3/8/8/8/2B5/8/K3R3 w - - 0 1").move("Bf6");
assert.equal(sacrificeCost(pinned), 0);
const unrelated = new Chess("6k1/8/8/8/8/r7/8/Q5K1 w - - 0 1").move("Kh1");
assert.equal(sacrificeCost(unrelated), 0);
const forcedBlock = new Chess("rr5k/8/8/8/8/8/2B5/K7 w - - 0 1");
const block = forcedBlock.move("Ba4");
assert.ok(sacrificeCost(block) > 0);
assert.equal(testGrade(block).forced, true);
assert.notEqual(testGrade(block).grade, 0);
console.log(
  "Exchange, drawing, declined, indirect and black sacrifices passed",
);
