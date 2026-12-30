// Input: CSV from https://database.lichess.org/#puzzles (CC0), first 100,000 lines.
// Lichess supplies a position BEFORE the opponent move. Keep only the playable position.
import { readFileSync, writeFileSync } from "node:fs";
import { Chess } from "chess.js";
const rows = [],
  seen = new Set(),
  games = new Set(),
  counts = Array(6).fill(0);
for (const row of readFileSync(process.argv[2], "utf8")
  .trim()
  .split(/\r?\n/)
  .slice(1)) {
  const [id, fen, line, rating, dev, pop, plays, tags, url] = row.split(",");
  const game = url.split("/")[4],
    moves = line.split(" ");
  if (
    +dev > 95 ||
    +pop < 85 ||
    +plays < 300 ||
    moves.length > 8 ||
    +rating > 2450 ||
    games.has(game)
  )
    continue;
  const group = [
    /mateIn1\b/,
    /mateIn[23]/,
    /fork/,
    /pin\b|skewer|deflection|discoveredAttack|attraction/,
    /defensiveMove|hangingPiece|trappedPiece/,
    /endgame/,
  ].findIndex((t) => t.test(tags));
  if (group < 0 || counts[group] >= 2000) continue;
  const c = new Chess(fen);
  c.move(moves.shift());
  const key = c.fen().split(" ").slice(0, 4).join(" ");
  if (seen.has(key)) continue;
  const position = c.fen();
  for (const u of moves) c.move(u);
  if (group < 2 && !c.isCheckmate()) throw Error(id);
  const motif =
    tags
      .split(" ")
      .find((t) =>
        [
          "pin",
          "skewer",
          "deflection",
          "discoveredAttack",
          "attraction",
          "defensiveMove",
          "hangingPiece",
          "trappedPiece",
          "promotion",
          "advancedPawn",
          "backRankMate",
          "smotheredMate",
        ].includes(t),
      ) || "";
  rows.push([id, position, moves, +rating, group, motif]);
  counts[group]++;
  games.add(game);
  seen.add(key);
  if (rows.length === 12000) break;
}
console.log(counts);
writeFileSync("public/puzzles.json", JSON.stringify(rows));
