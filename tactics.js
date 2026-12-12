import { Chess } from "chess.js";
const piece = {
  p: "pawn",
  b: "bishop",
  n: "knight",
  r: "rook",
  q: "queen",
  k: "king",
};
export function explain(m) {
  if (!m) return "";
  if (["O-O", "O-O-O"].includes(m.san.replace(/[+#]/, "")))
    return (
      "Castling moves the king to " +
      m.to +
      " and brings the rook toward the center."
    );
  if (m.promotion)
    return "The pawn promotes to a " + piece[m.promotion] + " on " + m.to + ".";
  let c = new Chess(m.after),
    opp = c.turn(),
    targets = c
      .board()
      .flat()
      .filter(
        (t) =>
          t &&
          t.color === opp &&
          t.type !== "p" &&
          c.attackers(t.square, m.color).includes(m.to),
      );
  let subject = "The " + piece[m.piece] + " on " + m.to;
  if (targets.length > 1)
    return (
      subject +
      " forks the " +
      targets.map((t) => piece[t.type] + " on " + t.square).join(" and the ") +
      "."
    );
  if (targets.length) {
    let t = targets[0];
    if (t.type === "k")
      return subject + " gives check. The next move must make the king safe.";
    return subject + " attacks the " + piece[t.type] + " on " + t.square + ".";
  }
  if (m.captured)
    return "You capture the " + piece[m.captured] + " on " + m.to + ".";
  if (
    "bn".includes(m.piece) &&
    m.from[1] === (m.color === "w" ? "1" : "8") &&
    Number(m.before.split(" ")[5]) < 12
  )
    return (
      "This develops the " +
      piece[m.piece] +
      " from its starting square to " +
      m.to +
      "."
    );
  const center = ["e4", "d4", "e5", "d5"].filter((s) =>
    c.attackers(s, m.color).includes(m.to),
  );
  if (center.length) return subject + " controls " + center.join(" and ") + ".";
  return "";
}
