import { Chess } from "chess.js";
import {
  parse,
  grades,
  accuracy,
  performance,
  phases,
  worker,
  win,
  value,
  names,
} from "./engine.js";
import { explain } from "./tactics.js";

export const topics = [
  "Blunders",
  "Tactics",
  "Conversion",
  "Clock",
  "Openings",
];
export const lessons = {
  Blunders: [
    "Check the reply",
    "Before committing, imagine your piece on its destination. Look for every check, capture and threat your opponent gains. Which defender just moved away?",
  ],
  Tactics: [
    "Find the forcing move",
    "List checks first, then captures and double attacks. Calculate the strongest reply before counting material. Look for a second target behind the first.",
  ],
  Conversion: [
    "Protect the advantage",
    "Identify the opponent’s best source of counterplay. Compare a simplifying trade with an active move. Check the resulting pawn ending before exchanging the last pieces.",
  ],
  Clock: [
    "Spend time where it matters",
    "At a critical position, name two candidates and check one reply to each. In time trouble, prioritize king safety and loose pieces over finding a perfect move.",
  ],
  Openings: [
    "Develop with a purpose",
    "Check the last move’s threat. Fight for the center, develop a minor piece with tempo and make a route to castle. Calculate before chasing a pawn.",
  ],
};
export const sideOf = (g, user = g.user) =>
  ["White", "Black"].find(
    (k) => g.h[k]?.toLowerCase() === user.trim().toLowerCase(),
  );
export const keyOf = (g) =>
  JSON.stringify([
    g.source,
    g.user.toLowerCase(),
    g.h.Link || g.h.Site,
    g.h.Date,
    g.h.UTCTime,
    g.h.White,
    g.h.Black,
    g.moves.map((m) => m.lan).join(""),
  ]);
export async function collect(source, user, signal, fetcher = fetch) {
  const chess = source === "Chess.com",
    player = encodeURIComponent(user.trim().toLowerCase()),
    base = "https://api.chess.com/pub/player/" + player + "/games/";
  async function request(url) {
    const r = await fetcher(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
      headers: {
        Accept: chess ? "application/json" : "application/x-chess-pgn",
      },
    });
    if (!r.ok)
      throw Error(
        r.status === 429
          ? "Rate limit reached. Try again in a minute."
          : r.status === 404
            ? "Check the username and provider."
            : "Archive unavailable (" + r.status + "). Try again later.",
      );
    return r;
  }
  const months = chess
    ? (await (await request(base + "archives")).json()).archives
        .map((x) => x.match(/\d{4}\/\d{2}$/)?.[0])
        .filter(Boolean)
        .sort()
        .reverse()
    : [""];
  const selected = new Map();
  for (const month of months) {
    const res = await request(
      chess
        ? base + month
        : "https://lichess.org/api/games/user/" +
            player +
            "?clocks=true&opening=true&max=100&perfType=bullet,blitz,rapid,classical,correspondence",
    );
    const batch = chess
      ? (await res.json()).games
          .filter((g) => g.rules === "chess")
          .reverse()
          .sort((a, b) => b.end_time - a.end_time)
          .map((g) => g.pgn)
      : (await res.text()).replace(/\r/g, "").split(/\n(?=\[Event ")/);
    for (const raw of batch) {
      signal.throwIfAborted();
      try {
        const [g] = parse(raw, source, user);
        if (
          !sideOf(g) ||
          !["1-0", "0-1", "1/2-1/2"].includes(g.h.Result) ||
          (g.h.Variant && !/^standard$/i.test(g.h.Variant))
        )
          continue;
        selected.set(keyOf(g), g);
      } catch {
        continue;
      }
      if (selected.size === 20) return [...selected.values()];
    }
  }
  if (!selected.size)
    throw Error("No completed standard games found for this player.");
  return [...selected.values()];
}

// Scan every position. Recheck large swings on both sides of the move.
export async function scan(batch, existing, signal, progress) {
  const cache = new Map(
    existing
      .filter((g) => g.data?.length === g.fen.length)
      .map((g) => [keyOf(g), g]),
  );
  if (batch.every((g) => cache.has(keyOf(g))))
    return batch.map((g) => cache.get(keyOf(g)));
  const w = worker(),
    stop = () => w.stop();
  signal.addEventListener("abort", stop);
  async function evaluate(fen, limit) {
    signal.throwIfAborted();
    const [row] = await w.run(fen, 1, limit);
    signal.throwIfAborted();
    if (!row) throw Error("Stockfish stopped. Try again with fewer tabs open.");
    return row;
  }
  try {
    const out = [];
    for (const game of batch) {
      const saved = cache.get(keyOf(game));
      if (saved) {
        out.push(saved);
        continue;
      }
      const data = [];
      for (const fen of game.fen) {
        progress(out.length, data.length, game.fen.length);
        data.push(await evaluate(fen, "depth 12 movetime 70"));
      }
      const check = new Set();
      game.moves.forEach((m, i) => {
        if (
          m.lan !== data[i].pv[0] &&
          (m.color === "w" ? 1 : -1) *
            (win(data[i].score) - win(data[i + 1].score)) >
            8
        ) {
          check.add(i);
          check.add(i + 1);
        }
      });
      for (const i of check)
        data[i] = await evaluate(game.fen[i], "depth 15 movetime 220");
      out.push({ ...game, data, reviewedAt: Date.now() });
    }
    return out;
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
  }
}
export function pace(tc) {
  if (!/^\d+(?:\+\d+)?$/.test(tc || "")) return "Other";
  const [base, inc = 0] = tc.split("+").map(Number),
    duration = base + 40 * inc;
  return duration < 180
    ? "Bullet"
    : duration < 600
      ? "Blitz"
      : duration < 1800
        ? "Rapid"
        : "Classical";
}
const seconds = (s) =>
  s ? s.split(":").reduce((a, b) => a * 60 + Number(b), 0) : null;
export const mean = (a) => {
  const valid = a.filter(Number.isFinite);
  return valid.length ? valid.reduce((s, x) => s + x, 0) / valid.length : null;
};
function motif(move, row) {
  if (move.san.endsWith("#")) return "Checkmate";
  if (
    row.mate &&
    Math.abs(row.mate) <= 3 &&
    row.mate * (move.color === "w" ? 1 : -1) > 0
  )
    return "Forced mate";
  if (move.promotion) return "Promotion";
  const detail = explain(move);
  if (detail.includes(" forks ")) return "Fork";
  if (detail.includes(" pins ")) return "Pin";
  if (move.captured && value[move.captured] >= 3) {
    const c = new Chess(move.after);
    if (!c.moves({ verbose: true }).some((m) => m.to === move.to))
      return "Loose piece";
    if (value[move.piece] < value[move.captured]) return "Favorable capture";
  }
  return "";
}
export function summarize(g, book) {
  const { h, data, moves } = g,
    white = sideOf(g) === "White",
    color = white ? "w" : "b",
    sign = white ? 1 : -1;
  const result =
    h.Result === "1/2-1/2"
      ? "Draw"
      : (h.Result === "1-0") === white
        ? "Win"
        : "Loss";
  const { result: marks, opening } = grades(g, data, book),
    end = phases(moves, book)[0][2];
  const scores = ["w", "b"].map((c) => Number(accuracy(moves, marks, c)));
  const elo = performance(h, ...scores, moves.length)?.[white ? 0 : 1] ?? null;
  const turns = [],
    base = parseFloat(h.TimeControl),
    limit = Math.min(60, base * 0.1);
  let winning = false;
  for (const [i, m] of moves.entries()) {
    if (m.color !== color) continue;
    const mark = marks[i],
      a = data[i],
      b = data[i + 1];
    if (a.score * sign >= 250) winning = true;
    if (mark.forced || !a.pv[0]) continue;
    const best = new Chess(m.before).move(a.pv[0]),
      type = motif(best, a);
    const clock = seconds(g.clocks[i - 2]),
      timed = clock != null && base > 0 && base <= 86400;
    const found =
      m.lan === best.lan ||
      (mark.loss <= 1 &&
        type &&
        (motif(m, b) === type ||
          (type === "Forced mate" && b.mate * sign > 0)));
    const reply =
      b.pv[0] && mark.loss >= 3 ? new Chess(m.after).move(b.pv[0]) : null;
    const allowed = reply ? motif(reply, b) : "";
    const tags = [];
    if (mark.grade === 9) tags.push("Blunders");
    if ((type && (found || mark.loss >= 3)) || allowed) tags.push("Tactics");
    if (a.score * sign >= 250) tags.push("Conversion");
    if (timed && clock <= limit) tags.push("Clock");
    if (i < end) tags.push("Openings");
    turns.push({
      g,
      i,
      m,
      best,
      type: found || mark.loss >= 3 ? type : "",
      allowed,
      reply,
      found: !!found,
      tags,
      clock: timed ? clock : null,
      grade: names[mark.grade],
      loss: mark.loss,
      acc: mark.acc,
      result,
    });
  }
  return {
    g,
    turns,
    winning,
    result,
    pace: pace(h.TimeControl),
    opening: opening || h.Opening || h.ECO || "Unclassified",
    rating: Number(h[sideOf(g) + "Elo"]) || null,
    elo,
    acc: scores[white ? 0 : 1],
    opponent: h[white ? "Black" : "White"],
    date: (h.UTCDate || h.Date || "").replaceAll(".", "-"),
  };
}
export const dayKey = (d = new Date()) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export function daily(rows, date) {
  const pool = rows
    .flatMap((r) => r.turns)
    .filter((t) => t.loss >= 3)
    .sort((a, b) => b.loss - a.loss);
  const seen = new Set();
  const unique = pool.filter((t) => {
    const position = t.m.before.split(" ").slice(0, 4).join(" ");
    if (seen.has(position)) return false;
    seen.add(position);
    return true;
  });
  const weight = (k) =>
    unique.filter((t) => t.tags.includes(k)).reduce((s, t) => s + t.loss, 0);
  const ranked = [...topics]
    .sort((a, b) => weight(b) - weight(a))
    .filter((k) => weight(k) > 0);
  const day = Math.floor(Date.parse(date) / 86400000);
  const focus = ranked[day % Math.min(3, ranked.length)] || "Blunders";
  const rotate = (a) =>
    a.length ? a.slice(day % a.length).concat(a.slice(0, day % a.length)) : [];
  const drills = [
    ...rotate(unique.filter((t) => t.tags.includes(focus))),
    ...rotate(unique.filter((t) => !t.tags.includes(focus))),
  ].slice(0, 3);
  return { focus, drills };
}
