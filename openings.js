import { Chess } from "chess.js";
import { grades, phases, line, acceptable } from "./engine.js";
import { sideOf, dayKey } from "./report.js";
import { dayNumber } from "./coaching.js";
import { explain } from "./tactics.js";

const position = (fen) => fen.split(" ").slice(0, 4).join(" ");
const sequence = (moves) => moves.map((m) => m.san).join(" ");
export const notation = (m) =>
  m.before.split(" ")[5] + (m.color === "w" ? ". " : "… ") + m.san;

export function openingGame(g, book) {
  const side = sideOf(g);
  if (
    !side ||
    !g.moves.length ||
    g.data?.length !== g.fen.length ||
    g.fen[0] !== new Chess().fen()
  )
    return null;
  const color = side === "White" ? "w" : "b";
  const { result, opening } = grades(g, g.data, book);
  const end = phases(g.moves, book)[0][2];
  const moves = g.moves.slice(0, end);
  const mine = moves
    .map((m, i) => i)
    .filter(
      (i) =>
        moves[i].color === color && g.data[i].pv?.length && !result[i].forced,
    );
  if (!mine.length) return null;
  const errors = mine.filter(
    (i) => result[i].grade >= 6 && moves[i].lan !== g.data[i].pv[0],
  );
  const name = opening || g.h.Opening || sequence(moves.slice(0, 2));
  const family = name.split(":")[0];
  const depth = moves.findLastIndex((m, i) =>
    book.has(sequence(moves.slice(0, i + 1))),
  );
  const choices = errors.length
    ? errors
    : [mine.findLast((i) => i <= Math.max(depth, 5)) ?? mine[0]];
  return {
    g,
    side,
    color,
    name,
    family,
    end,
    rating: Number(g.h[side + "Elo"]) || null,
    errors,
    choices,
    result,
    moves,
  };
}

export function repertoire(games, book) {
  const groups = new Map();
  for (const game of games) {
    const row = openingGame(game, book);
    if (!row) continue;
    const key = row.side + " " + row.family;
    if (!groups.has(key))
      groups.set(key, {
        key,
        side: row.side,
        name: row.family,
        games: 0,
        errors: 0,
        lines: new Map(),
      });
    const group = groups.get(key);
    group.games++;
    if (row.errors.length) group.errors++;
    for (const i of row.choices) {
      const id = position(row.g.fen[i]) + " " + row.g.data[i].pv[0];
      const prev = group.lines.get(id);
      const loss = row.result[i].loss;
      const item = {
        id,
        row,
        i,
        loss,
        errors: (prev?.errors || 0) + Number(row.errors.length > 0),
        count: (prev?.count || 0) + 1,
      };
      if (prev && prev.loss > loss)
        Object.assign(item, { row: prev.row, i: prev.i, loss: prev.loss });
      group.lines.set(id, item);
    }
  }
  return [...groups.values()]
    .map((group) => ({
      ...group,
      lines: [...group.lines.values()].sort(
        (a, b) => b.errors - a.errors || b.loss - a.loss,
      ),
    }))
    .sort((a, b) => b.errors - a.errors || b.games - a.games);
}

export function studyLine(item, pv = item.row.g.data[item.i].pv) {
  const { row, i } = item;
  const start = (row.errors.filter((j) => j < i).at(-1) ?? -1) + 1;
  const follow = line(
    row.g.fen[i],
    pv.slice(0, Math.min(5, Math.max(1, row.end - i))),
  );
  if (follow.at(-1)?.color !== row.color) follow.pop();
  const moves = [...row.moves.slice(0, i), ...follow];
  return {
    moves,
    start,
    first: moves.findIndex((m, j) => j >= start && m.color === row.color),
    key: item.id + "|" + follow.map((m) => m.lan).join(" "),
  };
}

// Require the exact position, a named book continuation and equal-depth engine evidence.
export function familiar(item, games, book, rows) {
  const { row, i } = item;
  const here = position(row.g.fen[i]);
  const counts = new Map();
  for (const g of games) {
    if (sideOf(g) !== row.side) continue;
    const m = g.moves.slice(0, 30).find((m) => position(m.before) === here);
    if (m) counts.set(m.lan, (counts.get(m.lan) || 0) + 1);
  }
  const best = rows[0];
  if (!best || best.d < 10 || best.mate) return null;
  for (const [lan, count] of [...counts].sort((a, b) => b[1] - a[1])) {
    if (
      count < 2 ||
      lan === best.pv[0] ||
      (row.errors.includes(i) && lan === row.moves[i].lan) ||
      count <= (counts.get(best.pv[0]) || 0)
    )
      continue;
    const alt = rows.find((r) => r?.pv?.[0] === lan && r.d === best.d);
    if (
      !alt ||
      alt.mate ||
      !acceptable(rows, lan, row.color) ||
      alt.score * (row.color === "w" ? 1 : -1) < -65
    )
      continue;
    const m = line(row.g.fen[i], [lan])[0];
    if (!m) continue;
    const prefix = sequence([...row.moves.slice(0, i), m]);
    const entry = book.has(prefix)
      ? [prefix, book.get(prefix)]
      : [...book].find(([key]) => key?.startsWith(prefix + " "));
    if (entry) return { m, count, name: entry[1], pv: alt.pv };
  }
  return null;
}

const plans = [
  [
    /Sicilian/i,
    "In the Open Sicilian, use the half-open d-file and develop quickly. If Black delays castling, look for a central break before launching a pawn attack.",
    "Use the half-open c-file to pressure c2. Prepare …d5 to challenge White’s center when your pieces support it.",
  ],
  [
    /French/i,
    "Support the head of your pawn chain. If Black plays …c5, count the defenders of d4 before attacking on the kingside.",
    "Pressure d4 with …c5 and …Nc6. Once your king is safe, …f6 can undermine a pawn on e5.",
  ],
  [
    /Caro.Kann/i,
    "Keep space in the center and develop with tempo against Black’s light-square bishop. Watch for …c5.",
    "Develop the light-square bishop before …e6 when possible. Attack the base of White’s center with …c5.",
  ],
  [
    /Ruy Lopez|Spanish/i,
    "Use Re1 to reinforce e4, then prepare c3 and d4. Retreat the bishop if it is chased rather than trading automatically.",
    "Secure e5 before expanding on the queenside. Challenge d4 with …d5 when the center is ready to open.",
  ],
  [
    /Italian|Bishop.s Opening|Evans/i,
    "The bishop on c4 eyes f7. Prepare c3 and d4 or build slowly with d3, then bring a rook to e1.",
    "Watch f7 and castle early. Look for …d5 when White’s bishop on c4 can be attacked with tempo.",
  ],
  [
    /London/i,
    "Support d4 with e3 and c3, then look for Ne5. Keep an eye on b2 when Black’s queen reaches b6.",
    "Challenge d4 with …c5. Use …Qb6 to put pressure on b2 once the bishop leaves c1.",
  ],
  [
    /Queen.s Gambit|Slav|Catalan/i,
    "Use c4 to challenge d5. If Black captures, develop before spending time winning the pawn back.",
    "Watch the tension on d5. Free your pieces with …c5 or …e5 when the break is supported.",
  ],
  [
    /King.s Indian|Pirc|Modern Defense/i,
    "Use your central space to develop freely. Watch for …e5 or …c5 before pushing more pawns.",
    "Give the bishop on g7 a long diagonal. Prepare …e5 or …c5 to attack the pawn center.",
  ],
  [
    /Philidor/i,
    "Use d4 to challenge e5. If Black trades, develop with the recapture and use the open d-file.",
    "Keep e5 supported and develop the kingside. Avoid blocking the light-square bishop before finding it a route.",
  ],
  [
    /Scandinavian/i,
    "Develop with tempo if Black recaptures on d5 with the queen. Occupy the center with d4.",
    "Choose a safe retreat for the queen and develop the queenside bishop before closing the diagonal with …e6.",
  ],
  [
    /Scotch/i,
    "Use the open center to develop both bishops. Keep the knight on d4 supported against …Bc5.",
    "Attack the knight on d4 with tempo and look for …d5 before White finishes developing.",
  ],
  [
    /Indian|Grünfeld/i,
    "Support the pawn center and finish kingside development before expanding. Watch for pressure along the long diagonal.",
    "Challenge White’s center with a supported …c5 or …d5. Develop your bishops toward the central pawns.",
  ],
];
export function strategy(name, color, fen) {
  const match = plans.find(([re]) => re.test(name));
  if (match) return match[color === "w" ? 1 : 2];
  const board = new Chess(fen);
  const center = ["d4", "e4", "d5", "e5"].filter(
    (s) => board.get(s)?.color === color,
  );
  return center.length
    ? "Keep " +
        center.join(" and ") +
        " supported. Develop a minor piece toward the center and check which pawn exchange would open a file for your rook."
    : "Challenge the center with a supported pawn break. Bring a knight toward d4 or e4 and get your king safe before opening files.";
}
export function purpose(m) {
  if (m.san.startsWith("O-O"))
    return "Castling shelters the king and connects the rook to the center.";
  if (m.captured || /[+#]/.test(m.san))
    return explain(m) || "Count the recaptures before accepting this exchange.";
  if (m.piece === "p" && /^[de][45]$/.test(m.to))
    return "The pawn takes central space. Check which adjacent squares it controls before the next exchange.";
  if (m.piece === "n" && ["f3", "c3", "f6", "c6"].includes(m.to))
    return (
      "The knight develops toward the center and helps control " +
      { f3: "e5 and d4", c3: "d5 and e4", f6: "e4 and d5", c6: "d4 and e5" }[
        m.to
      ] +
      "."
    );
  return (
    explain(m) ||
    "Check which squares this move controls and what it leaves undefended."
  );
}
export function scheduleLine(old, clean, today = dayKey()) {
  const day = dayNumber(today);
  if (clean && old?.clean && old.due > day) return old;
  const level = clean ? Math.min(5, (old?.level || 0) + 1) : 0;
  return { level, clean, due: day + [1, 1, 3, 7, 14, 30][level], last: today };
}
export function strength(rating) {
  const skill = Math.max(0, Math.min(18, Math.round((rating - 800) / 90)));
  return {
    skill,
    limit:
      "depth " + Math.min(15, 4 + Math.floor(skill * 0.65)) + " movetime 650",
  };
}
export function openingOver(moves, book) {
  if (moves.length >= 30 || new Chess(moves.at(-1).after).isGameOver())
    return true;
  const pieces = moves
    .at(-1)
    .after.split(" ")[0]
    .replace(/[^qrbn]/gi, "");
  if (pieces.length <= 6) return true;
  return moves.length >= 16 && !book.has(sequence(moves));
}
