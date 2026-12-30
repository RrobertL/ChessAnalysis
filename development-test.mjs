import assert from "node:assert/strict";
import {
  profile,
  snapshot,
  curriculum,
  checkpoint,
  critical,
  patterns,
  patternPractice,
} from "./development.js";
import { ranked } from "./engine.js";
import { practiceKey } from "./coaching.js";

const turns = Array.from({ length: 8 }, (_, i) => ({
  m: { lan: "a2a4", before: "position" + i + " w - - 0 1", piece: "p" },
  best: { lan: "a2a3", san: "a3" },
  phase: "Middlegame",
  acc: 84,
  loss: 4 + i,
  tags: [],
  type: "Fork",
  found: false,
}));
const rows = [{ turns }];
assert.equal(profile(rows)[0].score, 0);
assert.equal(profile(rows).find((a) => a.name === "Clock").score, null);
assert.equal(snapshot(rows)[0], 0);
assert.equal(snapshot([{ turns: turns.slice(1) }])[0], null);
assert.equal(patterns(rows)[0].title, "Missed fork");
assert.equal(checkpoint(rows, "Clock").length, 0);
assert.equal(
  checkpoint(rows, "Tactics", { [practiceKey(turns[7])]: {} })[0],
  turns[6],
);
assert.equal(checkpoint([...rows, ...rows], "Tactics").length, 5);
assert.equal(
  checkpoint([{ turns: [turns[0], turns[0]] }], "Tactics").length,
  1,
);
const leaks = [{ subject: "Tactics" }, { subject: "Clock" }];
const score = { date: "2026-01-03", clean: 3, count: 5, subject: "Tactics" };
const road = (results) => curriculum(leaks, { results }, "2026-01-05");
assert.equal(road([score]).day, 3);
assert.equal(road([score]).priority, "Tactics");
assert.equal(road([{ ...score, clean: 4 }]).priority, "Clock");
assert.equal(road(Array(4).fill(score)).priority, null);
assert.deepEqual(
  critical(
    [{ color: "w" }, { color: "b" }, { color: "w" }],
    [{ loss: 5 }, { loss: 9 }, { loss: 13, forced: true }],
    "w",
  ),
  [0],
);
const line = { d: 12, pv: ["e2e4"], score: 34 };
assert.equal(ranked([line, { ...line, d: 11 }]).rivals, undefined);
assert.equal(ranked([line, { ...line, pv: ["d2d4"] }]).rivals[0].lan, "d2d4");
console.log(
  "Player DNA, patterns, roadmap, assessment, critical decisions and same-depth comparisons passed",
);
import { planKey } from "./development.js";
assert.notEqual(planKey(rows), planKey([{ turns: turns.slice(1) }]));
assert.notEqual(
  planKey(rows),
  planKey([{ turns: turns.map((t) => ({ ...t, loss: 2 })) }]),
);

import { weekReview } from "./development.js";
const practiced = turns[0],
  good = { ...practiced, loss: 1 };
const repeat = { date: "2026-02-04", acc: 90, turns: [good, good] },
  initial = { date: "2026-01-29", acc: 50, turns: [practiced] };
const memory = {
  [practiceKey(practiced)]: { first: "2026-01-29", last: "2026-02-05" },
};
const weekly = weekReview(
  [
    initial,
    repeat,
    { ...repeat, date: "2026-01-28" },
    { ...initial, date: "2026-01-21" },
    { ...initial, date: "2026-02-05" },
    { ...initial, date: "" },
  ],
  "2026-02-04",
  memory,
);
assert.equal(weekly.current.accuracy, 70);
assert.equal(weekly.previous.games.length, 1);
assert.deepEqual(
  weekly.returns.map((x) => x.held),
  [true],
);
assert.deepEqual(
  weekReview(
    [{ ...repeat, turns: [practiced] }],
    "2026-02-04",
    memory,
  ).returns.map((x) => x.held),
  [false],
);
assert.equal(weekReview([repeat], "2026-02-04", {}).returns.length, 0);
console.log("Weekly windows, training dates and position matching passed");

const sample = turns.map((t, i) => ({
  g: { id: i },
  date: "2026-01-0" + (i + 1),
}));
const cases = turns.map((t, i) => ({ ...t, g: sample[i].g }));
const mistakes = [
  ...cases.slice(0, 4),
  cases[6],
  cases[6],
  { ...cases[7], g: cases[6].g },
];
const stats = patternPractice(
  mistakes,
  sample,
  {
    [practiceKey(cases[0])]: { last: "2026-01-01", clean: false, due: 1 },
    [practiceKey(cases[1])]: { last: "2026-01-02", clean: true, due: 99999 },
  },
  "2026-01-09",
  [practiceKey(cases[2])],
);
assert.equal(stats.games, 5);
assert.deepEqual(stats.trend, { size: 4, recent: 1, earlier: 4 });
assert.equal(stats.clean, 1);
assert.equal(stats.tried, 2);
assert.deepEqual(
  stats.drills.map((t) => t.g.id),
  [0, 6, 3],
);
assert.equal(
  patternPractice(mistakes, sample.slice(0, 4), {}, "2026-01-09").trend,
  null,
);
