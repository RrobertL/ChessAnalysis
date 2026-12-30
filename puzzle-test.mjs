import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import {
  initialBook,
  grade,
  loadPuzzles,
  newRun,
  todayTopic,
} from "./puzzles.js";
globalThis.window = {
  packed: { "/puzzles.json": readFileSync("public/puzzles.json", "utf8") },
};
const bank = await loadPuzzles();
assert.equal(bank.length, 12000);
assert.equal(new Set(bank.map((p) => p.id)).size, bank.length);
assert.equal(
  new Set(bank.map((p) => p.fen.split(" ").slice(0, 4).join(" "))).size,
  bank.length,
);
let book = initialBook();
for (let day = 0; day < 365; day++) {
  const date = new Date(2026, 0, day + 1).toISOString().slice(0, 10);
  book = newRun(bank, book, "daily", todayTopic(date), date);
  book = newRun(bank, book, "mix", -1, date);
}
assert.equal(Object.keys(book.seen).length, 3650);
book = grade(book, bank[0], false);
book = newRun(bank, book, "retry", -1, "");
assert.deepEqual(book.practice.ids, [bank[0].id]);
assert.equal(grade(book, bank[0], true).missed.length, 0);
console.log(
  "365 daily sets plus 365 mixed sets without repeats, and retry passed",
);
for (const p of bank) {
  const c = new Chess(p.fen);
  assert.ok(p.moves.length % 2);
  p.moves.forEach((m) => c.move(m));
  if (p.group < 2) assert.ok(c.isCheckmate());
}
console.log("All 12000 lines legal, 4000 mates confirmed");
