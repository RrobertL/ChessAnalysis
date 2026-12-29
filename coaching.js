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
export function features(rows, settings, date, memory = {}, shown = {}) {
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
        seen: Math.max(shown[key] || 0, old?.last ? dayNumber(old.last) : 0),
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
  const lastGame = new Map();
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
    if (m.seen && Number.isInteger(m.seen))
      lastGame.set(m.game, Math.max(lastGame.get(m.game) || 0, m.seen));
    const old = unique.get(m.id);
    if (!old || old.loss < m.loss)
      unique.set(m.id, {
        index,
        category,
        game: m.game,
        id: m.id,
        seen: Number.isInteger(m.seen) ? m.seen : 0,
        loss: m.loss,
        due: m.due,
      });
  }
  const eligible = [...unique.values()].filter(
    (x) => (x.due === null || x.due <= day) && (!x.seen || x.seen < day - 1),
  );
  const fresh = eligible.filter((x) => (lastGame.get(x.game) || 0) < day - 1);
  const pool = fresh.length ? fresh : eligible;
  const gameIds = [...new Set(pool.map((x) => x.game))].sort((a, b) => a - b);
  // Keep a reserve of other games for tomorrow, even if today's list is skipped.
  const offset = day % Math.max(1, gameIds.length);
  const selectedGames = new Set(
    [...gameIds.slice(offset), ...gameIds.slice(0, offset)].slice(
      0,
      gameIds.length > 1 ? Math.ceil(gameIds.length / 2) : 1,
    ),
  );
  const rank = (x) =>
    (((x.id - day) % unique.size) + unique.size) % unique.size;
  for (const item of pool) {
    if (!selectedGames.has(item.game)) continue;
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
      (a, c) =>
        (a.due ?? Infinity) - (c.due ?? Infinity) ||
        a.seen - c.seen ||
        rank(a) - rank(c) ||
        c.loss - a.loss,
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
  const used = new Map();
  const reserve=gameIds.length===1 && pool.length===unique.size ? Math.floor(pool.length/2):0
  let slots=pool.length-reserve
  while (slots-- > 0) {
    for (const b of groups) {
      let idx = 0;
      for (let j = 1; j < b.positions.length; j++) {
        const a = b.positions[j],
          c = b.positions[idx];
        if ((used.get(a.game) || 0) < (used.get(c.game) || 0)) idx = j;
      }
      if (idx) b.positions.unshift(...b.positions.splice(idx, 1));
    }
    const next = groups
      .filter((b) => b.positions.length && costs[b.subject] <= remaining)
      .sort(
        (a, b) =>
          (used.get(a.positions[0].game) || 0) -
            (used.get(b.positions[0].game) || 0) ||
          Number(b.positions[0].due !== null) -
            Number(a.positions[0].due !== null) ||
          b.weight / (b.selected.length + 1) -
            a.weight / (a.selected.length + 1),
      )[0];
    if (!next) break;
    const pick = next.positions.shift();
    used.set(pick.game, (used.get(pick.game) || 0) + 1);
    next.selected.push(pick.index);
    remaining -= costs[next.subject];
  }
  return {
    leaks,
    day,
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
    due: dayNumber(date) + [2, 3, 7, 14, 28][level],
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

export function rememberPlan(previous, plan, rows, date) {
  const day = dayNumber(date);
  const candidates = rows
    .flatMap((r) => r.turns)
    .filter((t) => t.loss >= 3 && t.m.lan !== t.best.lan);
  const recent = Object.fromEntries(
    Object.entries(previous || {}).filter(([, seen]) => seen >= day - 14),
  );
  for (const g of plan.groups)
    for (const i of g.indices) {
      if (candidates[i]) recent[practiceKey(candidates[i])] = day;
    }
  return recent;
}
