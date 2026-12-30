import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { checkMove, compareMoves } from "./moveFeedback.js";

const row = (score, pv, mate = 0, d = 13) => ({
  score,
  pv: pv.split(" "),
  mate,
  d,
});
const c = new Chess();
const nf3 = c.move("Nf3");
const top = row(34, "e2e4");
const other = row(9, "g1f3");
let stopped = false;
const result = await checkMove(nf3, {
  run(fen, count, limit, update) {
    assert.equal(fen, nf3.before);
    if (count === 1) return [top];
    assert.equal(count, 2);
    assert.match(limit, /searchmoves e2e4 g1f3$/);
    update([top, other]);
    return [{ ...top, d: 14 }, other];
  },
  stop() {
    stopped = true;
  },
});
assert(stopped);
assert(result.ok);
assert.match(result.message, /good move.*prefers e4/);
assert.match(compareMoves(nf3, top, { ...other, score: 34 }).message, /level/);
assert.equal((await checkMove(nf3, { run: () => [top], stop() {} })).ok, null);
assert.equal(
  (
    await checkMove(nf3, {
      run: () => {
        throw Error();
      },
      stop() {},
    })
  ).ok,
  null,
);
c.reset();
c.move("e4");
assert.match(
  compareMoves(c.move("c5"), row(15, "e7e5"), row(33, "c7c5")).message,
  /good move.*e5/,
);
c.undo();
c.move("e5");
c.move("Nf3");
const queen = compareMoves(
  c.move("Qh4"),
  row(10, "b8c6"),
  row(850, "d8h4 f3h4"),
);
assert.equal(queen.ok, false);
assert.match(queen.message, /Nxh4 takes your queen on h4/);
assert.match(queen.better, /Nc6/);
c.reset();
for (const san of ["e4", "e5", "Qh5", "Nc6", "Bc4"]) c.move(san);
const mate = compareMoves(
  c.move("Nf6"),
  row(34, "d8e7"),
  row(2000, "g8f6 h5f7", 1),
);
assert.equal(mate.ok, false);
assert.match(mate.message, /Qxf7# is checkmate/);
assert((await checkMove(c.move("Qxf7#"))).ok);
assert.match(
  compareMoves(nf3, row(2000, "e2e4", 2), row(2000, "g1f3", 4)).message,
  /mates faster/,
);
assert.match(
  compareMoves(nf3, row(2000, "e2e4", 1), other).message,
  /checkmate in one/,
);
console.log("Move feedback checks passed");
c.reset();
const wing = compareMoves(c.move("g4"), top, row(-120, "g2g4 d7d5"));
assert.match(wing.message, /bishop on c8 attacks your undefended pawn on g4/);
const rook = new Chess("6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1");
assert.match(
  compareMoves(rook.move("Re2"), row(2000, "e1e8", 1), row(530, "e1e2 g7g6"))
    .message,
  /escape to g7/,
);

import { coachingPoint } from "./tactics.js";
import { standing, openingStanding } from "./engine.js";
assert.equal(standing({ score: 5 }), "Even");
assert.equal(standing({ score: 200 }), "White ahead");
assert.equal(standing({ score: -391 }), "Black clearly ahead");
assert.equal(openingStanding(-1), "Behind");
const fool = new Chess();
fool.move("f3");
fool.move("e5");
const push = fool.move("g4");
const matingReply = fool.move("Qh4#");
const defense = new Chess(push.before).move("e4");
assert.match(coachingPoint(push, defense, matingReply), /Ke2/);
