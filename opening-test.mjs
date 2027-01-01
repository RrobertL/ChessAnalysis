import assert from "node:assert/strict";
import { readFileSync as read } from "node:fs";
import { engine, parse } from "./engine.js";
import {
  repertoire,
  studyLine,
  strategy,
  openingGame,
  openingOver,
  strength,
  scheduleLine,
  familiar,
} from "./openings.js";
const book = new Map(
  read("public/openings.tsv", "utf8")
    .trim()
    .split("\n")
    .map((s) => {
      const [, name, pgn] = s.split("\t");
      return [pgn.replace(/\d+\. /g, "").trim(), name];
    }),
);
const games = parse(
  read("fixtures/examples.pgn", "utf8"),
  "Chess.com",
  "Paul Morphy",
);
const data = JSON.parse(read("examples.json"));
games.forEach((g, i) => (g.data = data[i]));
const [opera, short] = games;
const black = { ...opera, user: opera.h.Black };
assert.equal(openingGame(black, book).side, "Black");
assert.equal(openingGame({ ...black, data: [] }, book), null);
assert.equal(openingGame({ ...black, user: "Guest" }, book), null);
assert.equal(repertoire([opera, black], book).length, 2);
const group = repertoire([short, short], book)[0];
assert.equal(group.lines[0].errors, 2);
assert.equal(group.lines[0].i, 2);
for (const item of [...group.lines, ...repertoire([black], book)[0].lines]) {
  const lesson = studyLine(item);
  assert.equal(lesson.moves[lesson.first].color, item.row.color);
  assert.equal(lesson.moves[item.i].lan, item.row.g.data[item.i].pv[0]);
  assert.equal(lesson.moves.at(-1).color, item.row.color);
}
assert.match(strategy("French Defense", "b", opera.fen[0]), /c5/);
const item = group.lines.find((l) => l.i === 0);
const d4 = parse("1. d4 d5", "Chess.com", "Paul Morphy")[0];
d4.h.White = d4.user;
const rows = [
  { score: 30, d: 12, pv: ["e2e4"] },
  { score: 16, d: 12, pv: ["d2d4"] },
];
const check = (gs, evals = rows, b = book) => familiar(item, gs, b, evals);
assert.equal(check([d4, d4]).m.san, "d4");
assert.equal(check([d4]), null);
assert.equal(check([d4, d4], rows, new Map()), null);
for (const change of [{ score: 4 }, { mate: 1 }, { d: 11 }])
  assert.equal(check([d4, d4], [rows[0], { ...rows[1], ...change }]), null);
let first = scheduleLine(null, true, "2026-01-01");
assert.equal(scheduleLine(first, true, "2026-01-01").level, 1);
const next = scheduleLine(first, true, "2026-01-02");
assert.equal(next.due - first.due, 3);
assert.equal(scheduleLine(next, false, "2026-01-03").level, 0);
assert.equal(openingOver(opera.moves.slice(0, 15), new Map()), false);
assert.equal(openingOver(opera.moves.slice(0, 16), new Map()), true);
assert.ok(strength(800).skill < strength(1600).skill);
assert.ok(strength(3000).skill < 20);
const commands = [];
let send;
const run = engine(
  (c) => commands.push(c),
  (f) => (send = f),
);
const move = run(opera.fen[0], 1, "depth 4", undefined, 2);
send("info depth 4 multipv 1 score cp 30 pv e2e4");
send("bestmove d2d4 ponder d7d5");
assert.equal(await move, "d2d4");
assert.ok(commands.includes("setoption name Skill Level value 2"));
console.log(
  "Repertoire, color, correction, book alternatives, spacing and opponent checks passed",
);
import {
  catalog,
  searchLines,
  bookLine,
  openingName,
  followUp,
} from "./libraryLines.js";
const lines = catalog(book);
assert.ok(lines.length > 3000);
const sicilian = searchLines(lines, "1. e4 c5");
assert.equal(sicilian[0].name, "Sicilian Defense");
assert.ok(sicilian.every((e) => e.seq.startsWith("e4 c5")));
assert.equal(searchLines(lines, "queens gambit")[0].name, "Queen's Gambit");
const italian = bookLine(
  book,
  searchLines(lines, "Italian Game")[0].seq,
  "Black",
);
assert.equal(italian.i, 1);
assert.equal(italian.row.moves[1].san, "e5");
assert.equal(openingName(italian.row.moves, book), "Italian Game");
assert.equal(bookLine(book, "e4", "Black"), null);
const future = { ...short, h: { ...short.h, Date: "2026.12.29" } };
const clean = {
  ...future,
  data: future.data.map((row, i) => (i === 2 ? { ...row, pv: ["g2g4"] } : row)),
};
assert.deepEqual(
  followUp(
    group.lines[0],
    { learnedOn: "2026-12-23" },
    [short, black, future, clean],
    book,
  ),
  { seen: 2, errors: 1 },
);
console.log(
  lines.length,
  "searchable opening lines, names, side selection and follow-up passed",
);
