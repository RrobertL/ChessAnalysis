import React, { useState, useMemo, useEffect } from "react";
import { Chess } from "chess.js";
import {
  Crown,
  Target,
  ArrowRight,
  Check,
  ChessKnight,
  MessagesSquare,
  ChartColumn,
  RotateCw,
} from "lucide-react";
import { grades, accuracy, line, worker, names, phases } from "./engine.js";
import { explain } from "./tactics.js";
import { recent } from "./history.js";

const start = new Chess().fen();
const starters = [
  [
    "Back rank",
    "6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1",
    "e1e8",
    "The pawns on f7, g7 and h7 block the king’s escape.",
  ],
  [
    "Royal fork",
    "4k3/8/8/1N3q2/8/8/8/6K1 w - - 0 1",
    "b5d6",
    "Check on d6 and attack the queen on f5 at the same time.",
  ],
  [
    "Finish the attack",
    "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq g3 0 2",
    "d8h4",
    "The diagonal to e1 is open. The king has no safe square.",
  ],
].map(([title, fen, answer, reason]) => ({ title, fen, answer, reason }));
const pct = (n, d) => (d ? Math.round((100 * n) / d) + "%" : "—");
function report(games, player, book) {
  const rows = [],
    drills = [],
    leads = [];
  let blunders = 0,
    pressure = 0,
    timed = 0,
    opening = 0,
    early = 0,
    miss = 0,
    opps = 0;
  for (const g of games) {
    const white = g.h.White?.toLowerCase() === player.toLowerCase();
    if (!white && g.h.Black?.toLowerCase() !== player.toLowerCase()) continue;
    const color = white ? "w" : "b",
      sign = white ? 1 : -1;
    const { result } = grades(g, g.data, book);
    const boundary = phases(g.moves, book)[0][2];
    const outcome = g.h.Result;
    const status =
      outcome === "1/2-1/2"
        ? "Draw"
        : ["1-0", "0-1"].includes(outcome)
          ? (outcome === "1-0") === white
            ? "Win"
            : "Loss"
          : "Unfinished";
    const rival = white ? g.h.Black : g.h.White;
    rows.push({ rival, status, acc: accuracy(g.moves, result, color) });
    let leading = false;
    g.moves.forEach((m, i) => {
      if (m.color !== color || result[i].forced) return;
      const { grade, loss } = result[i],
        pv = g.data[i].pv;
      const best = line(m.before, pv.slice(0, 1))[0];
      if (!best) return;
      if (grade === 9) blunders++;
      if (i < boundary) {
        opening++;
        if (grade >= 6) early++;
      }
      if (best.captured || /[+#]/.test(best.san)) {
        opps++;
        if (grade >= 6) miss++;
      }
      if (g.clocks[i]) {
        timed++;
        if (g.clocks[i].split(":").reduce((a, b) => 60 * a + Number(b), 0) < 30)
          pressure++;
      }
      const d = {
        fen: m.before,
        title:
          "vs " +
          rival +
          " · " +
          m.before.split(" ")[5] +
          (white ? "." : "..."),
        answer: best.lan,
        loss,
        played: m.san,
        grade,
        reason:
          explain(best) ||
          (best.san.endsWith("#")
            ? "This is checkmate."
            : "Stockfish continues with " +
              line(m.before, pv.slice(0, 5))
                .map((x) => x.san)
                .join(" ") +
              "."),
      };
      if (!leading && g.data[i].score * sign >= 200) {
        leads.push({ ...d, status });
        leading = true;
      }
      if (grade >= 6 && m.lan !== best.lan) drills.push(d);
    });
    if (rows.length === 20) break;
  }
  drills.sort((a, b) => b.loss - a.loss);
  const finished = rows.filter((x) => x.status !== "Unfinished"),
    wins = finished.filter((x) => x.status === "Win").length;
  const acc = rows.map((x) => Number(x.acc)).filter(Number.isFinite);
  const metrics = [
    [
      "Blunders",
      rows.length ? blunders : "—",
      "Moves costing over 19 percentage points of winning chances.",
    ],
    [
      "Tactics",
      pct(opps - miss, opps),
      "Moves avoiding an error when the top move checks or captures.",
    ],
    [
      "Conversion",
      pct(
        leads.filter((x) => x.status === "Win").length,
        leads.filter((x) => x.status !== "Unfinished").length,
      ),
      "Wins in finished games where you had a +2 or greater advantage on your turn.",
    ],
    [
      "Clock",
      pct(pressure, timed),
      "Timed moves finished with less than 30 seconds remaining.",
    ],
    [
      "Openings",
      pct(opening - early, opening),
      "Opening moves without an inaccuracy, mistake, miss or blunder.",
    ],
  ];
  const focus = !rows.length
    ? "Start with a forcing move. Before you move, look for checks, captures and threats."
    : early >= 2 && early >= drills.length / 2
      ? "Focus on the opening. Before developing, check what your opponent’s last move attacked."
      : leads.some((x) => ["Draw", "Loss"].includes(x.status))
        ? "Practice converting a lead. Check for counterplay before simplifying."
        : blunders
          ? "Start with blunder prevention. After choosing a move, look for your opponent’s strongest check or capture."
          : drills.length
            ? "Revisit your closest decisions. Compare two candidate moves before committing."
            : "Work on calculation. Try to predict Stockfish’s reply before each move.";
  return {
    rows,
    drills,
    leads,
    metrics,
    focus,
    rate: pct(wins, finished.length),
    accuracy: acc.length
      ? (acc.reduce((a, b) => a + b, 0) / acc.length).toFixed(1) + "%"
      : "—",
  };
}
const tabs = [
  ["Overview", ChartColumn],
  ["Challenges", Target],
  ["Sparring", ChessKnight],
  ["Ask coach", MessagesSquare],
];
export function SuperCoach({ games, book, Board, opt, scoped }) {
  const saved = useMemo(() => recent(games), [games]);
  const players = [
    ...new Set(
      [
        ...saved
          .map((g) => g.user)
          .filter(
            (u) =>
              u &&
              saved.some((g) =>
                [g.h.White, g.h.Black].some(
                  (n) => n?.toLowerCase() === u.toLowerCase(),
                ),
              ),
          ),
        ...saved.flatMap((g) => [g.h.White, g.h.Black]),
      ].filter(Boolean),
    ),
  ];
  const [player, choose] = useState(() => {
    try {
      const p = localStorage[scoped("student")];
      if (players.includes(p)) return p;
    } catch {}
    return players[0] || "";
  });
  return (
    <main className="superPage">
      <div className="scTop">
        <h1>
          <Crown /> Super Coach
        </h1>
        {players.length > 0 && (
          <select
            aria-label="Coach player"
            value={player}
            onChange={(e) => {
              choose(e.target.value);
              try {
                localStorage[scoped("student")] = e.target.value;
              } catch {}
            }}
          >
            {players.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        )}
      </div>
      <Studio key={player} {...{ saved, book, Board, opt, player, scoped }} />
    </main>
  );
}
function Studio({ saved, book, Board, opt, player, scoped }) {
  const stats = useMemo(
    () => report(saved, player, book),
    [saved, player, book],
  );
  const { rows, drills, metrics, focus, leads } = stats;
  const [tab, set] = useState("Overview"),
    [idx, index] = useState(0),
    [base, Base] = useState(start),
    [side, Side] = useState("w");
  const key = scoped("plan:" + player),
    day = new Date().toDateString();
  const [done, mark] = useState(() => {
    try {
      const x = JSON.parse(localStorage[key]);
      if (x.day === day) return x.items;
    } catch {}
    return [];
  });
  function complete(id) {
    if (done.includes(id)) return;
    const items = [...done, id];
    mark(items);
    try {
      localStorage[key] = JSON.stringify({ day, items });
    } catch {}
  }
  const tasks = [
    ...new Map([...drills, ...starters].map((d) => [d.fen, d])).values(),
  ];
  const plan = tasks.slice(0, 3);
  const spar = (fen) => {
    Base(fen);
    Side(new Chess(fen).turn());
    set("Sparring");
  };
  return (
    <>
      <div className="scTabs">
        {tabs.map(([label, Icon]) => (
          <button
            key={label}
            className={tab === label ? "gold" : ""}
            onClick={() => set(label)}
          >
            <Icon />
            {label}
          </button>
        ))}
      </div>
      {tab === "Overview" ? (
        <>
          <div className="scGrid">
            <div className="scHero">
              <small>YOUR TRAINING FOCUS</small>
              <h2>
                {player ? "Welcome, " + player : "Build your chess habits"}
              </h2>
              <p>{focus}</p>
              <button
                className="gold"
                onClick={() => {
                  index(
                    Math.max(
                      0,
                      plan.findIndex((d) => !done.includes(d.fen)),
                    ),
                  );
                  set("Challenges");
                }}
              >
                {plan.every((d) => done.includes(d.fen))
                  ? "Practice again"
                  : "Start training"}
                <ArrowRight />
              </button>
            </div>
            <div className="scBox">
              <h2>
                Today’s plan{" "}
                <small>
                  {plan.filter((d) => done.includes(d.fen)).length}/3
                </small>
              </h2>
              {plan.map((d, i) => (
                <button
                  className="scRow"
                  key={d.fen}
                  onClick={() => {
                    index(i);
                    set("Challenges");
                  }}
                >
                  {done.includes(d.fen) ? <Check /> : <Target />}
                  {d.title}
                  <ArrowRight />
                </button>
              ))}
            </div>
          </div>
          <div className="scBox">
            <h2>
              Chess health{" "}
              <small>
                {rows.length} recent {rows.length === 1 ? "game" : "games"}
              </small>
            </h2>
            {rows.length ? (
              <p>
                Win rate <b>{stats.rate}</b> · Average accuracy{" "}
                <b>{stats.accuracy}</b>
              </p>
            ) : (
              <p>
                Complete a game analysis to personalize this report. You can
                start training right away.
              </p>
            )}
            <div className="scStats">
              {metrics.map(([k, v, desc]) => (
                <div key={k}>
                  {k}
                  <strong>{v}</strong>
                  <small>{desc}</small>
                </div>
              ))}
            </div>
          </div>
          {leads.length > 0 && (
            <div className="scBox">
              <h2>Convert your advantage</h2>
              <p>Play out a winning position against Stockfish.</p>
              {leads.slice(0, 3).map((d, i) => (
                <button className="scRow" key={i} onClick={() => spar(d.fen)}>
                  {d.title} · {d.status}
                  <ArrowRight />
                </button>
              ))}
            </div>
          )}
          {rows.length > 0 && (
            <div className="scBox">
              <h2>Recent form</h2>
              {rows.map((x, i) => (
                <div className="scRow" key={i}>
                  <b>vs {x.rival}</b>
                  <span>{x.acc} accuracy</span>
                  <strong>{x.status}</strong>
                </div>
              ))}
            </div>
          )}
        </>
      ) : tab === "Challenges" ? (
        <Challenge
          key={idx}
          {...{ Board, opt, idx, tasks, complete, spar, index, done }}
        />
      ) : tab === "Sparring" ? (
        <Spar
          key={base + side}
          {...{ base, side, Board, opt }}
          restart={(color) => {
            Base(start);
            Side(color);
          }}
        />
      ) : (
        <Questions stats={stats} />
      )}
    </>
  );
}
function Challenge({ Board, opt, idx, tasks, complete, spar, index, done }) {
  const d = tasks[idx],
    flip = new Chess(d.fen).turn() === "b",
    best = line(d.fen, [d.answer])[0];
  const [msg, say] = useState(""),
    [show, reveal] = useState(false),
    [hint, Hint] = useState(false);
  function play(u) {
    const m = line(d.fen, [u])[0];
    if (u === d.answer || m?.san.endsWith("#")) {
      complete(d.fen);
      say("Correct! " + m.san);
      reveal(m);
    } else say(m.san + " isn’t the target move. Try another idea.");
  }
  return (
    <div className="scBoard">
      <Board
        key={idx}
        fen={show?.after || d.fen}
        move={show || null}
        flip={flip}
        opt={opt}
        play={show ? undefined : play}
        arrows={hint && !show ? [[d.answer, "#ffa633"]] : []}
      />
      <div className="scBox">
        <small>
          CHALLENGE {idx + 1} / {tasks.length}{" "}
          {done.includes(d.fen) ? " · SOLVED" : ""}
        </small>
        <h2>{d.title}</h2>
        <p>
          {flip ? "Black" : "White"} to move. Find{" "}
          {d.played ? "Stockfish’s top move" : "the tactic"}.
        </p>
        <p role="status">{msg}</p>
        {show ? (
          <>
            <p>
              {d.played &&
                "In the game you played " +
                  d.played +
                  " (" +
                  names[d.grade] +
                  "). "}
              {show.lan === best.lan ? d.reason : "Checkmate."}
            </p>
            <button
              onClick={() => {
                reveal(false);
                say("");
                Hint(false);
              }}
            >
              Retry
            </button>
            <button onClick={() => spar(d.fen)}>Spar from here</button>
          </>
        ) : (
          <>
            <button
              onClick={() => {
                Hint(true);
                say("Look at " + best.from + " → " + best.to + ".");
              }}
            >
              Hint
            </button>
            <button
              onClick={() => {
                reveal(best);
                say("Solution · " + best.san);
              }}
            >
              Show solution
            </button>
          </>
        )}
        <button
          className="gold"
          onClick={() => index((idx + 1) % tasks.length)}
        >
          Next challenge <ArrowRight />
        </button>
        {idx > 0 && (
          <button onClick={() => index(idx - 1)}>Previous challenge</button>
        )}
      </div>
    </div>
  );
}
function Spar({ base, side, Board, opt, restart }) {
  const [history, record] = useState([]),
    [error, fail] = useState(false),
    [depth, level] = useState(6);
  const game = new Chess(base);
  for (const m of history) game.move(m.lan);
  const fen = game.fen(),
    over = game.isGameOver(),
    mine = game.turn() === side;
  useEffect(() => {
    if (over || mine) return;
    let w,
      dead = false;
    async function reply() {
      try {
        w = worker();
        const [r] = await w.run(fen, 1, "depth " + depth + " movetime 800");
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
  }, [history, depth]);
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
function Questions({ stats }) {
  const { focus, drills, metrics, rows } = stats;
  const d = drills[0];
  const answers = [
    ["What should I train?", focus],
    [
      "What cost me the most?",
      d
        ? d.title +
          " " +
          d.played +
          " dropped your estimated winning chances by " +
          d.loss.toFixed(1) +
          " percentage points. Try " +
          line(d.fen, [d.answer])[0].san +
          ". " +
          d.reason
        : rows.length
          ? "No graded errors with an alternative were found."
          : "Analyze a game first to find your biggest missed opportunity.",
    ],
    ...metrics.map(([k, v, desc], i) => [
      "How about " + k.toLowerCase() + "?",
      (v === "—" ? "No matching positions yet." : k + " · " + v + ". " + desc) +
        " " +
        [
          "Before moving, check the opponent’s checks, captures and threats.",
          "Start with forcing moves. Look for checks that also attack a second target.",
          "When ahead, trade pieces when safe and keep your king protected.",
          "Reserve time for critical decisions. Under 30 seconds, favor simple moves.",
          "Develop knights and bishops, contest the center and castle early.",
        ][i],
    ]),
  ];
  const [q, ask] = useState(0);
  return (
    <div className="scBox">
      <h2>Ask your coach</h2>
      <small>Guided answers based on your local report</small>
      <div className="scAnswers">
        {answers.map(([title], i) => (
          <button
            key={title}
            className={i === q ? "gold" : ""}
            onClick={() => ask(i)}
          >
            {title}
          </button>
        ))}
      </div>
      <p role="status">{answers[q][1]}</p>
    </div>
  );
}
