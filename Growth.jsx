import { Sculpture } from "./Prism.jsx";
import { coachingPoint } from "./tactics.js";
import React, { useState, useMemo } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  ChevronLeft,
  Check,
  Clock3,
  ScanEye,
  ChartNoAxesCombined,
  Route,
  Sun,
  Target,
  RotateCw,
  BookOpen,
  Flag,
} from "lucide-react";
import {
  profile,
  patternPractice,
  checkpoint,
  evidence,
} from "./development.js";
import { practiceKey } from "./coaching.js";
import { lessons } from "./report.js";
const pages = [
  ["Today", Sun],
  ["Player DNA", ChartNoAxesCombined],
  ["Mistake patterns", ScanEye],
  ["Roadmap", Route],
];
const label = (n) => (n == null ? "—" : n);

function Radar({ axes, selected, choose }) {
  const point = (i, r) => [
    150 + Math.sin((i * 2 * Math.PI) / 7) * r,
    150 - Math.cos((i * 2 * Math.PI) / 7) * r,
  ];
  const path = (r) => axes.map((_, i) => point(i, r).join(",")).join(" ");
  const plotted = axes.map((a, i) =>
    a.score == null ? null : point(i, a.score * 1.05),
  );
  return (
    <svg
      className="dnaPlot"
      viewBox="0 0 300 300"
      role="img"
      aria-label="Skill scores. Select a skill below for details."
    >
      {[105, 78.75, 52.5, 26.25].map((r) => (
        <polygon
          key={r}
          points={path(r)}
          stroke="currentColor"
          strokeOpacity=".19"
          fill="#47c6aa"
          fillOpacity=".035"
        />
      ))}
      {plotted.every(Boolean) && (
        <polygon
          points={plotted.join(" ")}
          fill="#46d7bb"
          fillOpacity=".16"
          stroke="#53ceae"
          strokeWidth="2"
        />
      )}
      {axes.map((a, i) => {
        const [x, y] = point(i, 105),
          p = plotted[i],
          next = plotted[(i + 1) % 7],
          [tx, ty] = point(i, 128);
        return (
          <g
            key={a.name}
            onClick={() => choose(i)}
            style={{ cursor: "pointer" }}
          >
            <path
              d={`M150 150 L${x} ${y}`}
              stroke="currentColor"
              strokeOpacity=".22"
            />
            {p && next && !plotted.every(Boolean) && (
              <path d={`M${p} L${next}`} stroke="#53ceae" strokeWidth="2" />
            )}
            {p && (
              <circle
                cx={p[0]}
                cy={p[1]}
                r={selected === i ? 6 : 4}
                fill={selected === i ? "#ffc54e" : "#67dbbf"}
                stroke="#173935"
                strokeWidth="1.5"
              />
            )}
            <text
              x={tx}
              y={ty + 4}
              fill={selected === i ? "var(--gold)" : "var(--ink)"}
              fontSize="10"
              fontWeight="800"
              textAnchor="middle"
            >
              {label(a.score)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
function Skills({ full, start, saved, compact, more }) {
  const axes = useMemo(() => profile(full), [full]);
  const reliable = axes
    .filter((a) => a.count >= 8)
    .sort((a, b) => b.score - a.score);
  const [choice, choose] = useState(Math.max(0, axes.indexOf(reliable.at(-1))));
  const a = axes[choice];
  const past = saved.previousDNA?.scores[choice];
  return (
    <section className="growthPanel dna">
      <div className="growthHead">
        <h2>Player DNA</h2>
        {compact ? (
          <button onClick={more}>
            Explore <ArrowUpRight />
          </button>
        ) : (
          <span>
            {full.length} {full.length === 1 ? "game" : "games"}
          </span>
        )}
      </div>
      <div className="dnaBody">
        <Radar axes={axes} selected={choice} choose={choose} />
        <div className="dnaList">
          {axes.map((v, i) => (
            <button
              key={v.name}
              aria-pressed={choice === i}
              onClick={() => choose(i)}
            >
              <i style={{ "--score": (v.score ?? 0) + "%" }} />
              <span>{v.name}</span>
              <b>
                {label(v.score)}
                {v.count > 0 && v.count < 8 ? "*" : ""}
              </b>
            </button>
          ))}
        </div>
      </div>
      <div className="dnaNote">
        <strong>
          {a.name} · {a.count} decisions
        </strong>
        {past != null && a.count >= 8 && (
          <span>
            {" "}
            {a.score - past >= 0 ? "+" : ""}
            {a.score - past} vs {saved.previousDNA.date}
          </span>
        )}
        <p>
          {a.detail}{" "}
          {a.count < 8 ? "Too few examples to establish a pattern." : ""}
        </p>
        {!!a.drills.length && (
          <button onClick={() => start(a.drills, a.subject)}>
            Practice {a.drills.length}{" "}
            {a.drills.length === 1 ? "position" : "positions"} <ArrowRight />
          </button>
        )}
      </div>
      {!compact && (
        <>
          <p>
            Scores run from 0 to 100. A dash means no opportunities and * marks
            fewer than eight decisions. These are observations from your sample.
            Report updates can include games you’ve seen before.
          </p>
          {reliable.length > 1 && (
            <div className="growthPair">
              {[reliable[0], reliable.at(-1)].map((v, i) => (
                <div key={v.name}>
                  <small>{i ? "LOWEST SCORE" : "HIGHEST SCORE"}</small>
                  <h3>
                    {v.name} · {v.score}
                  </h3>
                  <p>{v.detail}</p>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
function Mistakes({
  blind,
  plan,
  full,
  saved,
  date,
  done,
  groups,
  Board,
  opt,
  start,
  compact,
  more,
  open,
}) {
  const [idx, pick] = useState(0);
  const [cursor, change] = useState(plan.day || 0);
  const ranked = useMemo(
    () =>
      groups
        .map((group) => ({
          ...group,
          practice: patternPractice(
            group.items,
            full,
            saved.memory,
            date,
            done,
          ),
        }))
        .sort((a, b) => b.practice.games - a.practice.games),
    [groups, full, saved.memory, date, done],
  );
  const group = ranked[idx] || ranked[0],
    examples = group
      ? [
          ...new Map(
            group.items.map((item) => [practiceKey(item), item]),
          ).values(),
        ]
      : [],
    example = cursor % (examples.length || 1),
    t = examples[example];
  const { games, trend, drills, tried, clean } = group?.practice || {};
  return (
    <section className="growthPanel mistakes">
      <div className="growthHead">
        <h2>Mistake patterns</h2>
        {compact && (
          <button onClick={more}>
            Inspect <ArrowUpRight />
          </button>
        )}
      </div>
      {!t ? (
        <p>
          No clear recurring errors in this sample. Update your report after
          playing more games.
        </p>
      ) : (
        <>
          {blind && (
            <div className="blindIntro">
              <div>
                <h3>Blind test</h3>
                <p>
                  Can you spot the idea on a new board? Try three puzzles from
                  the library, chosen around your recurring mistakes. Themes
                  stay hidden until you solve.
                </p>
                {blind.checks.length > 0 && (
                  <div className="checkHistory">
                    <small>
                      First try · last {Math.min(5, blind.checks.length)}{" "}
                      {blind.checks.length === 1 ? "set" : "sets"}
                    </small>
                    {blind.checks.slice(-5).map((x, i) => (
                      <strong key={i} title={x.date}>
                        {x.score}/3
                      </strong>
                    ))}
                  </div>
                )}
              </div>
              <button onClick={blind.start}>
                {blind.resume ? "Resume test" : "Start blind test"}{" "}
                <ArrowRight />
              </button>
            </div>
          )}
          <div className="patternList">
            {ranked.slice(0, compact ? 4 : ranked.length).map((g, i) => (
              <button
                key={g.title}
                aria-pressed={idx === i}
                onClick={() => {
                  pick(i);
                  change(0);
                }}
              >
                <span>{g.title}</span>
                <b>
                  {g.practice.games} {g.practice.games === 1 ? "game" : "games"}
                </b>
                <i
                  style={{
                    width: (g.practice.games / full.length) * 100 + "%",
                  }}
                />
              </button>
            ))}
          </div>
          <div className="patternCoach">
            <small>
              {games > 1
                ? "Recurring in " + games + " of " + full.length + " games"
                : "Seen in one game"}
            </small>
            <h3>{group.title}</h3>
            <p>{group.tip}</p>
            {trend && (
              <div
                className="patternTrend"
                aria-label="Games with this pattern"
              >
                {[
                  ["Previous ", trend.earlier],
                  ["Latest ", trend.recent],
                ].map(([label, n]) => (
                  <div key={label}>
                    <span>
                      {label}
                      {trend.size}
                    </span>
                    <span className="patternTrack">
                      <b style={{ width: (100 * n) / trend.size + "%" }} />
                    </span>
                    <strong>
                      {n}/{trend.size}
                    </strong>
                  </div>
                ))}
              </div>
            )}
            {tried > 0 && (
              <p>
                You solved {clean} of {tried} without help on your last try.
              </p>
            )}
            {drills.length ? (
              <button
                className="gold"
                onClick={() => start(drills, group.subject)}
              >
                Train {drills.length}{" "}
                {drills.length === 1 ? "position" : "positions"} <ArrowRight />
              </button>
            ) : (
              <p>All caught up. You can still replay any example below.</p>
            )}
          </div>
          <details className="patternExamples" key={group.title}>
            <summary>Review examples and solutions</summary>
            <div className="exampleCard">
              <div>
                <Board
                  small
                  opt={opt}
                  flip={t.m.color === "b"}
                  fen={t.m.before}
                />
              </div>
              <div>
                <small>
                  {t.phase} · {t.m.color === "w" ? "White" : "Black"} to play
                </small>
                <h3>
                  {t.m.san} <span>→</span> {t.best.san}
                </h3>
                <p>
                  {evidence(t.m, t.g.data[t.i + 1])}{" "}
                  {coachingPoint(t.m, t.best, t.reply)}
                </p>
                {!compact && (
                  <button onClick={() => open(t.g)}>
                    Full review <ArrowUpRight />
                  </button>
                )}
              </div>
            </div>
            <div className="growthHead">
              <button
                className="gold"
                onClick={() => start([t], group.subject)}
              >
                Retry position <ArrowRight />
              </button>
              <div className="switchExample">
                <button
                  aria-label="Previous example"
                  disabled={!example}
                  onClick={() => change(example - 1)}
                >
                  <ChevronLeft />
                </button>
                {example + 1}/{examples.length}
                <button
                  aria-label="Next example"
                  disabled={example === examples.length - 1}
                  onClick={() => change(example + 1)}
                >
                  <ChevronRight />
                </button>
              </div>
            </div>
          </details>
          {!compact && (
            <p>
              Each game counts once per pattern. Practice starts with positions
              you needed help on, then adds new ones from different games.
            </p>
          )}
        </>
      )}
    </section>
  );
}
function Roadmap({ road, full, saved, test, restart, start }) {
  const [index, pick] = useState(Math.min(road.index, 3));
  const subject = road.weeks[index],
    result = road.results[index];
  const drills = checkpoint(full, subject, saved.memory);
  return (
    <section className="growthPanel journey">
      <div className="growthHead">
        <h2>Your four-week roadmap</h2>
        <span>{road.index} / 4 assessed</span>
      </div>
      <p>
        Spend a week on each skill, then take a short test. Score 80% on the
        first try to move to a new priority when one is available. Otherwise,
        keep working on this skill.
      </p>
      <div className="weeks">
        {road.weeks.map((title, i) => (
          <button key={i} aria-pressed={i === index} onClick={() => pick(i)}>
            <span>
              Week {i + 1}
              {road.results[i] ? (
                <Check />
              ) : i === road.index ? (
                <Target />
              ) : null}
            </span>
            <b>{title || "Review"}</b>
            <small>
              {road.results[i]
                ? road.results[i].clean + "/" + road.results[i].count + " clean"
                : i === road.index
                  ? "CURRENT"
                  : "PLANNED"}
            </small>
          </button>
        ))}
      </div>
      {subject && (
        <div className="weekDetail">
          <small>
            WEEK {index + 1}　 /　 {subject}
          </small>
          <h2>{lessons[subject][0]}</h2>
          <p>{lessons[subject][1]}</p>
          {result ? (
            <p>
              Assessment · {result.date} · {result.clean} of {result.count}{" "}
              solved without a hint or retry.
            </p>
          ) : index === road.index ? (
            <>
              <p>
                Day {road.day} ·{" "}
                {road.repeat
                  ? "This topic carried over from your last assessment. "
                  : ""}
                {drills.length
                  ? drills.length +
                    " positions from your own games. Unseen positions come first."
                  : "Update the report to find new positions."}
              </p>
              <div className="weekActions">
                <button
                  className="gold"
                  disabled={!drills.length}
                  onClick={() => test(drills, subject)}
                >
                  Take assessment <ArrowRight />
                </button>
                <button
                  disabled={!drills.length}
                  onClick={() => start(drills, subject)}
                >
                  Practice first
                </button>
              </div>
            </>
          ) : (
            <p>This focus may change after your assessment.</p>
          )}
        </div>
      )}
      {road.finished && (
        <button className="gold" onClick={restart}>
          <RotateCw /> Start another four weeks
        </button>
      )}
    </section>
  );
}
export function Growth(props) {
  const {
    full,
    saved,
    road,
    Board,
    opt,
    start,
    tasks,
    completed,
    total,
    done,
    plan,
    showCoach,
    showReport,
    dashboard,
    groups,
    reportError,
  } = props;
  const { page, set } = props;
  function go(i) {
    set(i);
    window.scrollTo(0, 0);
  }
  const task = tasks.find((g) =>
    g.drills.some((t) => !done.includes(practiceKey(t))),
  );
  const due = task?.drills.filter((t) => !done.includes(practiceKey(t))) || [];
  const t = due[0];
  const focus = task?.subject || road.priority || plan.leaks[0]?.subject;
  const complete = completed === total;
  const title = complete
    ? "Today’s plan is complete"
    : focus
      ? (task && task !== tasks[0] ? lessons[focus] : props.lesson)[0]
      : "Read today’s lesson";
  const [lesson, read] = useState(false);
  const unread = !done.includes("lesson");
  const primary = () => {
    if (t && !unread) return start(due, focus);
    if (complete) return go(3);
    read(true);
    requestAnimationFrame(() =>
      document
        .querySelector(".homeLesson")
        ?.scrollIntoView({ block: "center" }),
    );
  };
  const settings = { ...props, compact: page === 0 };
  return (
    <div className="growth">
      <div className="growthHead growthTop">
        <div>
          <small>
            {saved.source}　 /　 {full.length}{" "}
            {full.length === 1 ? "GAME" : "GAMES"}
          </small>
          <h1>{saved.user}</h1>
        </div>
        <button onClick={dashboard ? showReport : showCoach}>
          {dashboard ? "View report" : "Super Coach"} <ArrowUpRight />
        </button>
      </div>
      {reportError && <p role="alert">{reportError}</p>}
      <nav aria-label="Personal training">
        {pages.map(([name, Icon], i) => (
          <button key={name} aria-pressed={i === page} onClick={() => go(i)}>
            <Icon />
            {name}
          </button>
        ))}
      </nav>
      {page === 0 && (
        <>
          <div className="growthHero">
            <div>
              <small>
                <span className="beacon" /> TODAY’S SESSION　 /　{" "}
                {road.finished ? "CYCLE COMPLETE" : "WEEK " + (road.index + 1)}
              </small>
              <h2>{title}</h2>
              <p>
                {complete
                  ? "Review your results or challenge yourself with a weekly assessment."
                  : t
                    ? (task === tasks[0] ? props.lesson : lessons[focus])[1]
                    : props.lesson[1]}
              </p>
              <div className="sessionMeta">
                <Clock3 />
                {Math.ceil(plan.seconds / 60)} min plan{" "}
                <span>
                  {completed} / {total} complete
                </span>
              </div>
              <progress max={total} value={completed} />
              <div className="weekActions">
                <button className="gold" onClick={primary}>
                  {unread
                    ? "Read lesson"
                    : t
                      ? "Practice now"
                      : complete
                        ? "Review roadmap"
                        : "Open lesson"}
                  <ArrowRight />
                </button>
              </div>
            </div>
            {dashboard ? (
              <Sculpture
                complete={complete}
                study={
                  unread
                    ? null
                    : {
                        Openings: 3,
                        Clock: 4,
                        Conversion: 1,
                        Tactics: 2,
                        Blunders: 0,
                        Middlegame: 5,
                      }[focus]
                }
              />
            ) : t ? (
              <button
                className="studyBoard"
                aria-label="Practice today's position"
                onClick={primary}
              >
                <Board
                  small
                  opt={opt}
                  fen={t.m.before}
                  flip={t.m.color === "b"}
                />
              </button>
            ) : (
              <Flag className="finishFlag" />
            )}
          </div>
          {lesson && unread && (
            <section className="growthPanel homeLesson">
              <h2>{props.lesson[0]}</h2>
              <p>{props.lesson[1]}</p>
              <button
                className="gold"
                onClick={() => {
                  props.mark();
                  read(false);
                  window.scrollTo(0, 0);
                }}
              >
                Mark lesson read
              </button>
              {t && (
                <button onClick={() => start(due, focus)}>
                  Skip to practice
                </button>
              )}
            </section>
          )}
          <GameTrend full={full} open={props.open} start={start} />
          <button className="roadLink" onClick={() => go(3)}>
            <Route />
            <div>
              <b>
                {road.finished
                  ? "Four weeks reviewed"
                  : "Week " +
                    (road.index + 1) +
                    " · " +
                    (road.priority || "Review")}
              </b>
              <span>
                {road.finished
                  ? "See your results"
                  : road.day >= 7
                    ? "Weekly assessment ready"
                    : "Four-week roadmap"}
              </span>
            </div>
            <div className="milestones">
              {road.weeks.map((w, i) => (
                <i
                  key={i}
                  className={
                    i < road.index ? "past" : i === road.index ? "now" : ""
                  }
                />
              ))}
            </div>
            <ChevronRight />
          </button>
        </>
      )}
      {page !== 0 && (
        <div className="growthSingle">
          {page === 1 && <Skills {...settings} more={() => go(1)} />}
          {page === 2 && (
            <Mistakes key={props.date} {...settings} more={() => go(2)} />
          )}
          {page === 3 && <Roadmap {...settings} />}
        </div>
      )}
    </div>
  );
}

// A comparison uses equal, non-overlapping windows at a single pace.
function progressSample(full) {
  const speeds = new Map();
  for (const game of full) {
    if (!Number.isFinite(game.acc)) continue;
    if (!speeds.has(game.pace)) speeds.set(game.pace, []);
    speeds.get(game.pace).push(game);
  }
  const pool =
    [...speeds.values()].sort((a, b) => b.length - a.length)[0] || [];
  const games = pool.sort((a, b) => b.date.localeCompare(a.date));
  const n = Math.floor(games.length / 2);
  const ordered = games.slice(0, n * 2).reverse();
  const recent = n >= 4 ? ordered.slice(n) : games.slice().reverse();
  return { ordered, n, recent };
}

function trainingErrors(games) {
  return games
    .flatMap((g) => g.turns)
    .filter(
      (t) =>
        ["Blunder", "Mistake", "Miss"].includes(t.grade) &&
        t.best.lan !== t.m.lan,
    );
}
function nextFocus(games) {
  const errors = trainingErrors(games);
  const ideas = [
    [
      "Clock",
      "under time pressure",
      "When your clock runs low, check for threats to your king and loose pieces before choosing a move.",
      (t) => t.tags.includes("Clock"),
    ],
    [
      "Conversion",
      "while ahead",
      "Look for your opponent’s strongest check before trading into a simpler position.",
      (t) => t.tags.includes("Conversion"),
    ],
    [
      "Tactics",
      "with a tactic available",
      "Calculate checks and captures first. For each one, find the strongest reply before you commit.",
      (t) => t.type && !t.found,
    ],
    [
      "Openings",
      "in the opening",
      "Before developing another piece, check whether your opponent can take a central pawn or pin a defender.",
      (t) => t.phase === "Opening",
    ],
    [
      "Blunders",
      "in the endgame",
      "Count the moves to promotion for both sides before moving a pawn. Check whether your king can get closer.",
      (t) => t.phase === "Endgame",
    ],
    [
      "Blunders",
      "in the middlegame",
      "Picture your intended move. Which piece would lose its defender, and what could your opponent capture?",
      (t) => t.phase === "Middlegame",
    ],
  ];
  return ideas
    .map(([subject, label, tip, match]) => {
      const list = errors.filter(match).sort((a, b) => b.loss - a.loss);
      return {
        subject,
        label,
        tip,
        list,
        match,
        count: new Set(list.map((t) => t.g)).size,
      };
    })
    .sort((a, b) => b.count - a.count || b.list.length - a.list.length)[0];
}

function GameTrend({ full, open, start }) {
  const [accuracy, showAccuracy] = useState(true);
  const [selected, pick] = useState(null);
  const { ordered, n, recent } = useMemo(() => progressSample(full), [full]);
  if (!recent.length) return null;
  const comparing = n >= 4;
  const rows = comparing ? ordered : recent;
  const index = rows.findIndex((r) => r.g === selected);
  const chosen = rows[index];
  const focus = nextFocus(chosen ? [chosen] : recent);
  const previousCount =
    comparing && !chosen
      ? new Set(
          trainingErrors(ordered.slice(0, n))
            .filter(focus.match)
            .map((t) => t.g),
        ).size
      : null;
  const drills = [
    ...new Map(focus.list.map((t) => [practiceKey(t), t])).values(),
  ].slice(0, 3);
  const values = rows.map((r) =>
    accuracy ? r.acc : r.turns.filter((t) => t.grade === "Blunder").length,
  );
  const average = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const format = (v) => (accuracy ? v.toFixed(1) + "%" : v.toFixed(2));
  const now = average(values.slice(comparing ? n : 0));
  const max = accuracy ? 100 : Math.max(1, ...values);
  const metric = accuracy ? "accuracy" : "blunders per game";
  return (
    <section className="coachTrend" aria-label="Progress in your games">
      <header>
        <h2>In your games</h2>
        <div className="trendPicker" role="group" aria-label="Progress metric">
          {["Accuracy", "Blunders"].map((name, i) => (
            <button
              key={name}
              aria-pressed={accuracy === (i === 0)}
              onClick={() => showAccuracy(i === 0)}
            >
              {name}
            </button>
          ))}
        </div>
      </header>
      <div className="trendBody">
        <div>
          <small>
            {rows[0].pace} · {metric}
          </small>
          <div className="metricChange" aria-live="polite">
            {comparing && (
              <>
                <span>{format(average(values.slice(0, n)))}</span>
                <ArrowRight />
              </>
            )}
            <b>{format(now)}</b>
          </div>
          <div className="gameBars">
            {rows.map((r, i) => (
              <button
                key={i}
                aria-pressed={i === index}
                data-recent={!comparing || i >= n}
                aria-label={
                  "Game " + (i + 1) + ", " + format(values[i]) + " " + metric
                }
                title={r.date + " · " + format(values[i])}
                onClick={() => pick(i === index ? null : r.g)}
              >
                <i
                  style={{ height: Math.max(4, (values[i] / max) * 100) + "%" }}
                />
              </button>
            ))}
          </div>
          <div className="barLabels">
            {comparing ? (
              <>
                <span>Previous {n}</span>
                <span>Latest {n}</span>
              </>
            ) : (
              <span>Compare after 8 games at this pace · {rows.length}/8</span>
            )}
          </div>
        </div>
        <div className="trendAdvice">
          <small>
            {chosen
              ? "Game " +
                (index + 1) +
                " · " +
                format(values[index]) +
                " " +
                metric
              : "Next game focus"}
          </small>
          {focus.count ? (
            <>
              <h3>
                {focus.list.length}{" "}
                {focus.list.length === 1 ? "error" : "errors"} {focus.label}
              </h3>
              <p>
                {previousCount != null
                  ? "This happened in " +
                    focus.count +
                    " of your last " +
                    n +
                    " games, compared with " +
                    previousCount +
                    " of the previous " +
                    n +
                    ". "
                  : !chosen && recent.length > 1
                    ? "This happened in " +
                      focus.count +
                      " of your last " +
                      recent.length +
                      " games. "
                    : ""}
                {focus.tip}
              </p>
              <button
                className="retryFocus"
                onClick={() => start(drills, focus.subject)}
              >
                Retry{" "}
                {drills.length === 1
                  ? "this position"
                  : drills.length + " positions"}{" "}
                <ArrowRight />
              </button>
            </>
          ) : (
            <>
              <h3>No major errors in this sample</h3>
              <p>
                Review a close decision. Can you explain what your opponent was
                threatening before you moved?
              </p>
            </>
          )}
          {chosen && (
            <button className="plain" onClick={() => open(chosen.g)}>
              Open game <ArrowUpRight />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
