import { Chess } from "chess.js";
import { line, worker, describeLine } from "./engine.js";
import { explain, coachingPoint } from "./tactics.js";

const pieces = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};
const unavailable = {
  ok: null,
  message:
    "Stockfish couldn’t finish checking this move. Try again. Your score hasn’t changed.",
};

function reason(m, row, sign, best) {
  if (new Chess(m.after).isGameOver()) return describeLine(m);
  const moves = line(m.after, row.pv.slice(1, 5));
  const reply = moves[0];
  if (!reply) return "";
  if (reply.san.endsWith("#")) return reply.san + " is checkmate.";
  if (row.mate * sign < 0)
    return (
      reply.san +
      " starts a forced mate in " +
      Math.abs(row.mate) +
      " for your opponent."
    );
  if (reply.captured) {
    const victim = reply.isEnPassant() ? reply.to[0] + reply.from[1] : reply.to;
    const exchange = moves[1]?.captured && moves[1].to === reply.to;
    return (
      reply.san +
      " takes your " +
      pieces[reply.captured] +
      " on " +
      victim +
      "." +
      (exchange
        ? " After " + moves[1].san + ", compare the pieces traded."
        : "")
    );
  }
  // Verify the actual escape against the missed mating idea.
  const board = new Chess(reply.after);
  if (reply.piece === "p" && best.san.endsWith("#")) {
    const check = board
      .moves({ verbose: true })
      .find(
        (x) =>
          x.to === best.to && x.piece === best.piece && x.san.endsWith("+"),
      );
    if (
      check &&
      new Chess(check.after)
        .moves({ verbose: true })
        .some((x) => x.piece === "k" && x.to === reply.from)
    )
      return (
        "After " +
        reply.san +
        ", the opposing king can escape to " +
        reply.from +
        "."
      );
  }
  // Include discovered attacks, even if the piece creating the threat didn't move.
  if (!reply.san.endsWith("+") && !board.isAttacked(m.to, m.color)) {
    const before = new Chess(m.after);
    const attacker = board
      .attackers(m.to, reply.color)
      .find((s) => !before.attackers(m.to, reply.color).includes(s));
    if (attacker)
      return (
        "After " +
        reply.san +
        ", the " +
        pieces[board.get(attacker).type] +
        " on " +
        attacker +
        " attacks your undefended " +
        pieces[m.promotion || m.piece] +
        " on " +
        m.to +
        "."
      );
  }
  const idea = explain(reply);
  if (idea && !idea.startsWith("You "))
    return "Your opponent can play " + reply.san + ". " + idea;
  if (reply.san.endsWith("+"))
    return (
      reply.san +
      " forces you to answer check." +
      (moves[2]
        ? " One line is " + moves[1].san + " " + moves[2].san + "."
        : "")
    );
  return (
    "Stockfish expects " +
    moves
      .slice(0, 3)
      .map((x) => x.san)
      .join(" ") +
    "."
  );
}
export function compareMoves(move, top, played) {
  const sign = move.color === "w" ? 1 : -1;
  if (!top || !played || played.pv[0] !== move.lan) return unavailable;
  const best = line(move.before, top.pv.slice(0, 1))[0];
  if (!best) return unavailable;
  if (best.lan === move.lan)
    return {
      ok: true,
      message: move.san + " is Stockfish’s first choice. " + explain(move),
    };
  const gap = (top.score - played.score) * sign;
  const winMate = played.mate * sign > 0;
  const bothLost = top.mate * sign < 0 && played.mate * sign < 0;
  if (bothLost && Math.abs(played.mate) >= Math.abs(top.mate))
    return {
      ok: true,
      message:
        move.san +
        " resists as long as " +
        best.san +
        ". Both still allow forced mate.",
    };
  const ok = winMate || (!top.mate && !played.mate && gap <= 25);
  if (winMate)
    return {
      ok: true,
      message:
        move.san +
        " also forces mate. " +
        (top.mate && Math.abs(top.mate) < Math.abs(played.mate)
          ? best.san + " mates faster."
          : best.san + " wins too."),
    };
  if (ok)
    return {
      ok: true,
      message:
        move.san +
        " is a good move. " +
        (gap <= 0
          ? "Stockfish rates it level with " + best.san + "."
          : "Stockfish slightly prefers " + best.san + ".") +
        " " +
        explain(best),
    };
  const why = reason(move, played, sign, best);
  const cost = bothLost
    ? "This shortens the forced mate against you."
    : top.mate * sign > 0
      ? Math.abs(top.mate) === 1
        ? "You had checkmate in one."
        : "You missed a forced mate in " + Math.abs(top.mate) + "."
      : played.mate
        ? ""
        : top.score * sign >= 150 && played.score * sign < 50
          ? "You give up your advantage."
          : top.score * sign >= -50 && played.score * sign <= -150
            ? "Your opponent takes the lead."
            : "";
  return {
    ok: false,
    message: [
      move.san +
        (played.score * sign >= 400 && !played.mate
          ? " keeps a big advantage, but there is a stronger move."
          : " falls short."),
      why,
      cost,
    ]
      .filter(Boolean)
      .join(" "),
    better:
      best.san +
      " is stronger. " +
      coachingPoint(move, best, line(move.after, played.pv.slice(1, 2))[0]),
  };
}

// Re-search both moves together. Shortlist rank alone never rejects a move.
export async function checkMove(move, engine) {
  if (move.san.endsWith("#")) {
    engine?.stop();
    return {
      ok: true,
      message: move.san + " is checkmate. You found a winning move.",
    };
  }
  let w = engine;
  try {
    w ??= worker();
    const [first] = await w.run(move.before, 1, "depth 15 movetime 650");
    if (!(first?.d >= 8) || !first.pv.length) return unavailable;
    if (first.pv[0] === move.lan) return compareMoves(move, first, first);
    const choices = [first.pv[0], move.lan];
    let pair;
    function collect(rows) {
      const [a, b] = rows;
      if (
        a?.d >= 8 &&
        a.d === b?.d &&
        choices.every((u) => a.pv[0] === u || b.pv[0] === u)
      )
        pair = [a, b];
    }
    collect(
      await w.run(
        move.before,
        2,
        "depth 15 movetime 950 searchmoves " + choices.join(" "),
        collect,
      ),
    );
    if (!pair) return unavailable;
    return compareMoves(
      move,
      pair[0],
      pair.find((r) => r.pv[0] === move.lan),
    );
  } catch {
    return unavailable;
  } finally {
    w?.stop();
  }
}

import { useEffect, useState } from "react";
// A later move must never inherit the previous position's verdict.
export function useMoveFeedback(move) {
  const [answer, setAnswer] = useState(null);
  useEffect(() => {
    if (!move) return;
    let active = true,
      w;
    const timer = setTimeout(() => {
      try {
        w = worker();
      } catch {
        setAnswer({ move, text: unavailable.message });
        return;
      }
      checkMove(move, w).then((result) => {
        if (active)
          setAnswer({
            move,
            text: [result.message, result.better].filter(Boolean).join(" "),
          });
      });
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
      w?.stop();
    };
  }, [move?.before, move?.lan]);
  if (!move) return "";
  return answer?.move.before === move.before && answer.move.lan === move.lan
    ? answer.text
    : "Checking " + move.san + " with Stockfish…";
}
