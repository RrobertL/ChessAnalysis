import assert from "node:assert/strict";
import { weeklyCoach } from "./development.js";
import {
  adaptivePlan,
  grade,
  initialBook,
  newRun,
  reserve,
} from "./puzzles.js";
import { dayNumber } from "./coaching.js";
const day = "2026-04-08";
const pool = Array.from({ length: 120 }, (_, i) => ({
  id: "p" + i,
  rating: 1100,
  group: i % 6,
}));
let book = initialBook();
for (const i of [2, 8, 14, 0, 6, 12]) {
  book = grade(reserve(book, [pool[i]]), pool[i], !pool[i].group, day);
}
assert.ok(book.skills[2].target < 1100 && book.skills[0].target > 1100);
const prior = book.skills[2].target;
book = grade(book, pool[2], true, day);
assert.equal(book.skills[2].target, prior);
book.followUps.p2.due = dayNumber(day);
assert.equal(adaptivePlan(book, day).weak.group, 2);
const run = newRun(pool, book, "mix", -1, day).practice;
assert.equal(run.ids.length, 5);
assert.equal(new Set(run.ids).size, 5);
assert.ok(run.ids.includes("p2"));
assert.equal(
  run.ids.filter(
    (id) => !book.seen[id] && pool.find((p) => p.id === id).group === 2,
  ).length,
  2,
);
assert.equal(adaptivePlan({ ...book, level: 2 }, day), null);
const fork = {
  loss: 12,
  m: { lan: "a2a3" },
  best: { lan: "b2b3" },
  allowed: "Fork",
};
const pin = { ...fork, allowed: "Pin" };
const games = (...sets) => ({ games: sets.map((turns) => ({ turns })) });
const w = weeklyCoach(
  games([fork, pin, pin, pin], [fork]),
  games([pin], [pin]),
);
assert.equal(w.focus.title, "Fork allowed");
assert.match(w.improved, /Pin allowed/);
assert.match(w.slipped, /Fork allowed/);
assert.equal(weeklyCoach(games([fork]), games()).slipped, undefined);
console.log(
  "Per-skill calibration, due review, targeted puzzles and weekly recurrence passed",
);
