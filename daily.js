import { Chess } from "chess.js";
// Each position has a second, independent variation for Black.
export const library = [
  [
    "Back-rank mate",
    "The king is trapped behind its own pawns. Check along the back rank.",
    "The rook covers the back rank and the pawns block the exits.",
    ["6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1", "e1e8"],
    ["3r2k1/5ppp/8/8/8/8/PPP5/1K6 b - - 0 1", "d8d1"],
  ],
  [
    "Queen and king",
    "Bring the queen next to the enemy king with support from your own king.",
    "Your king protects the queen while she covers every escape square.",
    ["7k/8/5K2/8/8/8/6Q1/8 w - - 0 1", "g2g7"],
    ["8/8/8/8/8/2k5/7q/K7 b - - 0 1", "h2b2"],
  ],
  [
    "Smothered mate",
    "The king has no escape squares. Which piece can jump over its defenders?",
    "The knight jumps in with check and the king is boxed in by its own pieces.",
    ["6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1", "g5f7"],
    ["4k3/8/8/8/1n6/8/PP6/KR6 b - - 0 1", "b4c2"],
  ],
  [
    "Ladder mate",
    "One rook cuts off the king. Use the other rook to finish the job.",
    "The two rooks cover adjacent ranks, leaving the king nowhere to go.",
    ["5k2/R7/8/8/8/8/8/1R4K1 w - - 0 1", "b1b8"],
    ["5kr1/8/8/8/8/8/7r/2K5 b - - 0 1", "g8g1"],
  ],
  [
    "Knight support",
    "The knight guards a square next to the king. Can your queen use it?",
    "The knight protects the queen, so the king cannot capture her.",
    ["7k/8/4N3/8/8/8/6Q1/4K3 w - - 0 1", "g2g7"],
    ["4k3/1q6/8/8/8/3n4/8/K7 b - - 0 1", "b7b2"],
  ],
  [
    "Queen on the edge",
    "Use your queen to control the edge. Watch how the king helps.",
    "Your king covers the adjacent rank while the queen gives check from a distance.",
    ["4k3/8/4K3/8/8/8/Q7/8 w - - 0 1", "a2a8"],
    ["8/6q1/8/8/8/3k4/8/3K4 b - - 0 1", "g7g1"],
  ],
  [
    "Rook and king",
    "Your king blocks the way forward. Bring your rook to the edge.",
    "The rook controls the edge while your king covers the three escape squares.",
    ["3k4/8/3K4/8/7R/8/8/8 w - - 0 1", "h4h8"],
    ["8/8/8/1r6/8/5k2/8/5K2 b - - 0 1", "b5b1"],
  ],
];
export function starter(day) {
  const [name, tip, why, ...pair] = library[day % library.length];
  return {
    name,
    tip,
    why,
    positions: pair.map(([fen, lan]) => {
      const move = new Chess(fen).move(lan);
      return [fen, move.color === "w" ? "White" : "Black", move.from, move.to];
    }),
  };
}
