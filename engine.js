import { Chess } from "chess.js";
export function parse(pgn, source, user) {
  return pgn
    .trim()
    .split(/\n(?=\s*\[Event ")/)
    .filter((x) => x.trim())
    .map((raw) => {
      if (!raw.trim().startsWith("["))
        throw Error('Invalid PGN. Expected tags like [White "Name"].');
      const c = new Chess();
      c.loadPgn(raw.trim());
      const h = c.getHeaders(),
        moves = c.history({ verbose: true });
      if (!moves.length) throw Error("No moves found");
      let clocks = [...raw.matchAll(/\[%clk ([\d:.]+)\]/g)].map((m) =>
        m[1].replace(/^0:/, ""),
      );
      return {
        raw,
        source,
        user,
        h,
        moves,
        clocks,
        id: source + user + raw,
        fen: [moves[0].before, ...moves.map((m) => m.after)],
      };
    });
}
export function engine(send, listen) {
  let current;
  listen((line) => {
    if (!current) return;
    const m = line.match(
      /^info depth (\d+).*multipv (\d+) score (cp|mate) (-?\d+).* pv (.*)/,
    );
    if (m) {
      const [, d, n, type, v, pv] = m,
        mate = type === "mate" ? current.sign * v : 0;
      current.rows[n - 1] = {
        d: +d,
        mate,
        score: mate ? Math.sign(mate) * 2000 : v * current.sign,
        pv: pv.trim().split(" ").slice(0, 12),
      };
      current.update?.([...current.rows]);
    }
    if (line.startsWith("bestmove")) current.resolve(current.rows);
  });
  send("uci");
  return (fen, n, limit, update) =>
    new Promise((resolve) => {
      const c = new Chess(fen),
        sign = c.turn() === "w" ? 1 : -1;
      if (c.isGameOver())
        return resolve([
          { score: c.isCheckmate() ? -sign * 2000 : 0, pv: [], d: 0 },
        ]);
      current = { resolve, sign, rows: [], update };
      send("setoption name MultiPV value " + n);
      send("position fen " + fen);
      send("go " + limit);
    });
}
export const worker = () => {
  const w = new Worker(window.fish || "/stockfish-19-lite-single.js");
  return {
    run: engine(
      (s) => w.postMessage(s),
      (fn) => (w.onmessage = (e) => fn(e.data)),
    ),
    stop: () => w.terminate(),
  };
};
export function line(fen, pv = []) {
  const c = new Chess(fen),
    out = [];
  for (const u of pv) {
    try {
      out.push(c.move(u));
    } catch {
      break;
    }
  }
  return out;
}
export const names = [
  "Brilliant",
  "Great",
  "Best",
  "Excellent",
  "Good",
  "Theoretical",
  "Inaccuracy",
  "Mistake",
  "Miss",
  "Blunder",
];
export const colors = [
  "#36b7b0",
  "#479de4",
  "#83b544",
  "#9abe63",
  "#90ad75",
  "#c99553",
  "#e6ac30",
  "#eb862f",
  "#ed6951",
  "#da4038",
];
export const value = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const win = (s) => 100 / (1 + Math.exp(-s / 275));
const evaluations = new WeakMap();
export function grades(g, data, book) {
  let opening = "",
    seq = "";
  const result = g.moves.map((m, i) => {
    seq += (i ? " " : "") + m.san;
    const theory = book.get(seq);
    if (theory) opening = theory;
    const a = data[i],
      b = data[i + 1],
      side = m.color === "w" ? 1 : -1;
    if (!a || !b) return {};
    let loss = Math.max(0, side * (win(a.score) - win(b.score))),
      best = m.lan === a.pv[0];
    if (best) loss = 0;
    let cached = evaluations.get(b);
    if (cached?.move === m && cached.before === a && cached.theory === theory)
      return cached.result;
    const sac =
      value[m.piece] > (value[m.captured] || 0) + 1 &&
      (b.pv[0]?.slice(2, 4) === m.to ||
        new Chess(m.after)
          .moves({ verbose: true })
          .some((x) => x.to === m.to && value[x.piece] < value[m.piece]));
    let grade = m.san.endsWith("#")
      ? 2
      : loss > 19
        ? 9
        : loss > 9 || (loss > 2.5 && m.captured && side * b.score < -100)
          ? 7
          : loss > 5 && a.score * side > 180
            ? 8
            : loss > 2.9
              ? 6
              : sac && side * b.score > 0
                ? 0
                : theory
                  ? 5
                  : best && m.san.includes("+")
                    ? 1
                    : best
                      ? 2
                      : loss < 1
                        ? 3
                        : 4;
    const item = { grade, acc: 100 * Math.exp(-loss * 0.048), loss };
    evaluations.set(b, { move: m, before: a, theory, result: item });
    return item;
  });
  return { result, opening };
}

// Compare only lines from the same MultiPV search, from the mover's perspective.
export function acceptable(rows, uci, color) {
  const a = rows[0],
    b = rows.find((row) => row?.pv?.[0] === uci);
  if (!a || !b || b.d < 8 || b.d < a.d - 1) return false;
  const sign = color === "w" ? 1 : -1;
  if (a.mate || b.mate) return b.mate * sign > 0;
  return (a.score - b.score) * sign <= 25;
}
export function describeLine(m) {
  if (!m) return "";
  if (m.san.endsWith("#")) return "Checkmate. There’s no legal reply.";
  if (new Chess(m.before).moves().length === 1)
    return "This is the only legal move.";
  const next = new Chess(m.after);
  if (next.isStalemate())
    return "Stalemate. The side to move has no legal move and is not in check.";
  if (next.isDraw()) return "This position is drawn.";
  if (next.inCheck() && next.moves().length === 1)
    return "Check. There is only one legal reply.";
  return "";
}
