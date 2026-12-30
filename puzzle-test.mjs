import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import {
  dailyFocus,
  testTopics,
  startTest,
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
const player = {
  ...initialBook(),
  stats: { 0: [10, 10], 1: [1, 10], 2: [6, 10] },
};
const targetDay = "2026-01-02";
let focused = player;
let targeted = false;
for (let i = 0; i < 24; i++) {
  const date = new Date(Date.parse(targetDay) + i * 86400000)
    .toISOString()
    .slice(0, 10);
  const choice = dailyFocus(focused, date);
  assert.notEqual(choice.group, focused.daily?.group);
  assert.notEqual(choice.group, focused.previousTopic);
  if (choice.reason && choice.group === 1) targeted = true;
  focused = newRun(bank, focused, "daily", -1, date);
  assert.equal(choice.group, focused.daily.group);
  assert.equal(newRun(bank, focused, "daily", -1, date), focused);
}
assert(targeted);
console.log(
  "Adaptive selection, two-topic cooldown and same-day continuity passed",
);

// Correcting immediately creates a future recall, with no duplicates from
// early replays. Success after four expanding intervals retires the line.
const puzzle = bank[0];
const day = (offset) =>
  new Date(Date.UTC(2026, 0, 1 + offset)).toISOString().slice(0, 10);
const retry = (book, n) => newRun(bank, book, "retry", -1, day(n)).practice.ids;
let review = grade(initialBook(), puzzle, false, day(0));
assert.deepEqual(retry(review, 0), [puzzle.id]);
review = grade(review, puzzle, true, day(0));
review = grade(review, puzzle, true, day(1));
for (const due of [3, 10, 24, 52]) {
  assert.deepEqual(retry(review, due - 1), []);
  assert.deepEqual(retry(review, due), [puzzle.id]);
  const lapse = grade(review, puzzle, false, day(due));
  assert.deepEqual(retry(lapse, due), [puzzle.id]);
  const corrected = grade(lapse, puzzle, true, day(due));
  assert.deepEqual(retry(corrected, due + 3), [puzzle.id]);
  review = grade(review, puzzle, true, day(due));
}
assert.deepEqual(retry(review, 365), []);
console.log("Spaced recall, early repeats, lapses and graduation passed");
const example = { type: "Fork", found: false, g: {} };
assert.deepEqual(testTopics([{ items: [example, example] }]), []);
const topics = testTopics([{ items: [example, { ...example, g: {} }] }]);
assert.deepEqual(topics, [2]);
const test = startTest(bank, initialBook(), "player", topics, day(0));
assert.equal(test.transfer.ids.length, 3);
assert(
  test.transfer.ids.some((id) => bank.find((p) => p.id === id).group === 2),
);
assert.equal(startTest(bank, test, "player", topics, day(1)), test);
test.transfer.index = 3;
const nextTest = startTest(bank, test, "player", topics, day(1));
assert(nextTest.transfer.ids.every((id) => !test.seen[id]));
assert.equal(startTest([], test, "player", topics, day(2)), null);
