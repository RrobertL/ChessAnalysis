import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { explain } from "./tactics.js";
import { skillScores, pickReply, nextCycle, verifyMove } from "./training.js";
assert.deepEqual(skillScores([]), [null, null, null, null, null]);
assert.deepEqual(
  skillScores([
    {
      winning: true,
      result: "Win",
      turns: [
        {
          grade: "Blunder",
          type: "Fork",
          found: false,
          clock: 5,
          tags: ["Clock", "Openings"],
          acc: 34,
        },
      ],
    },
  ]),
  [0, 0, 100, 0, 34],
);
assert.match(
  explain(new Chess("4k3/8/8/8/8/8/4B3/4R1K1 w - - 0 1").move("Bf3+")),
  /Discovered check/,
);
const round = nextCycle({}, 30, 3, 3);
assert.equal(round.level, 1);
assert.equal(nextCycle(round, 26, 2, 3).level, 1);
assert.equal(nextCycle(round, 35, 3, 3).level, 1);
assert.equal(nextCycle(round, 26, 3, 3).level, 2);
const fen = new Chess().fen();
const rows = [
  { score: 35, pv: ["e2e4"], d: 12 },
  { score: 20, pv: ["g1f3"], d: 12 },
];
assert.equal(pickReply(rows, fen, "Trickster"), rows[1]);
assert.equal(pickReply(rows, fen, "Rival"), rows[0]);
assert.equal(
  await verifyMove(fen, "g1f3", { run: () => rows, stop() {} }),
  true,
);
assert.equal(
  await verifyMove(fen, "g1f3", {
    run: () => [rows[0], { ...rows[1], score: -50 }],
    stop() {},
  }),
  false,
);
console.log(
  "Studio scores, cycles, tactics, sparring and move validation passed",
);
