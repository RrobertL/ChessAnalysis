import { dayNumber, recordAttempt } from "./coaching.js";
export const themes = [
  [
    "Mate in one",
    "Check each escape square. Can the king move, capture the attacker or block the check?",
  ],
  [
    "Mate in two or three",
    "Work backwards from the mating square. For each check, calculate the king’s safest reply.",
  ],
  [
    "Forks",
    "Look for two valuable targets. A check can force the king to move while the other target stays put.",
  ],
  [
    "Pins & deflections",
    "Trace each line through the pieces. Which defender is tied to a more important job?",
  ],
  [
    "Loose pieces & defense",
    "Count attackers and defenders on both sides. Look for a forcing move before retreating.",
  ],
  [
    "Endgames",
    "Count the moves to promotion, then look for a check or capture that changes the race.",
  ],
];
export const todayTopic = (date) => dayNumber(date) % themes.length;
let pool;
export function loadPuzzles() {
  return (pool ??= (async () => {
    const raw =
      window.packed?.["/puzzles.json"] ??
      (await fetch("/puzzles.json").then((r) => {
        if (!r.ok) throw Error();
        return r.text();
      }));
    return JSON.parse(raw).map(([id, fen, moves, rating, group, motif]) => ({
      id,
      fen,
      moves,
      rating,
      group,
      motif,
    }));
  })().catch((e) => {
    pool = null;
    throw e;
  }));
}
export function initialBook() {
  return {
    seen: {},
    missed: [],
    followUps: {},
    saved: [],
    score: 1100,
    clean: 0,
    total: 0,
    level: 0,
    serial: 0,
    stats: {},
  };
}
export function readBook(key) {
  try {
    return { ...initialBook(), ...JSON.parse(localStorage.getItem(key)) };
  } catch {
    return initialBook();
  }
}
// Tie breaks are shuffled, then least recently offered precedes proximity to target.
// The target is an internal exercise difficulty, never a player Elo.
export function pick(pool, book, group, count = 5, random = Math.random) {
  const level = [book.score, 850, 1400, 1950][book.level];
  const available = pool.filter((p) => group < 0 || p.group === group);
  const rank = available
    .map((p) => ({
      p,
      age: book.seen[p.id] || 0,
      d: Math.abs(p.rating - level) + random() * 220,
    }))
    .sort((a, b) => a.age - b.age || a.d - b.d);
  const batch = [];
  for (const { p } of rank) {
    if (
      group < 0 &&
      batch.some((q) => q.group === p.group) &&
      batch.length < Math.min(count, 6)
    )
      continue;
    batch.push(p);
    if (batch.length === count) break;
  }
  if (batch.length < count)
    for (const { p } of rank) {
      if (!batch.includes(p)) batch.push(p);
      if (batch.length === count) break;
    }
  return batch;
}
export function reserve(book, batch) {
  const seen = { ...book.seen };
  let serial = book.serial;
  for (const p of batch) seen[p.id] = ++serial;
  return { ...book, seen, serial };
}
// Keep delayed recall separate from discovery and immediate corrections.
export function reviews(book, date) {
  const day = dayNumber(date);
  const pending = Object.entries(book.followUps || {}).sort(
    ([, a], [, b]) => a.due - b.due,
  );
  const due = pending.filter(([, entry]) => entry.due <= day).map(([id]) => id);
  const upcoming = pending.find(([, entry]) => entry.due > day);
  return {
    ids: [...new Set([...due, ...book.missed])],
    due: due.length,
    next: upcoming ? upcoming[1].due - day : null,
  };
}

export function grade(book, p, clean, date) {
  const followUps = { ...book.followUps };
  const previous = followUps[p.id];
  // Replaying a bookmark early cannot advance the recall schedule.
  if (!clean) delete followUps[p.id];
  else if (
    date &&
    (book.missed.includes(p.id) || previous?.due <= dayNumber(date))
  ) {
    if (previous?.level === 4) delete followUps[p.id];
    else followUps[p.id] = recordAttempt(previous, date, true);
  }
  const missed = book.missed.filter((id) => id !== p.id);
  if (!clean) missed.push(p.id);
  const g = book.stats[p.group] || [0, 0];
  const score = book.level
    ? book.score
    : Math.max(500, Math.min(2300, book.score + (clean ? 35 : -65)));
  return {
    ...book,
    score,
    total: book.total + 1,
    clean: book.clean + Number(clean),
    missed,
    followUps,
    stats: { ...book.stats, [p.group]: [g[0] + Number(clean), g[1] + 1] },
  };
}
export function newRun(pool, book, type, group, date) {
  const focus = type === "daily" ? dailyFocus(book, date) : null;
  if (focus) {
    if (book.daily?.date === date) return book;
    group = focus.group;
  }
  const batch =
    type === "retry" || type === "saved"
      ? (type === "retry"
          ? reviews(book, date).ids
          : [...book.saved].sort((a, b) => book.seen[a] - book.seen[b])
        )
          .slice(0, 5)
          .map((id) => pool.find((p) => p.id === id))
          .filter(Boolean)
      : pick(pool, book, group);
  const run = {
    type,
    group,
    date,
    reason: focus?.reason,
    ids: batch.map((p) => p.id),
    index: 0,
    results: [],
    help: false,
  };
  return {
    ...reserve(book, batch),
    previousTopic: focus ? book.daily?.group : book.previousTopic,
    [type === "daily" ? "daily" : "practice"]: run,
  };
}

// Alternate discovery days with targeted practice. Never schedule the last
// two topics again immediately, even when one is consistently difficult.
export function dailyFocus(book, date) {
  if (book.daily?.date === date)
    return { group: book.daily.group, reason: book.daily.reason };
  const recent = [book.daily?.group, book.previousTopic];
  const order = themes
    .map((_, i) => (todayTopic(date) + i) % themes.length)
    .filter((i) => !recent.includes(i));
  if (dayNumber(date) % 2 === 0) {
    const weak = order
      .map((group) => {
        const [clean, n] = book.stats[group] || [0, 0];
        return { group, clean, n, loss: (n - clean) / (n + 3) };
      })
      .filter((x) => x.n >= 5 && x.loss >= 0.2)
      .sort((a, b) => b.loss - a.loss)[0];
    if (weak)
      return {
        group: weak.group,
        reason:
          "You solved " +
          weak.clean +
          " of " +
          weak.n +
          " on your first try in this skill. Try five fresh positions.",
      };
  }
  return { group: order[0] };
}
