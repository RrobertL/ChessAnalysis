import { Crystal } from "./Prism.jsx";
import { pick, readBook, reserve, loadPuzzles } from "./puzzles.js";
import { diagnose, weekReview, weeklyCoach } from "./development.js";
import { dayNumber } from "./coaching.js";

import { checkMove, useMoveFeedback } from "./moveFeedback.js";
import React, { useState, useMemo, useEffect } from "react";
import { Chess } from "chess.js";
import {
  Target,
  ArrowRight,
  ChessKnight,
  MessagesSquare,
  RotateCw,
} from "lucide-react";
import { line, worker } from "./engine.js";
import { explain, coachingPoint } from "./tactics.js";
import { recent } from "./history.js";

const start = new Chess().fen();
import {
  ShieldCheck,
  Repeat2,
  BookOpen,
  Swords,
  ScanEye,
  ChartNoAxesCombined,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  MoveRight,
} from "lucide-react";
import { keyOf, lessons, summarize, sideOf, pace, mean } from "./report.js";
import { labels, skillScores, pickReply, nextCycle } from "./training.js";
import { practiceKey } from "./coaching.js";
import { celebrate } from "./feedback.js";
const modes = [
  ["Blunder fix", Target, "Replay your decisions"],
  ["Blunder shield", ShieldCheck, "Choose the safer move"],
  ["Punish the mistake", ScanEye, "Find the opponent’s reply"],
  ["Woodpecker", Repeat2, "Repeat a timed set"],
  ["Repertoire", BookOpen, "Repair your openings"],
  ["Sparring", Swords, "Play out a position"],
  ["Coach notes", MessagesSquare, "Explore a decision"],
];
const format = (n) => (n == null ? "—" : n.toFixed(1) + "%");
function exercise(t) {
  return {
    id: practiceKey(t),
    fen: t.m.before,
    title: t.type || t.allowed || t.phase,
    answer: t.best.lan,
    trap: t.m.lan,
    cue: diagnose(t).tip,
    reason: coachingPoint(t.m, t.best, t.reply),
    reply: t.reply?.san,
    source: t.phase,
  };
}
export function SuperCoach(props) {
  const {
    full,
    saved,
    save,
    showReport,
    Board,
    opt,
    daily,
    done,
    plan,
    tasks,
    completed,
    total,
    games,
    book,
    scoped,
    error,
  } = props;
  const [mode, set] = useState(props.previousStudio || "Today"),
    [base, baseTo] = useState(start),
    [side, playAs] = useState("w");
  const [local, update] = useState(() => {
    try {
      return JSON.parse(localStorage[scoped("tempoCycle")] || "null");
    } catch {
      return null;
    }
  });
  const personal = !!full.length;
  const fallback = useMemo(() => {
    if (personal) return [];
    const list = recent(games).filter(
      (g) =>
        g.user && sideOf(g) && ["1-0", "0-1", "1/2-1/2"].includes(g.h.Result),
    );
    return list
      .filter(
        (g) =>
          g.source === list[0].source &&
          g.user.toLowerCase() === list[0].user.toLowerCase(),
      )
      .slice(0, 20)
      .map((g) => summarize(g, book));
  }, [personal, games, book]);
  const rows = personal ? full : fallback;
  const turns = useMemo(
    () =>
      [
        ...new Map(
          rows
            .flatMap((r) => r.turns)
            .filter((t) => t.loss >= 3 && t.m.lan !== t.best.lan)
            .sort((a, b) => a.loss - b.loss)
            .map((t) => [practiceKey(t), t]),
        ).values(),
      ].sort((a, b) => b.loss - a.loss),
    [rows],
  );
  const day = dayNumber(props.date);
  function readStarted() {
    try {
      return JSON.parse(localStorage.getItem(scoped("studioSeen")) || "{}");
    } catch {
      return {};
    }
  }
  const [started, refreshStarted] = useState(readStarted);
  const ordered = [
    ...turns.slice(day % Math.max(1, turns.length)),
    ...turns.slice(0, day % Math.max(1, turns.length)),
  ];
  const last = (t) =>
    Math.max(
      started[practiceKey(t)] || 0,
      saved?.memory?.[practiceKey(t)]?.last
        ? dayNumber(saved.memory[practiceKey(t)].last) * 86400000
        : 0,
    );
  ordered.sort((a, b) => last(a) - last(b));
  const list = ordered.map(exercise);
  const drills = list;
  function remember(d) {
    if (!d.id || !scoped) return;
    const key = scoped("studioSeen");
    try {
      const previous = JSON.parse(localStorage.getItem(key) || "{}");
      previous[d.id] = Date.now();
      localStorage.setItem(
        key,
        JSON.stringify(
          Object.fromEntries(
            Object.entries(previous)
              .sort((a, b) => b[1] - a[1])
              .slice(0, 500),
          ),
        ),
      );
    } catch {}
  }
  const cycle = personal ? saved.cycle : local;
  function persist(cycle) {
    if (personal) save({ ...saved, cycle });
    else {
      update(cycle);
      try {
        localStorage[scoped("tempoCycle")] = JSON.stringify(cycle);
      } catch {}
    }
  }
  function go(k) {
    if (k === "Today") refreshStarted(readStarted());
    props.rememberStudio(k);
    set(k);
    window.scrollTo(0, 0);
  }
  function spar(fen) {
    baseTo(fen);
    playAs(new Chess(fen).turn());
    go("Sparring");
  }
  const top = plan.leaks[0],
    topic = top?.subject || "Tactics";
  const first = tasks.find((group) =>
    group.drills.some((t) => !done.includes(practiceKey(t))),
  );
  const winning = rows
    .filter((r) => r.winning && r.result !== "Win")
    .map((r) => r.turns.find((t) => t.tags.includes("Conversion")))
    .filter(Boolean);
  const punish = ordered
    .filter((t) => t.reply)
    .map((t) => ({
      id: practiceKey(t),
      fen: t.m.after,
      answer: t.reply.lan,
      title: "After " + t.m.san,
      reason:
        explain(t.reply) || "This is the strongest reply in the saved line.",
    }));
  const fixed = ordered.filter((t) => t.type || t.allowed).map(exercise);
  const wood = (fixed.length ? fixed : list).slice(0, 10);
  return (
    <main className="rp studio">
      <div className="rpRow">
        <div>
          <small>TRAINING STUDIO</small>
          <h1>{mode === "Today" ? "Super Coach" : mode}</h1>
        </div>
        <div className="rpSwitch">
          {mode === "Today" && rows.length > 0 && (
            <button onClick={() => go("Progress")}>
              <ChartNoAxesCombined />
              Weekly review
            </button>
          )}
          <button onClick={mode === "Today" ? showReport : () => go("Today")}>
            {mode === "Today"
              ? personal
                ? "View report"
                : "Analyze my games"
              : "← Back to studio"}
          </button>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      {mode === "Today" ? (
        <>
          <section className="focusBand">
            <div>
              <small>
                {personal
                  ? saved.user + "　 /　 " + full.length + " GAMES"
                  : rows.length
                    ? "FROM YOUR LIBRARY"
                    : "PERSONAL TRAINING"}
              </small>
              <h2>
                {personal ? (
                  completed === total ? (
                    "Today’s plan is complete"
                  ) : (
                    props.lesson[0]
                  )
                ) : (
                  <>Practice from your games</>
                )}
              </h2>
              <p>
                {top
                  ? topic +
                    " accounted for " +
                    top.share +
                    "% of the measured loss in winning chances across your sample. " +
                    props.lesson[1]
                  : personal
                    ? "Review your technique or play a training game."
                    : "Try a short session, or analyze your games to build a personal routine."}
              </p>
              <button
                className="gold"
                onClick={() =>
                  personal && first
                    ? props.start(first.drills, first.subject)
                    : props.puzzles()
                }
              >
                {personal && first
                  ? "Practice " + first.subject.toLowerCase()
                  : personal
                    ? "Explore puzzles"
                    : "Start training"}
                <ArrowRight />
              </button>
            </div>

            <Crystal index={5} />
          </section>
          {personal && (
            <div className="studioShortcuts">
              {["Repertoire", "Coach notes"]
                .filter((k) => k === "Repertoire" || list.length)
                .map((k) => (
                  <button key={k} onClick={() => go(k)}>
                    {k === "Repertoire" ? <BookOpen /> : <MessagesSquare />}
                    {k}
                    <ArrowRight />
                  </button>
                ))}
            </div>
          )}
          {personal && daily}
          <div className="rpRow">
            <h2>Practice library</h2>
            <span>
              {drills.length
                ? drills.length + " personal positions"
                : "12,000 puzzles"}
            </span>
          </div>
          <div className="studioGrid">
            <button onClick={props.puzzles} style={{ "--accent": "#87d7b9" }}>
              <Target />
              <MoveRight />
              <b>Puzzles</b>
              <span>Fresh sets and mistake review</span>
            </button>
            {modes
              .filter(
                ([name]) =>
                  (!personal ||
                    !["Repertoire", "Coach notes"].includes(name)) &&
                  (["Sparring", "Woodpecker"].includes(name) ||
                    (name === "Repertoire"
                      ? rows.length
                      : name === "Punish the mistake"
                        ? punish.length
                        : list.length)),
              )
              .map(([name, Icon, desc], i) => (
                <button
                  key={name}
                  onClick={() => go(name)}
                  style={{
                    "--accent": ["#ffc451", "#65dfc7", "#f7938f", "#b6a4ff"][
                      i % 4
                    ],
                  }}
                >
                  <Icon />
                  <MoveRight />
                  <b>{name}</b>
                  <span>{desc}</span>
                </button>
              ))}
          </div>
          {!rows.length && (
            <button className="unlockPractice" onClick={showReport}>
              <ScanEye />
              <span>
                <b>Practice with your own games</b>Build a report to review
                blunders, explore openings and replay critical decisions.
              </span>
              <ArrowRight />
            </button>
          )}
        </>
      ) : mode === "Progress" ? (
        <Progress {...props} rows={rows} />
      ) : mode === "Sparring" ? (
        <>
          <div className="rpSwitch">
            {turns.length > 0 && (
              <button onClick={() => spar(turns[0].m.before)}>
                Replay biggest mistake
              </button>
            )}
            {winning.length > 0 && (
              <button onClick={() => spar(winning[0].m.before)}>
                Play out an advantage
              </button>
            )}
            <button onClick={() => spar(start)}>Starting position</button>
          </div>
          <Spar
            key={base + side}
            {...{ base, side, Board, opt }}
            restart={(c) => {
              baseTo(start);
              playAs(c);
            }}
          />
        </>
      ) : mode === "Repertoire" ? (
        <Repertoire
          trainOpening={props.trainOpening}
          {...{ rows, Board, opt, spar, showReport }}
          {...{ scoped }}
          start={props.start}
        />
      ) : mode === "Coach notes" ? (
        <Notes {...{ Board, opt, list, spar }} />
      ) : mode === "Blunder fix" && personal && turns.length ? (
        <>
          <p>These corrections count toward matching positions in your plan.</p>
          <button
            className="gold"
            onClick={() => props.start(ordered, "Blunders")}
          >
            Review {turns.length} positions
          </button>
          <Notes {...{ Board, opt, list, spar }} />
        </>
      ) : mode === "Woodpecker" && !cycle?.set && !wood.length ? (
        <FreshWood {...{ scoped, persist }} />
      ) : (
        <Drill
          key={mode}
          {...{ mode, Board, opt, cycle, persist, spar, remember }}
          list={
            mode === "Woodpecker"
              ? cycle?.set || wood
              : mode === "Punish the mistake"
                ? punish
                : list
          }
        />
      )}
    </main>
  );
}
function FreshWood({ scoped, persist }) {
  const [error, fail] = useState(false);
  async function create() {
    try {
      const bank = await loadPuzzles(),
        key = scoped("puzzleBook1"),
        book = readBook(key);
      const batch = pick(bank, book, 0, 5);
      localStorage.setItem(key, JSON.stringify(reserve(book, batch)));
      persist({
        set: batch.map((p) => ({
          fen: p.fen,
          answer: p.moves[0],
          title: "Mate in one",
          source: "Lichess · " + p.id,
          reason: "Checkmate.",
        })),
      });
    } catch {
      fail(true);
    }
  }
  return (
    <section className="rpBox setPanel">
      <h2>Five mates against the clock</h2>
      <p>
        Repeat the same five positions to improve recall. Reset the set when
        you’re ready for new positions.
      </p>
      <button className="gold" onClick={create}>
        Create a fresh set
      </button>
      {error && (
        <p role="alert">
          Couldn’t save this set. Check your connection and browser storage.
        </p>
      )}
    </section>
  );
}
function Drill({ mode, Board, opt, cycle, persist, list, spar, remember }) {
  const wood = mode === "Woodpecker",
    shield = mode === "Blunder shield";
  const [i, step] = useState(0),
    [wrong, miss] = useState(false),
    [clean, score] = useState(0),
    [msg, say] = useState(""),
    [busy, wait] = useState(false),
    [solved, solve] = useState(null),
    [end, finish] = useState(false),
    [since, time] = useState(null);
  const ref = React.useRef(null);
  const d = list[i],
    best = new Chess(d.fen).move(d.answer);
  useEffect(() => {
    if (!wood) remember(d);
  }, [d.id, wood]);
  const choices = useMemo(
    () => [d.answer, d.trap].sort(() => 0.5 - Math.random()),
    [i, d.answer, d.trap],
  );
  function reset(n) {
    step(n);
    miss(false);
    solve(null);
    say("");
  }
  async function play(u) {
    if (solved || busy) return;
    const m = new Chess(d.fen).move(u);
    let message = "Correct. " + d.reason;
    if (u !== d.answer) {
      wait(true);
      say("Checking your idea…");
      const result = await checkMove(m);
      wait(false);
      if (result.ok === null) return say(result.message);
      if (!result.ok) {
        miss(true);
        say(
          result.message +
            (shield ? " Compare the other move." : " Try another move."),
        );
        return;
      }
      message = result.message;
    } else if (shield && d.reply)
      message += " The other choice allows " + d.reply + ".";
    solve(m);
    celebrate(ref.current, opt);
    say(message);
    const total = clean + Number(!wrong);
    score(total);
    if (wood && i === list.length - 1) {
      const seconds = Math.max(
        0.1,
        Math.round((performance.now() - since) / 100) / 10,
      );
      persist({
        ...nextCycle(cycle || {}, seconds, total, list.length),
        set: list,
      });
      finish(true);
    }
  }
  if (wood && (!since || end))
    return (
      <section className="rpBox setPanel">
        <small>WOODPECKER　 /　 ROUND {(cycle?.level || 0) + 1}</small>
        <h2>{list.length} positions · one fixed set</h2>
        <p>
          Find the best move in each position. Solve every position on your
          first try and beat your best total time to advance.
        </p>
        {end && <p role="status">{msg}</p>}
        {cycle?.last && (
          <p>
            Last round · {cycle.last.clean}/{cycle.last.count} clean ·{" "}
            {cycle.last.seconds}s ·{" "}
            {cycle.last.passed ? "Advanced" : "Repeat this round"}
            <br />
            Personal best ·{" "}
            {cycle.best ? cycle.best + "s" : "No clean round yet"}
          </p>
        )}
        <button
          className="gold"
          onClick={() => {
            reset(0);
            score(0);
            finish(false);
            time(performance.now());
            if (!cycle) persist({ set: list });
          }}
        >
          Start timed round
        </button>
        {cycle && (
          <button
            onClick={() => {
              persist(null);
              finish(false);
              time(null);
              reset(0);
            }}
          >
            Reset set and scores
          </button>
        )}
      </section>
    );
  return (
    <div className="scBoard" ref={ref}>
      <Board
        key={i}
        opt={opt}
        fen={solved?.after || d.fen}
        flip={best.color === "b"}
        play={shield || solved || busy ? undefined : play}
        move={solved}
      />
      <div className="scBox">
        <small>
          {i + 1} / {list.length}　·　{clean} CLEAN
        </small>
        <h2>
          {shield
            ? "Which move is safer?"
            : mode === "Punish the mistake" && d.title.startsWith("After")
              ? d.title + ", how do you respond?"
              : "Find the best move"}
        </h2>
        <p>
          {best.color === "w" ? "White" : "Black"} to move ·{" "}
          {d.source ||
            (d.title.startsWith("After") ? "Game replay" : "Starter set")}
        </p>
        {shield &&
          choices.map((u) => (
            <button key={u} disabled={!!solved || busy} onClick={() => play(u)}>
              {new Chess(d.fen).move(u).san}
            </button>
          ))}
        <p role="status">{msg}</p>
        {solved ? (
          <>
            <button
              className="gold"
              onClick={() => {
                if (i === list.length - 1) score(0);
                reset((i + 1) % list.length);
              }}
            >
              {i === list.length - 1 ? "Restart set" : "Next position"}
            </button>
            {!wood && (
              <button onClick={() => spar(d.fen)}>Play this out</button>
            )}
          </>
        ) : (
          !shield && (
            <button
              disabled={busy}
              onClick={() => {
                miss(true);
                say("Look at " + best.from + ". Try " + best.san + ".");
              }}
            >
              Show move
            </button>
          )
        )}
      </div>
    </div>
  );
}
function Notes({ list, Board, opt, spar }) {
  const [idx, choose] = useState(0),
    [q, ask] = useState(0);
  const d = list[idx],
    best = new Chess(d.fen).move(d.answer),
    bad = new Chess(d.fen).move(d.trap);
  const notes = [
    [
      "What should I look for?",
      d.cue || "Look for checks, captures and threats.",
    ],
    ["Why this move?", best.san + " · " + d.reason],
    [
      "What if I play " + bad.san + "?",
      d.reply
        ? "Stockfish responds with " +
          d.reply +
          ". " +
          explain(new Chess(bad.after).move(d.reply))
        : "Compare with " + best.san + ". " + d.reason,
    ],
  ];
  return (
    <div className="scBoard">
      <Board
        key={idx}
        opt={opt}
        fen={q === 2 ? bad.after : d.fen}
        flip={best.color === "b"}
        arrows={
          q === 1
            ? [[d.answer, "#1bbd94"]]
            : q === 2 && d.reply
              ? [[new Chess(bad.after).move(d.reply).lan, "#ed726c"]]
              : []
        }
      />
      <div className="scBox">
        <small>GUIDED ANALYSIS · STOCKFISH</small>
        <select
          aria-label="Review position"
          value={idx}
          onChange={(e) => {
            choose(+e.target.value);
            ask(0);
          }}
        >
          {list.map((item, i) => (
            <option key={i} value={i}>
              {i + 1} · {item.source || item.title}
            </option>
          ))}
        </select>
        {notes.map(([title], i) => (
          <button
            key={title}
            className={i === q ? "selected" : ""}
            onClick={() => ask(i)}
          >
            {title}
          </button>
        ))}
        <p>{notes[q][1]}</p>
        <button className="gold" onClick={() => spar(d.fen)}>
          Play this position
        </button>
      </div>
    </div>
  );
}
function Repertoire({
  trainOpening,
  rows,
  Board,
  opt,
  spar,
  showReport,
  start,
  scoped,
}) {
  const groups = new Map();
  for (const row of rows) {
    const name = row.opening + " · " + row.side;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(row);
  }
  const key = scoped(
    "openingLines:" + rows[0]?.g.source + ":" + rows[0]?.g.user.toLowerCase(),
  );
  const [pins, pin] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) || {};
    } catch {
      return {};
    }
  });
  const [warning, warn] = useState("");
  const isPinned = (k) =>
    pins[k] && groups.get(k).some((r) => keyOf(r.g) === pins[k]);
  const openings = [...groups.keys()].sort(
    (a, b) =>
      Number(!!isPinned(b)) - Number(!!isPinned(a)) ||
      groups.get(b).length - groups.get(a).length,
  );
  const [name, select] = useState(openings[0]);
  const [chosen, choose] = useState(null);
  const [ply, step] = useState(0);
  const [revealed, reveal] = useState(false);
  if (!name)
    return (
      <button onClick={showReport}>
        Build a report to import your openings
      </button>
    );
  const group = groups.get(name);
  const errors = group
    .flatMap((r) =>
      r.turns.filter(
        (t) => t.phase === "Opening" && t.loss >= 3 && t.m.lan !== t.best.lan,
      ),
    )
    .sort((a, b) => b.loss - a.loss);
  const spots = [...new Map(errors.map((t) => [practiceKey(t), t])).values()];
  const r =
    group.find((r) => keyOf(r.g) === (chosen || pins[name])) ||
    group.find((r) => r.g === errors[0]?.g) ||
    group[0];
  const id = keyOf(r.g);
  const here = errors.find((t) => t.g === r.g);
  const moves = r.g.moves.slice(
    0,
    Math.max(1, r.depth || 16, (here?.i ?? -1) + 1),
  );
  const m = moves[ply - 1];
  function updatePin() {
    const next = { ...pins };
    if (pins[name] === id) delete next[name];
    else next[name] = id;
    choose(id);
    pin(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      warn("");
    } catch {
      warn("This choice will last for this session.");
    }
  }
  return (
    <div className="scBoard lineStudy">
      <Board opt={opt} flip={r.side === "Black"} fen={r.g.fen[ply]} move={m} />
      <div className="scBox">
        <small>
          {group.length} {group.length === 1 ? "GAME" : "GAMES"} ·{" "}
          {["Win", "Draw", "Loss"]
            .map((k) => group.filter((x) => x.result === k).length + k[0])
            .join("  ")}
        </small>
        <select
          aria-label="Opening"
          value={name}
          onChange={(e) => {
            select(e.target.value);
            choose(null);
            step(0);
            reveal(false);
          }}
        >
          {openings.map((k) => (
            <option key={k} value={k}>
              {isPinned(k) ? "★ " : ""}
              {k}
            </option>
          ))}
        </select>
        <button onClick={() => trainOpening(r.g)}>
          Learn in opening trainer <ArrowRight />
        </button>
        <div className="lineSource">
          <select
            aria-label="Game line"
            value={id}
            onChange={(e) => {
              choose(e.target.value);
              step(0);
              reveal(false);
            }}
          >
            {group.map((x) => (
              <option key={keyOf(x.g)} value={keyOf(x.g)}>
                vs {x.opponent} · {x.date} · {x.result}
              </option>
            ))}
          </select>
          <button
            aria-label="Pin game line"
            title="Open this game first for this opening"
            aria-pressed={pins[name] === id}
            onClick={updatePin}
          >
            <Bookmark fill={pins[name] === id ? "currentColor" : "none"} />
          </button>
        </div>
        {warning && <p role="alert">{warning}</p>}
        <div className="lineSteps">
          <button aria-pressed={!ply} onClick={() => step(0)}>
            Start
          </button>
          {moves.map((x, i) => (
            <button
              key={i}
              aria-pressed={ply === i + 1}
              onClick={() => step(i + 1)}
            >
              {x.color === "w" ? x.before.split(" ")[5] + ". " : ""}
              {x.san}
            </button>
          ))}
        </div>
        <p>
          {m
            ? explain(m) || "Look at which squares this move controls."
            : r.side + " to play" + ". Select a move to see the position."}
        </p>
        <div className="rpRow">
          <button disabled={!ply} onClick={() => step(ply - 1)}>
            Previous
          </button>
          {ply} / {moves.length}
          <button disabled={ply === moves.length} onClick={() => step(ply + 1)}>
            Next
          </button>
        </div>
        {here && (
          <>
            <button className="gold" onClick={() => start([here], "Openings")}>
              Retry this position <ArrowRight />
            </button>
            <button
              onClick={() => {
                step(here.i);
                reveal(!revealed);
              }}
              aria-expanded={revealed}
            >
              {revealed ? "Hide" : "Show"} engine suggestion
            </button>
            {revealed && (
              <p>
                Try <b>{here.best.san}</b> instead of {here.m.san}.{" "}
                {coachingPoint(here.m, here.best, here.reply)}
              </p>
            )}
          </>
        )}
        {spots.length > Number(!!here) && (
          <button onClick={() => start(spots, "Openings")}>
            Practice all {spots.length} corrections
          </button>
        )}
        <button onClick={() => spar(r.g.fen[ply])}>Spar from here</button>
      </div>
    </div>
  );
}
function WeekDays({ games, day, short, open }) {
  const [selected, select] = useState(null);
  const columns = Array.from({ length: 7 }, (_, i) => {
    const date = day(6 - i),
      played = games.filter((r) => r.date === date);
    return {
      date,
      played,
      weekday: new Date(date + "T12:00").toLocaleDateString("en", {
        weekday: "short",
      }),
      score: mean(played.map((r) => r.acc)),
    };
  });
  const current = columns.find((x) => x.date === selected);
  return (
    <div className="weekChart">
      <small>DAILY ACCURACY</small>
      <div className="weekDays">
        {columns.map(({ date, played, weekday, score }) => (
          <button
            key={date}
            aria-pressed={selected === date}
            aria-label={
              short(date) +
              ", " +
              played.length +
              " games, accuracy " +
              format(score)
            }
            disabled={!played.length}
            onClick={() => select(selected === date ? null : date)}
          >
            <strong>{score == null ? "—" : Math.round(score) + "%"}</strong>
            <span>
              <i
                style={{ height: score == null ? 0 : Math.max(3, score) + "%" }}
              />
            </span>
            {weekday}
          </button>
        ))}
      </div>
      {current &&
        current.played.map((r) => (
          <button
            key={keyOf(r.g)}
            className="returnLine"
            onClick={() => open(r.g)}
          >
            <b>{r.result}</b>
            <span>vs {r.opponent}</span>
            <strong>{format(r.acc)}</strong>
            <ArrowRight />
          </button>
        ))}
    </div>
  );
}

function WeekReview({ pool, saved, date, start, open, showReport }) {
  const [offset, shift] = useState(0);
  const day = (n) =>
    new Date((dayNumber(date) - offset * 7 - n) * 86400000)
      .toISOString()
      .slice(0, 10);
  const short = (d) =>
    new Date(d + "T12:00").toLocaleDateString("en", {
      month: "short",
      day: "numeric",
    });
  const { current, previous, returns } = weekReview(
    pool,
    day(0),
    saved?.memory,
  );
  const { focus, improved, slipped, plan, heading } = weeklyCoach(
    current,
    previous,
  );
  const held = returns.filter((x) => x.held).length;
  const low = pool.map((r) => dayNumber(r.date)).filter(Number.isFinite);
  const delta = (key, unit) => {
    const a = current[key],
      b = previous[key];
    if (a == null || b == null) return "No comparison";
    const diff = +(a - b).toFixed(key === "accuracy" ? 1 : 2);
    return diff === 0 ? "Unchanged" : (diff > 0 ? "+" : "") + diff + unit;
  };
  const practice =
    focus &&
    [...new Map(focus.items.map((t) => [practiceKey(t), t])).values()].slice(
      0,
      3,
    );
  return (
    <section className="rpBox weekReport">
      <div className="rpRow">
        <div>
          <small>WEEKLY REVIEW</small>
          <h2>
            {short(day(6))} – {short(day(0))}
          </h2>
        </div>
        <div className="rpSwitch">
          <button
            aria-label="Earlier week"
            disabled={!low.length || Math.min(...low) >= dayNumber(day(6))}
            onClick={() => shift(offset + 1)}
          >
            <ChevronLeft />
          </button>
          <button
            aria-label="Later week"
            disabled={!offset}
            onClick={() => shift(offset - 1)}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      {current.games.length ? (
        <>
          <div className="weekFacts">
            <div>
              Games<strong>{current.games.length}</strong>
              <span>{current.wins} won</span>
            </div>
            <div>
              Accuracy<strong>{format(current.accuracy)}</strong>
              <span>{delta("accuracy", " pp")}</span>
            </div>
            <div>
              Blunders / game<strong>{current.blunders.toFixed(2)}</strong>
              <span>{delta("blunders", " / game")}</span>
            </div>
          </div>
          <p>
            {previous.games.length
              ? "Compared with " +
                previous.games.length +
                " games from " +
                short(day(13)) +
                " – " +
                short(day(7)) +
                "."
              : "No analyzed games from the preceding seven days."}{" "}
            {current.games.length < 5 || previous.games.length < 5
              ? "Small sample. Treat changes as clues."
              : ""}
          </p>
          <section className="weekCoach">
            <small>Weekly coaching</small>
            <h3>{heading || "Keep testing your decisions"}</h3>
            {improved && (
              <p>
                <b>Less frequent</b> {improved}
              </p>
            )}
            {slipped && (
              <p>
                <b>More frequent</b> {slipped}
              </p>
            )}
            {previous.games.length > 0 && !improved && !slipped && (
              <p>The same share of games showed each pattern as last week.</p>
            )}
            <p>{plan}</p>
            {practice && (
              <button
                className="gold"
                onClick={() => start(practice, focus.subject)}
              >
                Practice {practice.length}{" "}
                {practice.length === 1 ? "position" : "positions"}{" "}
                <ArrowRight />
              </button>
            )}
          </section>
          <WeekDays
            key={day(0)}
            games={current.games}
            {...{ day, short, open }}
          />
          <h3>Did practice carry over?</h3>
          {returns.length ? (
            <>
              <p>
                You avoided a costly move in {held} of {returns.length}{" "}
                positions you had practiced on an earlier day. A drop of 3
                percentage points or more in winning chances counts as costly.
              </p>
              {returns.map(({ row, turn, held }, i) => (
                <button
                  className="returnLine"
                  key={i}
                  onClick={() => open(turn.g, turn.i, "review")}
                >
                  <b>{held ? "Held" : "Revisit"}</b>
                  <span>
                    vs {row.opponent} · {short(row.date)}
                  </span>
                  <strong>
                    {Math.floor(turn.i / 2) + 1}
                    {turn.m.color === "w" ? "." : "…"} {turn.m.san}
                  </strong>
                  <ArrowRight />
                </button>
              ))}
            </>
          ) : (
            <p>
              No exact matches yet. Practice your report positions, then refresh
              your report after playing more games.
            </p>
          )}
        </>
      ) : (
        <>
          <p>
            No dated games in this period. Update your report or choose an
            earlier week.
          </p>
          <button onClick={showReport}>
            View report <ArrowRight />
          </button>
        </>
      )}
    </section>
  );
}

export function Progress({
  rows,
  games,
  book,
  saved,
  date,
  start,
  open,
  showReport,
}) {
  const speeds = [...new Set(rows.map((r) => r.pace))];
  const [speed, change] = useState(speeds[0]);
  const player = rows[0]?.g.user,
    source = rows[0]?.g.source;
  const pool = useMemo(() => {
    const known = new Map(rows.map((r) => [keyOf(r.g), r]));
    const library = recent(games).filter(
      (g) =>
        player &&
        g.source === source &&
        g.user?.toLowerCase() === player.toLowerCase() &&
        sideOf(g) &&
        pace(g.h.TimeControl) === speed &&
        ["1-0", "0-1", "1/2-1/2"].includes(g.h.Result),
    );
    const stamp = (g) =>
      (g.h.UTCDate || g.h.Date || "") +
      " " +
      (g.h.UTCTime || g.h.StartTime || "");
    return [
      ...new Map(
        library
          .sort((a, b) => stamp(b).localeCompare(stamp(a)))
          .map((g) => [keyOf(g), g]),
      ).values(),
    ]
      .slice(0, 40)
      .map((g) => known.get(keyOf(g)) || summarize(g, book));
  }, [games, book, rows, speed]);
  const n = Math.floor(pool.length / 2),
    curr = skillScores(pool.slice(0, n)),
    prev = skillScores(pool.slice(n, n * 2));
  return (
    <>
      <div className="rpRow">
        <strong>
          {player} · {source} · {pool.length} recent games
        </strong>
        <select
          aria-label="Time control"
          value={speed}
          onChange={(e) => change(e.target.value)}
        >
          {speeds.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </div>
      <WeekReview
        key={speed}
        {...{ pool, saved, date, start, open, showReport }}
      />
      <section className="rpBox">
        <div className="rpRow">
          <h2>Are your habits changing?</h2>
        </div>
        {n < 3 ? (
          <p>
            Analyze at least six finished games at one time control to compare
            your play.
          </p>
        ) : (
          <>
            <p>
              Previous {n} → latest {n} analyzed games · {player} · {source}.
              Higher is better. Small samples can swing quickly.
            </p>
            {labels.map((label, i) => {
              const delta =
                curr[i] == null || prev[i] == null ? null : curr[i] - prev[i];
              return (
                <div className="trend" key={label}>
                  <b>{label}</b>
                  <span>
                    {format(prev[i])} → {format(curr[i])}
                  </span>
                  <strong
                    style={{
                      color:
                        delta == null
                          ? "inherit"
                          : delta < 0
                            ? "#e57871"
                            : "#29b499",
                    }}
                  >
                    {delta == null
                      ? "—"
                      : (delta > 0 ? "+" : "") + delta.toFixed(1) + " pp"}
                  </strong>
                </div>
              );
            })}
            <p>
              Changes are in percentage points. Missing clock data and games
              without a winning advantage are excluded from those rates.
            </p>
          </>
        )}
        <p>
          {Object.values(saved?.history || {}).filter((h) => h.complete).length}{" "}
          daily plans completed
        </p>
      </section>
    </>
  );
}
function Spar({ base, side, Board, opt, restart }) {
  const [history, record] = useState([]),
    [error, fail] = useState(false),
    [depth, level] = useState(6),
    [style, personalize] = useState("Strategist");
  const game = new Chess(base);
  for (const m of history) game.move(m.lan);
  const fen = game.fen(),
    over = game.isGameOver(),
    mine = game.turn() === side;
  const feedback = useMoveFeedback(history.findLast((m) => m.color === side));
  useEffect(() => {
    if (over || mine) return;
    let w,
      dead = false;
    async function reply() {
      try {
        w = worker();
        const r = pickReply(
          await w.run(fen, 5, "depth " + depth + " movetime 900"),
          fen,
          style,
        );
        if (dead) return;
        const m = line(fen, r?.pv?.slice(0, 1))[0];
        if (!m) throw Error();
        record((h) => [...h, m]);
      } catch {
        if (!dead) fail(true);
      }
    }
    reply();
    return () => {
      dead = true;
      w?.stop();
    };
  }, [history, depth, style]);
  return (
    <div className="scBoard">
      <Board
        fen={fen}
        flip={side === "b"}
        opt={opt}
        play={
          mine && !over ? (u) => record([...history, game.move(u)]) : undefined
        }
        move={history.at(-1)}
      />
      <div className="scBox">
        <small>STOCKFISH · YOU PLAY {side === "w" ? "WHITE" : "BLACK"}</small>
        <h2 role="status">
          {over
            ? game.isCheckmate()
              ? mine
                ? "Checkmate · Stockfish wins"
                : "Checkmate · You win"
              : "Draw"
            : error
              ? "Engine unavailable"
              : mine
                ? "Your move"
                : "Stockfish is thinking…"}
        </h2>
        {feedback && <p role="status">{feedback}</p>}
        <select
          aria-label="Playing style"
          value={style}
          onChange={(e) => {
            fail(false);
            personalize(e.target.value);
          }}
        >
          {["Attacker", "Defender", "Trickster", "Strategist", "Rival"].map(
            (v) => (
              <option key={v}>{v}</option>
            ),
          )}
        </select>
        <p>
          {
            {
              Attacker: "Prefers checks and forcing captures.",
              Defender: "Favors castling and exchanges.",
              Trickster: "Looks for checks and knight moves.",
              Strategist: "Favors the center and piece activity.",
              Rival:
                "Plays the strongest engine line. Try replaying your biggest mistake.",
            }[style]
          }
        </p>
        <select
          aria-label="Engine depth"
          value={depth}
          onChange={(e) => {
            fail(false);
            level(+e.target.value);
          }}
        >
          {[2, 6, 14].map((n, i) => (
            <option key={n} value={n}>
              {["Quick", "Standard", "Deep"][i]} · Depth {n}
            </option>
          ))}
        </select>
        <p>
          {history.map((m) => m.san).join(" ") ||
            "Play on the board to practice against the engine."}
        </p>
        <button
          disabled={history.length < (mine ? 2 : 1)}
          onClick={() => {
            fail(false);
            record(history.slice(0, mine ? -2 : -1));
          }}
        >
          Take back
        </button>
        <button
          className="gold"
          onClick={() => {
            fail(false);
            record([]);
          }}
        >
          <RotateCw /> Restart position
        </button>
        {["w", "b"].map((c) => (
          <button
            key={c}
            onClick={() => {
              fail(false);
              record([]);
              restart(c);
            }}
          >
            New game as {c === "w" ? "White" : "Black"}
          </button>
        ))}
      </div>
    </div>
  );
}
