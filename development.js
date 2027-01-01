import { Chess } from "chess.js";
import { line } from "./engine.js";
import {
  practiceKey,
  dayNumber,
  categoryOf,
  situation,
  subjects,
} from "./coaching.js";

const error = (t) => t.loss >= 3 && t.best.lan !== t.m.lan;
const phase = (name) => (t) => t.phase === name;
const axes = [
  [
    "Tactics",
    "Tactics",
    "Share of detected tactical opportunities found.",
    (t) => t.type,
    (t) => Number(t.found) * 100,
  ],
  [
    "Calculation",
    "Tactics",
    "Accuracy when the top move checks or captures. A proxy for calculation.",
    (t) => t.best.captured || /[+#]/.test(t.best.san),
  ],
  [
    "Planning",
    "Middlegame",
    "Accuracy on quiet middlegame decisions outside detected tactics.",
    (t) =>
      t.phase === "Middlegame" &&
      !t.type &&
      !t.best.captured &&
      !/[+#]/.test(t.best.san),
  ],
  [
    "Openings",
    "Openings",
    "Accuracy during the opening phase.",
    phase("Opening"),
  ],
  [
    "Endgames",
    "Conversion",
    "Accuracy in positions with reduced material.",
    phase("Endgame"),
  ],
  [
    "Clock",
    "Clock",
    "Share of timed decisions made outside low time. Low means at most 10% of base time, capped at 60 seconds.",
    (t) => t.clock != null,
    (t) => (t.tags.includes("Clock") ? 0 : 100),
  ],
  [
    "Defense",
    "Blunders",
    "Accuracy when responding to check or defending a worse position.",
    (t) => t.defending,
  ],
];
export function profile(rows) {
  const all = rows.flatMap((r) => r.turns);
  return axes.map(([name, subject, detail, filter, measure = (t) => t.acc]) => {
    const sample = all.filter(filter);
    const values = sample.map(measure).filter(Number.isFinite);
    return {
      name,
      subject,
      detail,
      count: values.length,
      score: values.length
        ? Math.round(values.reduce((a, b) => a + b, 0) / values.length)
        : null,
      drills: sample.filter(error).sort((a, b) => b.loss - a.loss),
    };
  });
}
export function snapshot(rows) {
  return profile(rows).map((a) => (a.count >= 8 ? a.score : null));
}
const pieces = { q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" };
export function structure(m) {
  if (m.piece !== "p" || !m.captured || m.promotion) return "";
  const file = m.to[0],
    pawns = new Chess(m.after)
      .board()
      .flat()
      .filter((p) => p?.type === "p" && p.color === m.color);
  if (pawns.filter((p) => p.square[0] === file).length > 1)
    return "Doubled pawns";
  if (
    !pawns.some(
      (p) => Math.abs(p.square.charCodeAt(0) - file.charCodeAt(0)) === 1,
    )
  )
    return "Isolated pawn";
  return "";
}
export function diagnose(t) {
  if (t.allowed)
    return {
      title: t.allowed + " allowed",
      subject: "Blunders",
      tip: "Before moving, name the strongest reply your opponent would gain.",
    };
  if (t.type && !t.found)
    return {
      title: "Missed " + t.type.toLowerCase(),
      subject: "Tactics",
      tip: "Check forcing moves first. Look for a second target after the reply.",
    };
  if (t.tags.includes("Clock"))
    return {
      title: "Low on time",
      subject: "Clock",
      tip: "Pick two candidates and check one forcing reply to each. Low time is context, not proof of the cause.",
    };
  if (t.tags.includes("Conversion"))
    return {
      title: "Advantage lost or reduced",
      subject: "Conversion",
      tip: "Find the opponent’s source of counterplay before trading or pushing a pawn.",
    };
  if (t.reply?.captured)
    return {
      title:
        t.m.captured && t.reply.to === t.m.to
          ? "Recaptures"
          : "Captures allowed",
      subject: "Blunders",
      tip: "Count attackers and defenders on the capture square. Play out the trades and count what remains.",
    };
  if (t.reply?.san.endsWith("+"))
    return {
      title: "Checks allowed",
      subject: "Blunders",
      tip: "Find each check your opponent can play. Which one leaves you with the fewest safe replies?",
    };
  const change = structure(t.m);
  if (change)
    return {
      title: change,
      subject: t.phase === "Opening" ? "Openings" : "Middlegame",
      tip: "This capture changed your pawn structure. Compare the activity you gained with the cost of defending the pawns.",
    };
  if (t.phase === "Opening")
    return {
      title: "Opening decisions",
      subject: "Openings",
      tip: "Look for a developing move that also meets the opponent’s threat.",
    };
  if (t.phase === "Endgame")
    return {
      title: "Endgame decisions",
      subject: "Conversion",
      tip: "Check king activity and count pawn races before committing.",
    };
  return {
    title: t.defending ? "Defensive decisions" : "Middlegame decisions",
    subject: t.defending ? "Blunders" : "Middlegame",
    tip: "Compare your move and the engine choice. What does each leave unprotected?",
  };
}
export function patterns(rows) {
  const map = new Map();
  for (const t of rows.flatMap((r) => r.turns).filter(error)) {
    const diagnosis = diagnose(t);
    if (!map.has(diagnosis.title))
      map.set(diagnosis.title, { ...diagnosis, items: [], impact: 0 });
    const group = map.get(diagnosis.title);
    group.items.push(t);
    group.impact += Math.min(35, t.loss);
  }
  return [...map.values()]
    .sort((a, b) => b.impact - a.impact)
    .map((g) => ({ ...g, items: g.items.sort((a, b) => b.loss - a.loss) }));
}
export function critical(moves, result, scope) {
  return result
    .flatMap((r, i) =>
      r.loss >= 3 && !r.forced && (scope === "Both" || moves[i].color === scope)
        ? [i]
        : [],
    )
    .sort((a, b) => result[b].loss - result[a].loss)
    .slice(0, 3);
}
export function evidence(m, row) {
  const reply = line(m.after, row?.pv?.slice(0, 1) || [])[0];
  if (!reply) return "Review the final position.";
  if (reply.san.endsWith("#")) return reply.san + " ends the game.";
  if (reply.captured)
    return (
      reply.san +
      " captures the " +
      pieces[reply.captured] +
      " on " +
      reply.to +
      "."
    );
  return (
    reply.san +
    (reply.san.endsWith("+")
      ? " forces a response to check."
      : " is the engine’s reply.")
  );
}
export function curriculum(leaks, course = {}, date) {
  const results = course.results || [];
  const previous = results.at(-1);
  const order = leaks.map((l) => l.subject);
  const finished = results.length >= 4;
  const passed = (r) => r.clean / r.count >= 0.8;
  const mastered = results.filter(passed).map((r) => r.subject);
  const priority =
    previous && !passed(previous) && order.includes(previous.subject)
      ? previous.subject
      : order.find((k) => !mastered.includes(k)) || order[0];
  const queue = [priority, ...order.filter((k) => k !== priority)].filter(
    Boolean,
  );
  const weeks = Array.from(
    { length: 4 },
    (_, i) => results[i]?.subject || queue[(i - results.length) % queue.length],
  );
  const start = previous?.date || course.start || date;
  const day = Math.max(1, dayNumber(date) - dayNumber(start) + 1);
  return {
    weeks,
    index: results.length,
    results,
    finished,
    day,
    priority: finished ? null : priority,
    repeat: !!previous && !passed(previous) && previous.subject === priority,
  };
}
export function checkpoint(rows, subject, memory = {}) {
  const unique = new Map();
  for (const t of rows.flatMap((r) => r.turns).filter(error)) {
    const id = practiceKey(t);
    if (unique.has(id)) continue;
    if (!matches(t, subject)) continue;
    unique.set(id, t);
  }
  return [...unique.values()]
    .sort(
      (a, b) =>
        Number(!!memory[practiceKey(a)]) - Number(!!memory[practiceKey(b)]) ||
        b.loss - a.loss,
    )
    .slice(0, 5);
}
function matches(t, k) {
  return subjects[categoryOf(situation(t))] === k;
}

// Plan indices refer to this exact ordered list. A deeper scan can add or
// remove a candidate even when the game IDs have stayed the same.
export function planKey(rows) {
  return rows
    .map((row) =>
      row.turns
        .filter(error)
        .map((t) => t.i + "." + t.best.lan + "." + Math.round(t.loss * 10))
        .join(","),
    )
    .join("|");
}

// Use game dates, never import dates. Unknown dates and same-day practice
// can't establish that the game happened after the exercise.
export function weekReview(rows, end, memory = {}) {
  const last = dayNumber(end);
  function windowAt(offset) {
    const games = rows.filter((r) => {
      const age = last - dayNumber(r.date) - offset;
      return age >= 0 && age < 7;
    });
    const scores = games.map((r) => r.acc).filter(Number.isFinite);
    const turns = games.flatMap((r) => r.turns);
    return {
      games,
      turns,
      accuracy: scores.length
        ? scores.reduce((a, b) => a + b, 0) / scores.length
        : null,
      blunders: games.length
        ? turns.filter((t) => t.grade === "Blunder").length / games.length
        : null,
      wins: games.filter((r) => r.result === "Win").length,
    };
  }
  const current = windowAt(0),
    previous = windowAt(7);
  const returns = [];
  for (const row of current.games) {
    const seen = new Set();
    for (const turn of row.turns) {
      const key = practiceKey(turn);
      const trained = memory[key];
      if (
        !trained ||
        seen.has(key) ||
        !(dayNumber(trained.first || trained.last) < dayNumber(row.date))
      )
        continue;
      seen.add(key);
      returns.push({
        row,
        turn,
        held: turn.loss < 3 || turn.m.lan === turn.best.lan,
      });
    }
  }
  return { current, previous, returns, focus: patterns(current.games)[0] };
}

// Count affected games, so a single difficult game cannot establish recurrence.
export function patternPractice(items, rows, memory = {}, date, done = []) {
  const games = new Set(items.map((t) => t.g));
  const dated = rows
    .filter((r) => Number.isFinite(Date.parse(r.date)))
    .sort((a, b) => b.date.localeCompare(a.date));
  const size = Math.floor(dated.length / 2);
  const affected = (sample) => sample.filter((r) => games.has(r.g)).length;
  const trend =
    size >= 3 && dated[0].date !== dated.at(-1).date
      ? {
          size,
          recent: affected(dated.slice(0, size)),
          earlier: affected(dated.slice(-size)),
        }
      : null;
  const today = dayNumber(date);
  const unique = new Map();
  for (const t of items) {
    const key = practiceKey(t);
    if (!unique.has(key)) unique.set(key, t);
  }
  let tried = 0,
    clean = 0;
  const queue = [];
  for (const [key, t] of unique) {
    const last = memory[key];
    if (last?.last) {
      tried++;
      if (last.clean) clean++;
    }
    if (done.includes(key) || last?.last === date || last?.due > today)
      continue;
    queue.push({
      t,
      priority: last?.clean === false ? 0 : last?.clean ? 2 : 1,
      due: last?.due ?? today,
    });
  }
  queue.sort(
    (a, b) => a.priority - b.priority || a.due - b.due || b.t.loss - a.t.loss,
  );
  const drills = [],
    used = new Set();
  for (const { t } of queue) {
    if (used.has(t.g)) continue;
    used.add(t.g);
    drills.push(t);
    if (drills.length === 3) break;
  }
  return { games: games.size, trend, drills, tried, clean };
}

// Compare the share of games affected, so a long game or a busy week
// cannot by itself outweigh the same pattern in several different games.
export function weeklyCoach(current, previous) {
  const count = (window) => {
    const counts = new Map();
    for (const game of window.games) {
      const titles = new Set(
        game.turns.filter(error).map((t) => diagnose(t).title),
      );
      for (const title of titles)
        counts.set(title, (counts.get(title) || 0) + 1);
    }
    return counts;
  };
  const now = count(current),
    before = count(previous);
  const n = current.games.length,
    p = previous.games.length;
  const changes =
    n && p
      ? [...new Set([...now.keys(), ...before.keys()])]
          .map((title) => {
            const a = now.get(title) || 0,
              b = before.get(title) || 0;
            return { title, a, b, change: a / n - b / p };
          })
          .sort((a, b) => a.change - b.change)
      : [];
  const improved = changes.find((c) => c.change < 0);
  const slipped = changes.findLast((c) => c.change > 0);
  const ranked = patterns(current.games).sort(
    (a, b) => now.get(b.title) - now.get(a.title) || b.impact - a.impact,
  );
  const focus = ranked[0];
  const advice = {
    "Checkmate allowed": [
      "Spot the mating threat",
      "Before you move, check every square your king could escape to. If your opponent gives check, can you block it, capture the attacker or move away?",
    ],
    "Fork allowed": [
      "Prevent forks",
      "Look for a square where a knight or pawn could attack two of your pieces. Move one target or defend that square.",
    ],
    "Missed fork": [
      "Find the double attack",
      "Start with checks. Look for one that attacks a loose piece at the same time.",
    ],
    "Missed checkmate": [
      "Find the finish",
      "Check the king’s escape squares first. Then test each check for a block or capture.",
    ],
    "Low on time": [
      "Keep time for critical moves",
      "Set a clock checkpoint after move ten. In familiar positions, choose between two candidates and check the strongest reply.",
    ],
    "Advantage lost or reduced": [
      "Protect your advantage",
      "Find the opponent’s most forcing move. Stop that threat before trying to win more material.",
    ],
  }[focus?.title];
  const text = (entry) =>
    entry.title +
    " · " +
    entry.b +
    "/" +
    p +
    " games last week, " +
    entry.a +
    "/" +
    n +
    " this week.";
  return {
    focus,
    improved: improved && text(improved),
    slipped: slipped && text(slipped),
    heading: advice?.[0] || focus?.title,
    plan: focus
      ? "In " +
        now.get(focus.title) +
        " of " +
        n +
        (n === 1 ? " game" : " games") +
        ", this pattern came up. " +
        (advice?.[1] || focus.tip)
      : "No major errors detected in these games. Review your closest finish and explain your opponent’s best reply before checking the board.",
  };
}
