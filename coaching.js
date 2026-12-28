// Shared between the Vercel endpoint, the Node app and the offline build.
// The server only needs anonymized move features, never PGNs or handles.
export const subjects = [
  "Blunders",
  "Tactics",
  "Conversion",
  "Clock",
  "Openings",
  "Middlegame",
];
export const dayNumber = (date) => Math.floor(Date.parse(date) / 86400000);
export function practiceKey(t) {
  return t.m.before.split(" ").slice(0, 4).join(" ");
}
export const categoryOf = (m) =>
  m.tactic
    ? 1
    : m.conversion
      ? 2
      : m.pressure
        ? 3
        : m.opening
          ? 4
          : m.blunder
            ? 0
            : m.middle
              ? 5
              : 0;
export function situation(t) {
  return {
    blunder: t.grade === "Blunder",
    tactic: !!((t.type && !t.found) || t.allowed),
    opening: t.tags.includes("Openings"),
    pressure: t.tags.includes("Clock"),
    conversion: t.tags.includes("Conversion") && t.result !== "Win",
    middle: t.phase === "Middlegame",
  };
}
export function features(rows, settings, date, memory = {}) {
  const ids = new Map();
  const moves = [];
  for (const [game, row] of rows.entries())
    for (const t of row.turns) {
      if (t.loss < 3 || t.m.lan === t.best.lan) continue;
      const key = practiceKey(t);
      if (!ids.has(key)) ids.set(key, ids.size);
      const old = memory[key];
      moves.push({
        id: ids.get(key),
        game,
        loss: Math.round(t.loss * 10) / 10,
        ...situation(t),
        due: old?.due ?? null,
      });
    }
  return {
    moves,
    day: dayNumber(date),
    priority: settings.priority,
    minutes: settings.minutes || 20,
    focus: settings.focus || [],
  };
}
export function schedule({ moves, day, minutes, focus, priority }) {
  if (
    !Array.isArray(moves) ||
    moves.length > 8000 ||
    !Number.isInteger(day) ||
    ![10, 20, 35].includes(minutes) ||
    !Array.isArray(focus) ||
    focus.length > 2 ||
    focus.some((k) => !subjects.includes(k))
  )
    throw Error("Invalid plan input");
  const buckets = subjects.map((subject) => ({
    subject,
    positions: [],
    impact: 0,
    games: new Set(),
    series: Array(20).fill(0),
  }));
  const unique = new Map();
  for (const [index, m] of moves.entries()) {
    if (
      !Number.isInteger(m.id) ||
      m.id < 0 ||
      !Number.isInteger(m.game) ||
      m.game < 0 ||
      m.game >= 20 ||
      !Number.isFinite(m.loss) ||
      m.loss < 3 ||
      m.loss > 100 ||
      !(m.due === null || Number.isInteger(m.due))
    )
      throw Error("Invalid move data");
    // Assign a single primary teaching point per loss. Other tags remain visible in chapters.
    const category = categoryOf(m);
    const bucket = buckets[category];
    bucket.games.add(m.game);
    bucket.series[m.game] += Math.min(35, m.loss);
    bucket.impact += Math.min(35, m.loss);
    const old = unique.get(m.id);
    if (!old || old.loss < m.loss)
      unique.set(m.id, { index, category, ...{ loss: m.loss, due: m.due } });
  }
  for (const item of unique.values()) {
    if (item.due !== null && item.due > day) continue;
    buckets[item.category].positions.push(item);
  }
  const total = buckets.reduce((n, b) => n + b.impact, 0);
  const leaks = buckets
    .filter((b) => b.impact)
    .map((b) => ({
      subject: b.subject,
      games: b.games.size,
      series: b.series,
      share: Math.round((b.impact / total) * 100),
      impact: b.impact,
    }))
    .sort((a, b) => b.impact - a.impact);
  const groups = buckets.filter((b) => b.positions.length);
  for (const b of groups) {
    b.weight =
      Math.sqrt(b.impact) *
      (priority === b.subject ? 2 : 1) *
      (focus.includes(b.subject) ? 1.8 : 1);
    b.positions.sort(
      (a, c) => (a.due ?? Infinity) - (c.due ?? Infinity) || c.loss - a.loss,
    );
    b.selected = [];
  }
  const budget = minutes * 60 - 120;
  let remaining = budget;
  const costs = {
    Blunders: 72,
    Tactics: 45,
    Openings: 80,
    Clock: 55,
    Conversion: 90,
    Middlegame: 80,
  };
  while (true) {
    const next = groups
      .filter((b) => b.positions.length && costs[b.subject] <= remaining)
      .sort(
        (a, b) =>
          Number(b.positions[0].due !== null) -
            Number(a.positions[0].due !== null) ||
          b.weight / (b.selected.length + 1) -
            a.weight / (a.selected.length + 1),
      )[0];
    if (!next) break;
    next.selected.push(next.positions.shift().index);
    remaining -= costs[next.subject];
  }
  return {
    leaks,
    groups: groups
      .filter((b) => b.selected.length)
      .sort((a, b) => b.weight - a.weight)
      .map((b) => ({
        subject: b.subject,
        indices: b.selected,
        seconds: b.selected.length * costs[b.subject],
      })),
    seconds: minutes * 60 - remaining,
  };
}
export function recordAttempt(previous, date, clean) {
  const level = clean ? Math.min((previous?.level || 0) + 1, 4) : 0;
  return {
    level,
    due: dayNumber(date) + [1, 3, 7, 14, 28][level],
    last: date,
    clean,
  };
}
export async function requestPlan(input) {
  if (!globalThis.window?.packed)
    try {
      const res = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        const value = await res.json();
        if (Array.isArray(value.groups) && Array.isArray(value.leaks))
          return value;
      }
    } catch {}
  return schedule(input);
}
