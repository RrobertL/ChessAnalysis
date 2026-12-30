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

// Compare the opponent's actual resource with what remains legal after
// the recommended move. Don't infer a tactical explanation from a score.
export function coachingPoint(played, best, reply) {
  if (!best || !played) return "";
  if (best.san.endsWith("#"))
    return (
      best.san +
      " ends the game immediately. Check every escape square before choosing a slower move."
    );
  if (reply) {
    const after = new Chess(best.after);
    const follow = after
      .moves({ verbose: true })
      .find((x) => x.lan === reply.lan);
    if (reply.san.endsWith("#") && !follow?.san.endsWith("#")) {
      const threat = reply.san.slice(0, -1);
      if (!follow)
        return (
          best.san +
          " stops " +
          threat +
          " from being played. Before moving, check how the opponent could reach your king."
        );
      if (!follow.san.endsWith("+"))
        return best.san + " takes the king out of danger from " + threat + ".";
      const escape = new Chess(follow.after)
        .moves({ verbose: true })
        .find((x) => x.piece === "k");
      return (
        best.san +
        " prevents mate" +
        (escape ? " by giving the king a way out with " + escape.san : "") +
        "."
      );
    }
    if (reply.captured && !follow?.captured) {
      if (best.from === reply.to)
        return (
          best.san +
          " moves the " +
          piece[best.piece] +
          " away from the attack on " +
          reply.to +
          ". Check which of your pieces are under attack before starting your own plan."
        );
      if (best.to === reply.from && best.captured)
        return (
          best.san +
          " removes the attacker on " +
          reply.from +
          " before it can capture on " +
          reply.to +
          "."
        );
      if (!follow)
        return (
          best.san +
          " prevents the capture on " +
          reply.to +
          ". Before moving, look for your opponent’s strongest capture."
        );
    }
  }
  const why = explain(best);
  if (why.includes("forks"))
    return why + " Look for two targets that one piece can attack at once.";
  if (why.includes("pins"))
    return why + " Look along the line beyond the pinned piece.";
  return (
    why ||
    "After " +
      best.san +
      ", check which of your opponent’s checks and captures still work."
  );
}
