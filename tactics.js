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
  if (m.san.endsWith("#"))
    return "Checkmate. The king has no legal escape, capture or block.";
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
  if (c.inCheck()) {
    const king = c
      .board()
      .flat()
      .find((p) => p?.type === "k" && p.color === opp);
    const from = c.attackers(king.square, m.color).find((s) => s !== m.to);
    if (from)
      return (
        "Discovered check. Moving the " +
        piece[m.piece] +
        " opens the " +
        piece[c.get(from).type] +
        " on " +
        from +
        " against the king on " +
        king.square +
        "."
      );
  }
  let subject = "The " + piece[m.piece] + " on " + m.to;
  if ("brq".includes(m.piece)) {
    for (const target of targets) {
      if (target.type === "k") continue;
      const dc = Math.sign(target.square.charCodeAt(0) - m.to.charCodeAt(0)),
        dr = Math.sign(+target.square[1] - m.to[1]);
      for (
        let file = target.square.charCodeAt(0) + dc,
          rank = +target.square[1] + dr;
        file >= 97 && file <= 104 && rank >= 1 && rank <= 8;
        file += dc, rank += dr
      ) {
        const sq = String.fromCharCode(file) + rank,
          behind = c.get(sq);
        if (!behind) continue;
        if (behind.color === opp && behind.type === "k")
          return (
            subject +
            " pins the " +
            piece[target.type] +
            " on " +
            target.square +
            " to the king on " +
            sq +
            ". It cannot leave the line of attack."
          );
        break;
      }
    }
  }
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
