import { Chess } from "chess.js";
import {
  ranked,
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
  Endgames: [
    "Activate your king",
    "Count the moves each passed pawn needs to promote. Before pushing, check whether your king can stop their fastest pawn or escort your own.",
  ],
  Middlegame: [
    "Improve your least active piece",
    "Find your worst piece and name a square where it could attack two targets. Check whether a pawn break or forcing move makes that route possible.",
  ],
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
  async function evaluate(fen, limit, count = 1) {
    signal.throwIfAborted();
    const row = ranked(await w.run(fen, count, limit));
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
        data[i] = await evaluate(game.fen[i], "depth 15 movetime 300", 3);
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
  if (detail.startsWith("Discovered check")) return "Discovered check";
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
  const ranges = phases(moves, book);
  let depth = 0,
    seq = "",
    spent = 0,
    prepTime = 0,
    measured = 0;
  const increment = Number(h.TimeControl?.split("+")[1] || 0);
  const turns = [],
    base = parseFloat(h.TimeControl),
    limit = Math.min(60, base * 0.1);
  let winning = false;
  for (const [i, m] of moves.entries()) {
    seq += (i ? " " : "") + m.san;
    if (book.has(seq)) depth = i + 1;
    if (m.color !== color) continue;
    const start = i < 2 ? base : seconds(g.clocks[i - 2]),
      finish = seconds(g.clocks[i]);
    if (
      start != null &&
      finish != null &&
      base > 0 &&
      base <= 86400 &&
      finish <= start + increment + 1
    ) {
      const time = Math.max(0, start + increment - finish);
      spent += time;
      measured++;
      if (i < end) prepTime += time;
    }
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
      defending: a.score * sign <= -100 || /[+#]/.test(moves[i - 1]?.san || ""),
      found: !!found,
      tags,
      phase: ranges.find(([, a, b]) => i >= a && i < b)?.[0],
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
    depth,
    exit: (sign * data[depth || end].score) / 100,
    prepTime: measured >= moves.length * 0.4 && spent > 0 ? prepTime : null,
    spent,
    side: white ? "White" : "Black",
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

const practiceIdeas = {
  Blunders: [
    [
      "Scan every loose piece",
      "Point to your least defended piece. After your intended move, count its attackers and defenders again.",
    ],
    [
      "Think from the other side",
      "Imagine your move on the board. What would you play against it? Test your opponent’s most forcing reply first.",
    ],
    [
      "Watch the opened line",
      "Trace the file, rank and diagonal behind the piece you want to move. Does it shield a more valuable target?",
    ],
  ],
  Tactics: [
    [
      "Find the second target",
      "Look for a check that also attacks a loose piece. Calculate your next capture after the king moves.",
    ],
    [
      "Remove a defender",
      "Find a piece guarding two targets. Can you force it away with a check or a trade?",
    ],
    [
      "Change the move order",
      "Before recapturing, look for an intermediate check or a stronger threat. Then calculate the recapture.",
    ],
  ],
  Openings: [
    [
      "Connect the rooks",
      "Find a safe path to castling. Which piece still blocks the back rank, and where can it develop with a threat?",
    ],
    [
      "Challenge the center",
      "Count who controls the central squares. Compare a pawn break with developing a piece toward the center.",
    ],
    [
      "Check the cost of a pawn",
      "Before grabbing a pawn, count the moves it takes to bring your piece back to safety. Could you castle instead?",
    ],
  ],
  Conversion: [
    [
      "Trade with a plan",
      "Before exchanging, picture the remaining pieces. Can your opponent force a draw in the resulting ending?",
    ],
    [
      "Take away the last threat",
      "Identify your opponent’s most active piece. Can you trade it or restrict its best square?",
    ],
    [
      "Give your king an exit",
      "Look for perpetual checks and back-rank threats. Secure an escape square before pushing for a win.",
    ],
  ],
  Clock: [
    [
      "Use the opponent’s time",
      "While waiting, predict their best reply and prepare a response. Recheck what changed before committing.",
    ],
    [
      "Recognize a turning point",
      "Reserve extra time for irreversible decisions such as pawn breaks and exchanges. Keep routine recaptures short.",
    ],
    [
      "Make a quick safety check",
      "When short on time, start with checks against your king. Check captures next, then choose a safe active move.",
    ],
  ],
  Middlegame: [
    [
      "Create an outpost",
      "Look for a square no enemy pawn can attack. Can a knight reach it safely?",
    ],
    [
      "Open a file",
      "Find a file your rook could use. Calculate whether a pawn trade would open it for you or your opponent.",
    ],
    [
      "Find a second weakness",
      "Identify the target your opponent already defends. Shift a piece toward another target and look for an overload.",
    ],
  ],
};
export function dailyLesson(subject, day) {
  const key = practiceIdeas[subject] ? subject : "Blunders";
  return [lessons[key], ...practiceIdeas[key]][(day || 0) % 4];
}

// Read headers before replaying moves so a large collection only requires
// full chess.js parsing for the player's most recent eligible games.
export function pgnArchive(raw) {
  const players = new Map();
  const entries = [];
  for (const text of raw
    .replace(/\r\n?/g, "\n")
    .trim()
    .split(/\n(?=\[Event\s+")/)) {
    const h = Object.fromEntries(
      [...text.matchAll(/^\[(\w+)\s+"([^"]*)"\]/gm)].map((m) => [m[1], m[2]]),
    );
    if (
      !h.White ||
      !h.Black ||
      !["1-0", "0-1", "1/2-1/2"].includes(h.Result) ||
      (h.Variant && !/^standard$/i.test(h.Variant))
    )
      continue;
    const sides = [h.White, h.Black].filter((x) => x !== "?");
    for (const player of sides)
      players.set(player, (players.get(player) || 0) + 1);
    entries.push({
      text,
      sides,
      stamp: (h.UTCDate || h.Date || "") + " " + (h.UTCTime || ""),
    });
  }
  if (!players.size)
    throw Error("Choose a PGN with player names and completed standard games.");
  return {
    players: [...players].sort((a, b) => b[1] - a[1]),
    entries: entries.sort((a, b) => b.stamp.localeCompare(a.stamp)),
  };
}
export async function readPlayerGames(archive, player, signal) {
  const unique = new Map();
  let count = 0;
  for (const { text, sides } of archive.entries) {
    if (!sides.includes(player)) continue;
    if (++count % 4 === 0)
      await new Promise((resolve) => setTimeout(resolve, 0));
    signal.throwIfAborted();
    try {
      const [g] = parse(text, "PGN", player);
      if (sideOf(g)) unique.set(keyOf(g), g);
    } catch {
      continue;
    }
    if (unique.size === 20) break;
  }
  if (!unique.size)
    throw Error(
      "No playable games for this name. Check the move notation in your PGN.",
    );
  return [...unique.values()];
}
