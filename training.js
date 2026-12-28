import { Chess } from "chess.js";
import { acceptable, worker } from "./engine.js";
import { mean } from "./report.js";

export function skillScores(rows) {
  const moves = rows.flatMap((r) => r.turns),
    tactics = moves.filter((t) => t.type),
    leads = rows.filter((r) => r.winning),
    timed = moves.filter((t) => t.clock !== null);
  const rate = (a, p) =>
    a.length ? (100 * a.filter(p).length) / a.length : null;
  return [
    rate(moves, (t) => t.grade !== "Blunder"),
    rate(tactics, (t) => t.found),
    rate(leads, (r) => r.result === "Win"),
    rate(timed, (t) => !t.tags.includes("Clock")),
    mean(moves.filter((t) => t.tags.includes("Openings")).map((t) => t.acc)),
  ];
}
export const labels = [
  "Safe moves",
  "Tactics found",
  "Wins from +2.5",
  "Time to spare",
  "Opening accuracy",
];
export function nextCycle(previous, seconds, clean, count) {
  const passed = clean === count && (!previous.best || seconds < previous.best);
  return {
    level: (previous.level || 0) + Number(passed),
    best: passed ? seconds : previous.best,
    last: { clean, count, seconds, passed },
  };
}
export function pickReply(rows, fen, style) {
  const usable = rows.filter((r) => r?.pv?.length);
  if (!usable.length) return null;
  const c = new Chess(fen),
    sign = c.turn() === "w" ? 1 : -1;
  const best = usable[0];
  if (best.mate) return best;
  const score = (r) => {
    const gap = (best.score - r.score) * sign;
    if (gap > 90 || r.mate) return -Infinity;
    const m = new Chess(fen).move(r.pv[0]),
      check = m.san.includes("+"),
      capture = !!m.captured;
    const center = ["d4", "e4", "d5", "e5"].includes(m.to);
    const styleBonus =
      {
        Attacker: check ? 80 : capture ? 40 : 0,
        Defender: m.san.startsWith("O-O") ? 90 : capture ? 42 : 0,
        Trickster: check || m.piece === "n" ? 65 : 0,
        Strategist: center ? 65 : "bn".includes(m.piece) ? 30 : 0,
        Rival: 0,
      }[style] || 0;
    return styleBonus - gap;
  };
  return usable.sort((a, b) => score(b) - score(a))[0];
}
export async function verifyMove(fen, uci, w = worker()) {
  try {
    const rows = await w.run(fen, 5, "depth 13 movetime 1000");
    return acceptable(rows.filter(Boolean), uci, new Chess(fen).turn());
  } finally {
    w.stop();
  }
}
