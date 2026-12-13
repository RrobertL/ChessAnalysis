import { parse } from "./engine.js";
export const providers = ["Chess.com", "Lichess.org"];
export const completed = (g) =>
  g.source !== "Shared" && g.data?.length > 0 && g.data.length === g.fen.length;
export const recent = (games) =>
  games
    .filter(completed)
    .sort((a, b) => (b.reviewedAt || 0) - (a.reviewedAt || 0));
export function unpack(record) {
  const { raw, source, user, analysis, deep, reviewedAt } = record;
  if (
    ![...providers, "PGN"].includes(source) ||
    typeof user !== "string" ||
    !Number.isSafeInteger(reviewedAt)
  )
    throw Error("Invalid review");
  const [game] = parse(raw, source, user);
  const data = JSON.parse(analysis);
  if (
    !Array.isArray(data) ||
    data.length !== game.fen.length ||
    !data.every(
      (r) =>
        Number.isFinite(r.score) &&
        Array.isArray(r.pv) &&
        r.pv.every((m) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)),
    )
  )
    throw Error("Incomplete analysis");
  return { ...game, data, deep, reviewedAt };
}
export function mergeHistory(games, handles, remote) {
  const map = new Map(games.map((g) => [g.id, g])),
    pending = new Set(recent(games));
  let invalid = false;
  for (const row of remote.reviews) {
    try {
      const g = unpack(row),
        old = map.get(g.id);
      if (!old || !completed(old) || g.reviewedAt >= (old.reviewedAt || 0)) {
        pending.delete(old);
        map.set(g.id, g);
      }
    } catch {
      invalid = true;
    }
  }
  const names = [];
  for (const p of providers) {
    const r = remote.handles[p];
    if (r && (!handles[p] || r.at >= handles[p].at)) handles[p] = r;
    else if (handles[p]) names.push(p);
  }
  return { games: [...map.values()], pending, names, invalid };
}
