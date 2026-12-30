import { pick, readBook, reserve, loadPuzzles } from "./puzzles.js";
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
import { explain } from "./tactics.js";
import { recent } from "./history.js";

const start = new Chess().fen();
import {
  ShieldCheck,
  Repeat2,
  BookOpen,
  Swords,
  ScanEye,
  ChartNoAxesCombined,
  MoveRight,
} from "lucide-react";
import { keyOf, lessons, summarize, sideOf, pace } from "./report.js";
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
  ["Progress", ChartNoAxesCombined, "Compare real games"],
];
const format = (n) => (n == null ? "—" : n.toFixed(1) + "%");
function exercise(t) {
  return {
    id: practiceKey(t),
    fen: t.m.before,
    title: t.type || t.allowed || t.phase,
    answer: t.best.lan,
    trap: t.m.lan,
    reason: explain(t.best) || "Compare the next forcing moves.",
    reply: t.reply?.san,
    source:
      t.g.h[t.m.color === "w" ? "Black" : "White"] +
      " · move " +
      (Math.floor(t.i / 2) + 1),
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
  const [mode, set] = useState("Today"),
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
        <button onClick={mode === "Today" ? showReport : () => go("Today")}>
          {mode === "Today"
            ? personal
              ? "View report"
              : "Analyze my games"
            : "← Back to studio"}
        </button>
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
                    : "START HERE"}
              </small>
              <h2>
                {personal ? (
                  completed === total ? (
                    "Today’s plan is complete"
                  ) : (
                    props.lesson[0]
                  )
                ) : (
                  <>
                    Train the moves <em>that matter.</em>
                  </>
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
            <Observatory />
          </section>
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
                  ["Sparring", "Woodpecker"].includes(name) ||
                  (["Progress", "Repertoire"].includes(name)
                    ? rows.length
                    : name === "Punish the mistake"
                      ? punish.length
                      : list.length),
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
          {!list.length && (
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
                Convert a missed win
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
          {...{ rows, Board, opt, spar, showReport }}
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
    ["What should I look for?", d.title + ". " + d.reason],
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
              {item.source || item.title}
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
function Repertoire({ rows, Board, opt, spar, showReport, start }) {
  const groups = new Map();
  for (const r of rows) {
    const name = r.opening + " · " + r.side;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(r);
  }
  const [name, select] = useState([...groups.keys()][0]),
    [ply, step] = useState(0);
  if (!name)
    return (
      <button onClick={showReport}>
        Build a report to import your openings
      </button>
    );
  const group = groups.get(name),
    spots = group
      .flatMap((r) =>
        r.turns.filter(
          (t) =>
            t.tags.includes("Openings") &&
            t.loss >= 3 &&
            t.m.lan !== t.best.lan,
        ),
      )
      .sort((a, b) => b.loss - a.loss);
  const r = group.find((r) => r.g === spots[0]?.g) || group[0];
  const moves = r.g.moves.slice(
    0,
    Math.max(1, r.depth, (spots[0]?.i ?? -1) + 1),
  );
  const m = moves[ply - 1];
  return (
    <div className="scBoard">
      <Board opt={opt} flip={r.side === "Black"} fen={r.g.fen[ply]} move={m} />
      <div className="scBox">
        <small>
          {group.length} GAMES ·{" "}
          {group.filter((r) => r.result === "Win").length} WINS
        </small>
        <select
          aria-label="Opening"
          value={name}
          onChange={(e) => {
            select(e.target.value);
            step(0);
          }}
        >
          {[...groups.keys()].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <h2>{m ? m.san : "Your game line"}</h2>
        <p>
          {m
            ? explain(m) || "Look for changes in control of the center."
            : "Step through your game against " + r.opponent + "."}
        </p>
        <div className="rpRow">
          <button disabled={!ply} onClick={() => step(ply - 1)}>
            Previous
          </button>
          {ply}/{moves.length}
          <button disabled={ply === moves.length} onClick={() => step(ply + 1)}>
            Next
          </button>
        </div>
        {spots.length > 0 && (
          <>
            <p>
              Biggest drop · {spots[0].m.san} instead of {spots[0].best.san}.{" "}
              {explain(spots[0].best)}
            </p>
            <button className="gold" onClick={() => start(spots, "Openings")}>
              Practice {spots.length} corrections
            </button>
          </>
        )}
        <button onClick={() => spar(r.g.fen[ply])}>Spar from here</button>
      </div>
    </div>
  );
}
function Progress({ rows, games, book, saved }) {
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
    <section className="rpBox">
      <div className="rpRow">
        <h2>Are your habits changing?</h2>
        {speed && (
          <select
            aria-label="Time control"
            value={speed}
            onChange={(e) => change(e.target.value)}
          >
            {speeds.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        )}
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

function Observatory() {
  return (
    <svg
      aria-hidden="true"
      className="landscape observatory"
      viewBox="0 0 900 460"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <radialGradient id="night" cx=".69" cy=".52" r=".62">
          <stop stopColor="#b8c99d" />
          <stop offset=".39" stopColor="#508477" />
          <stop offset=".82" stopColor="#153e3a" />
          <stop offset="1" stopColor="#112e2b" />
        </radialGradient>
        <linearGradient id="bronze">
          <stop stopColor="#745237" />
          <stop offset=".11" stopColor="#e5b976" />
          <stop offset=".34" stopColor="#fff1bd" />
          <stop offset=".57" stopColor="#c78a4b" />
          <stop offset=".92" stopColor="#734734" />
          <stop offset="1" stopColor="#c7975b" />
        </linearGradient>
        <linearGradient id="mist" x2="0" y2="1">
          <stop stopColor="#cfe5bc" stopOpacity=".48" />
          <stop offset="1" stopColor="#2d6257" stopOpacity="0" />
        </linearGradient>
        <g id="tower">
          <path
            fill="url(#bronze)"
            stroke="#fee9a4"
            strokeWidth="1.3"
            d="M-67-214h29v24h25v-24h26v24h25v-24h29v53l-24 18h-86l-24-18Z"
          />
          <path
            fill="url(#bronze)"
            d="M-42-145h84q-12 75 19 107H-61q31-32 19-107"
          />
          <path
            fill="#442e28"
            opacity=".48"
            d="M-42-138H42l-1 11-81-7zM-67-164H67l-7 6H-60Z"
          />
          <path fill="url(#bronze)" d="M-52-35Q-77-32-74-16H74Q77-32 52-35" />
          {[-145, -41, -11].map((y, i) => (
            <rect
              key={y}
              x={-51 - i * 14}
              y={y}
              width={102 + i * 28}
              height={i === 2 ? 17 : 10}
              rx="5"
              fill="url(#bronze)"
              stroke="#fcdd9a"
              strokeWidth="1"
            />
          ))}
          <path
            d="M-41-126Q-35-84-54-51M-56-204V-171M-66-23H-1"
            stroke="#fff9d7"
            strokeWidth="2.5"
            fill="none"
          />
        </g>
      </defs>
      <path fill="url(#night)" d="M0 0H900V460H0z" />
      {Array.from({ length: 68 }, (_, i) => (
        <circle
          key={i}
          fill="#fff4cf"
          cx={270 + ((i * 73) % 627)}
          cy={(i * i * 7 + 18) % 270}
          r={i % 4 === 0 ? 1.6 : 0.8}
          opacity=".68"
        />
      ))}
      <g transform="translate(620 205)">
        <circle r="128" fill="#fbe6b4" />
        {[144, 180, 216].map((r) => (
          <circle key={r} r={r} fill="none" stroke="#ffe1ac" opacity=".47" />
        ))}
        {Array.from({ length: 72 }, (_, i) => (
          <path
            key={i}
            transform={"rotate(" + i * 5 + ")"}
            stroke="#fff3c4"
            d={i % 6 ? "M0 -179v5" : "M0 -179v12"}
          />
        ))}
        <path fill="#fff5bf" d="M126-140l5 14 14 5-14 4-5 14-4-14-14-4 14-5z" />
      </g>
      <path
        fill="#4e7767"
        d="M0 280L332 161 495 261 568 202 665 255 848 139 900 173V460H0Z"
      />
      <path fill="url(#mist)" d="M0 267L425 211 588 279 900 177V370H0Z" />
      <path fill="#24544d" d="M0 203L389 274 469 236 635 302 900 206V460H0Z" />
      <path fill="#103932" d="M0 260L488 310 900 263V460H0Z" />
      <path fill="#102e2b" d="M0 314H900V460H0z" />
      {[314, 332, 357, 396, 460].slice(1).map((y, j) => {
        const above = [314, 332, 357, 396][j];
        const x = (i, h) => 620 + i * (70 + (h - 314) * 0.61);
        return (
          <g key={j}>
            {Array.from({ length: 14 }, (_, k) => k - 10).map((i) => (
              <polygon
                key={i}
                fill={(i + j) % 2 ? "#78a391" : "#163f3c"}
                opacity={0.58 - j * 0.08}
                points={[
                  [x(i, above), above],
                  [x(i + 1, above), above],
                  [x(i + 1, y), y],
                  [x(i, y), y],
                ].join(" ")}
              />
            ))}
          </g>
        );
      })}
      <ellipse cx="628" cy="365" rx="133" ry="16" fill="#0c2523" opacity=".7" />
      <use href="#tower" transform="translate(620 354) scale(1.16)" />
    </svg>
  );
}
