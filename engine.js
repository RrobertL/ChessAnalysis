import { Chess } from "chess.js";
export function parse(pgn, source, user) {
  return pgn
    .replace(/\r\n?/g, "\n")
    .trim()
    .split(/\n(?=\s*\[Event ")/)
    .filter((x) => x.trim())
    .map((raw) => {
      raw = raw.trim();
      if (!raw.startsWith("[") && !/^\d+\./.test(raw))
        throw Error('Invalid PGN. Expected tags like [White "Name"].');
      const c = new Chess();
      c.loadPgn(raw.trim());
      const h = c.getHeaders(),
        moves = c.history({ verbose: true });
      if (!moves.length) throw Error("No moves found");
      const comments = new Map(
        c.getComments().map(({ fen, comment }) => [fen, comment]),
      );
      const clocks = moves.map(
        (m) =>
          comments
            .get(m.after)
            ?.match(/\[%clk ([\d:.]+)\]/)?.[1]
            ?.replace(/^0:/, "") || "",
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
    if (line.startsWith("bestmove")) {
      // At reduced skill Stockfish may play a different move from PV 1.
      const request = current;
      current = null;
      request.resolve(
        request.skill == null ? request.rows : line.split(/\s+/)[1],
      );
    }
  });
  send("uci");
  return (fen, n, limit, update, skill) =>
    new Promise((resolve) => {
      const c = new Chess(fen),
        sign = c.turn() === "w" ? 1 : -1;
      if (skill != null && c.isGameOver()) return resolve(null);
      if (c.isGameOver())
        return resolve([
          { score: c.isCheckmate() ? -sign * 2000 : 0, pv: [], d: 0 },
        ]);
      current = { resolve, sign, rows: [], update, skill };
      send("setoption name Skill Level value " + (skill ?? 20));
      send("setoption name MultiPV value " + n);
      send("position fen " + fen);
      send("go " + limit);
    });
}
export const worker = () => {
  const w = new Worker(window.fish || "/stockfish-19-lite-single.js");
  let finish;
  const search = engine(
    (s) => w.postMessage(s),
    (fn) => (w.onmessage = (e) => fn(e.data)),
  );
  w.onerror = () => finish?.([]);
  return {
    run(fen, n, limit, update, skill) {
      return new Promise((resolve) => {
        const timer = setTimeout(
          () => finish?.([]),
          limit.includes("movetime") ? 15000 : 60000,
        );
        finish = (rows) => {
          clearTimeout(timer);
          finish = null;
          resolve(rows);
        };
        search(fen, n, limit, update, skill).then(finish, () => finish?.([]));
      });
    },
    stop() {
      finish?.([]);
      w.terminate();
    },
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
function resultSwing(data, i, side) {
  return (
    data[i - 1] && side * (win(data[i].score) - win(data[i - 1].score)) > 15
  );
}
// Legal static exchange evaluation. Each side can decline a recapture.
// The initial capture counts, so a defended queen trade is not a queen sacrifice.
function exchangeGain(board, square, memo = new Map()) {
  const key = board.fen();
  if (memo.has(key)) return memo.get(key);
  let best = { gain: 0 };
  for (const from of board.attackers(square, board.turn())) {
    for (const capture of board.moves({ square: from, verbose: true })) {
      if (capture.to !== square || !capture.captured) continue;
      const proceeds =
        value[capture.captured] +
        (capture.promotion ? value[capture.promotion] - 1 : 0);
      if (proceeds <= best.gain) continue;
      const reply = exchangeGain(new Chess(capture.after), square, memo);
      const gain = proceeds - reply.gain;
      if (gain > best.gain) best = { gain, capture };
    }
  }
  memo.set(key, best);
  return best;
}

// Look for a legal, profitable acceptance even when the opponent declined.
// A discovered offer must expose material that wasn't already hanging.
export function sacrificeOffer(move) {
  if (move.promotion || move.san.endsWith("#")) return null;
  const taken = value[move.captured] || 0;
  const after = new Chess(move.after);
  const enemy = after.turn();
  let prior;
  function offer(square, piece) {
    if (value[piece] - taken < 2 || !after.isAttacked(square, enemy))
      return null;
    const { gain, capture } = exchangeGain(after, square);
    if (gain <= taken) return null;
    if (square !== move.to) {
      const parts = move.before.split(" ");
      parts[1] = enemy;
      parts[3] = "-";
      prior ??= new Chess(parts.join(" "));
      if (exchangeGain(prior, square).gain > 0) return null;
    }
    return {
      square,
      piece,
      cost: gain - taken,
      lan: capture.lan,
      san: capture.san,
    };
  }
  let strongest = offer(move.to, move.piece);
  for (const row of after.board()) {
    for (const p of row) {
      if (!p || p.color !== move.color || p.square === move.to) continue;
      if (value[p.type] - taken <= (strongest?.cost || 0)) continue;
      const exposed = offer(p.square, p.type);
      if (exposed && exposed.cost > (strongest?.cost || 0)) strongest = exposed;
    }
  }
  return strongest;
}
export function sacrificeCost(move) {
  return sacrificeOffer(move)?.cost || 0;
}
// Compare candidate moves at the same depth. Keep just enough evidence for a
// second-best gap and for recognizing sound alternatives in a saved game.
export function ranked(rows) {
  const first = rows[0];
  if (!first || first.d < 9) return first;
  const rivals = rows.slice(1).filter((r) => r?.d === first.d && r.pv?.length);
  if (!rivals.length) return first;
  return {
    ...first,
    rivals: rivals.map(({ score, mate, pv }) => ({ score, mate, lan: pv[0] })),
  };
}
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
    const runner = a.rivals?.[0],
      played = a.rivals?.find((r) => r.lan === m.lan);
    if (
      played &&
      !a.mate &&
      !b.mate &&
      !played.mate &&
      side * (a.score - played.score) <= 25 &&
      loss < 9
    )
      loss = Math.min(
        loss,
        Math.max(0, side * (win(a.score) - win(played.score))),
      );
    const gap = runner ? side * (win(a.score) - win(runner.score)) : null;
    const missedMate =
      a.mate * side > 0 && Math.abs(a.mate) <= 5 && !(b.mate * side > 0);
    // A different forced win is still a win, even when the mate takes longer.
    if (best || (a.mate * side > 0 && b.mate * side > 0)) loss = 0;
    let cached = evaluations.get(b);
    if (cached?.move === m && cached.before === a && cached.theory === theory)
      return cached.result;
    const forced = new Chess(m.before).moves().length === 1;
    if (forced || m.san.endsWith("#")) loss = 0;
    const sac =
      best && !forced && !(b.mate * side < 0) ? sacrificeOffer(m) : null;
    let grade = m.san.endsWith("#")
      ? 2
      : loss > 19
        ? 9
        : !forced && !best && missedMate && loss >= 3
          ? 8
          : loss > 9 ||
              (loss > 2.5 &&
                m.captured &&
                side * a.score >= -100 &&
                side * b.score < -100)
            ? 7
            : loss > 5 && a.score * side > 180
              ? 8
              : loss > 2.9
                ? 6
                : sac
                  ? 0
                  : theory
                    ? 5
                    : best &&
                        !forced &&
                        ((gap != null && gap >= 12 && side * a.score >= -100) ||
                          (gap == null &&
                            a.mate * side > 0 &&
                            Math.abs(a.mate) <= 4) ||
                          ((gap == null || gap >= 5) &&
                            i > 0 &&
                            resultSwing(data, i, side)))
                      ? 1
                      : best
                        ? 2
                        : loss < 1
                          ? 3
                          : 4;
    const item = {
      grade,
      sacrifice: sac,
      forced,
      gap,
      missedMate: !!missedMate && !best && !forced,
      acc: Math.max(
        0,
        Math.min(100, 103.1668 * Math.exp(-loss * 0.04354) - 3.1668),
      ),
      loss,
    };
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

// Use the material before each move so a trade belongs to the phase it ends.
export function phases(moves, book) {
  let middle = Math.min(16, moves.length),
    end = moves.length,
    seq = "";
  for (let i = 0; i < moves.length; i++) {
    const pieces = moves[i].before
      .split(" ")[0]
      .toLowerCase()
      .replace(/[^qrbn]/g, "");
    const material = [...pieces].reduce((n, p) => n + value[p], 0);
    if (material <= 20 || (!pieces.includes("q") && material <= 26)) {
      end = i;
      break;
    }
    seq += (i ? " " : "") + moves[i].san;
    if (i < 30 && book.has(seq)) middle = Math.max(middle, i + 1);
  }
  middle = Math.min(end, middle);
  return [
    ["Opening", 0, middle],
    ["Middlegame", middle, end],
    ["Endgame", end, moves.length],
  ];
}

// Blend the mean and harmonic mean to reflect costly errors without letting one
// blunder erase an otherwise strong game.
export function accuracy(moves, result, color, from = 0, to = moves.length) {
  let sum = 0,
    inverse = 0,
    n = 0;
  for (let i = from; i < Math.min(to, result.length); i++) {
    const r = result[i];
    if (moves[i].color !== color || r.acc == null || r.forced) continue;
    n++;
    sum += r.acc;
    inverse += 1 / Math.max(5, r.acc);
  }
  return n ? ((sum / n + Math.min(sum / n, n / inverse)) / 2).toFixed(1) : "–";
}

// A single-game estimate anchored to the players' ratings, never a rating change.
export function performance(headers, white, black, count) {
  const ratings = [headers.WhiteElo, headers.BlackElo]
    .map(Number)
    .filter((n) => n > 0 && n < 4000);
  if (!ratings.length || count < 16 || !Number.isFinite(+white + +black))
    return null;
  const baseline = ratings.reduce((a, b) => a + b, 0) / ratings.length;
  return [white, black].map(
    (a, i) =>
      Math.round(
        Math.min(3500, Math.max(100, baseline + (a - [black, white][i]) * 12)) /
          25,
      ) * 25,
  );
}

// Keep search scores internal. These broad labels describe a position,
// not a prediction of the result.
export function standing(row) {
  if (!Number.isFinite(row?.score)) return "Analyzing…";
  const side = row.score > 0 ? "White" : "Black";
  if (row.mate) return side + " can force mate";
  if (Math.abs(row.score) === 2000 && !row.pv?.length) return side + " wins";
  if (Math.abs(row.score) < 50) return "Even";
  return (
    side +
    (Math.abs(row.score) < 150
      ? " slightly better"
      : Math.abs(row.score) < 350
        ? " ahead"
        : " clearly ahead")
  );
}
export function openingStanding(value) {
  if (!Number.isFinite(value)) return "—";
  if (Math.abs(value) < 0.5) return "Even";
  return value > 0 ? "Ahead" : "Behind";
}
