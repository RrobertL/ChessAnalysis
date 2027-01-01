import { Chess } from "chess.js";
import { sideOf } from "./report.js";
import { grades } from "./engine.js";
const normalize = (s) =>
  s
    .normalize("NFD")
    .replace(/\p{M}|['’]|\d+\./gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
export function catalog(book) {
  return [...book]
    .filter(([seq, name]) => seq && name && seq !== "pgn")
    .map(([seq, name]) => ({ seq, name, words: normalize(name + " " + seq) }))
    .sort((a, b) => a.seq.length - b.seq.length);
}
export function searchLines(entries, query) {
  const q = normalize(query);
  if (!q) return [];
  const words = q.split(" ");
  if (words.every((w) => /^[kqrbn]?[a-h][1-8]$/.test(w)))
    return entries.filter((e) => normalize(e.seq + " ").startsWith(q));
  return entries
    .filter((e) => words.every((w) => e.words.includes(w)))
    .sort(
      (a, b) => Number(b.words.startsWith(q)) - Number(a.words.startsWith(q)),
    );
}
export function bookLine(book, seq, side) {
  if (!book.has(seq)) return null;
  const c = new Chess(),
    fen = [c.fen()],
    moves = [];
  try {
    for (const san of seq.split(" ")) {
      moves.push(c.move(san));
      fen.push(c.fen());
    }
  } catch {
    return null;
  }
  const i = side === "White" ? 0 : 1;
  if (!moves[i]) return null;
  const name = book.get(seq),
    id = "book:" + side + ":" + seq;
  return {
    id,
    i,
    seq,
    errors: 0,
    row: {
      moves,
      side,
      color: moves[i].color,
      name,
      family: name.split(":")[0],
      errors: [],
      g: { fen },
    },
  };
}
export function openingName(moves, book) {
  let seq = "",
    name = "";
  for (const m of moves) {
    seq += (seq ? " " : "") + m.san;
    name = book.get(seq) || name;
  }
  return name;
}
const position = (f) => f.split(" ").slice(0, 4).join(" ");
export function followUp(item, record, games, book) {
  if (!record?.learnedOn || !item.errors) return null;
  const anchor = position(item.row.g.fen[item.i]);
  let seen = 0,
    errors = 0;
  for (const g of games) {
    const date = (g.h.UTCDate || g.h.Date || "").replaceAll(".", "-");
    if (
      !/^\d{4}-\d\d-\d\d$/.test(date) ||
      date <= record.learnedOn ||
      sideOf(g) !== item.row.side ||
      g.data?.length !== g.fen.length
    )
      continue;
    const i = g.moves
      .slice(0, 30)
      .findIndex((m) => position(m.before) === anchor);
    if (i < 0) continue;
    const result = grades(g, g.data, book).result[i];
    if (result.grade == null) continue;
    seen++;
    if (result.grade >= 6) errors++;
  }
  return { seen, errors };
}
