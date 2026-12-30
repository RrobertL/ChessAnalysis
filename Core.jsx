import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  ArrowRight,
  ChessKnight,
  Settings,
  ChevronRight,
  ChevronLeft,
  Maximize,
  Minimize,
  FlipVertical2,
} from "lucide-react";
import {
  grades,
  phases,
  accuracy,
  line,
  worker,
  names,
  colors,
  win,
} from "./engine";
import { recent } from "./history";
import { checkMove } from "./moveFeedback";
import { explain } from "./tactics";

export function side(g) {
  if (g.side) return g.side;
  if (!g.user || g.user === "Guest") return null;
  return ["White", "Black"]
    .find((x) => g.h[x]?.toLowerCase() === g.user.toLowerCase())?.[0]
    .toLowerCase();
}
function player(g, c) {
  const name = g.h[c === "w" ? "White" : "Black"];
  return name && name !== "?" ? name : c === "w" ? "White" : "Black";
}
function match(g) {
  return player(g, "w") + "  ·  " + player(g, "b");
}
export function CoreNav({ page, Page, M }) {
  return (
    <div className="coreNav">
      <strong>
        <ChessKnight />
        Chesslab
      </strong>
      <div>
        {[
          ["Home", "Review"],
          ["Drill", "Drill"],
          ["Trends", "Progress"],
        ].map(([id, name]) => (
          <button
            key={id}
            aria-current={
              page === id ||
              (id === "Home" &&
                !["Trends", "Drill", "Progress"].includes(page)) ||
              (id === "Trends" && page === "Progress")
                ? "page"
                : undefined
            }
            onClick={() => Page(id)}
          >
            {name}
          </button>
        ))}
      </div>
      <button title="Settings" onClick={() => M("Settings")}>
        <Settings />
      </button>
    </div>
  );
}
export function Start({ children, games, open, Page, beginImport }) {
  return (
    <div className="coreStart">
      <div className="coreIntro">
        <div>
          <small>Game review</small>
          <h1>Review your game</h1>
          <p>Find the turning points and practice the moves you missed.</p>
        </div>
        <img alt="" src={window.packed?.["/orbit.webp"] || "/orbit.webp"} />
      </div>
      {children}
      <div className="coreRow">
        <span>Local analysis · No account needed</span>
        <button onClick={() => beginImport("PGN")}>Import a file</button>
      </div>
      {games.length > 0 && (
        <>
          <div className="coreRow">
            <h2>Recent games</h2>
            <button onClick={() => Page("Games")}>
              All games <ChevronRight />
            </button>
          </div>
          {games.slice(0, 5).map((g) => (
            <button className="gameEntry" key={g.id} onClick={() => open(g)}>
              <b>{match(g)}</b>
              <span>{g.h.Result}</span>
              <small>{g.data ? "Reviewed" : "Review"}</small>
              <ChevronRight />
            </button>
          ))}
        </>
      )}
    </div>
  );
}
export function summary(g, book, opt) {
  const color = side(g),
    { result, opening } = grades(g, g.data, book),
    parts = phases(g.moves, book);
  const errors = [];
  result.forEach((r, i) => {
    if (
      g.moves[i].color !== color ||
      r.grade < 7 ||
      !g.data[i].pv.length ||
      g.data[i].pv[0] === g.moves[i].lan
    )
      return;
    const phase = parts.find(([, a, b]) => i >= a && i < b)[0];
    if (
      (phase === "Opening" && opt.opening === false) ||
      (phase === "Endgame" && opt.endgame === false)
    )
      return;
    const reply = line(g.fen[i + 1], g.data[i + 1].pv.slice(0, 1))[0];
    const theme = r.missedMate
      ? "Missed mate"
      : reply?.san.endsWith("#")
        ? "Mate in one allowed"
        : reply?.captured
          ? "Captures allowed"
          : phase + " decisions";
    errors.push({ g, i, phase, opening, theme, ...r });
  });
  return {
    g,
    color,
    acc: accuracy(g.moves, result, color),
    errors: errors.sort((a, b) => b.loss - a.loss),
  };
}
export function dedup(items) {
  const seen = new Set();
  return items.filter(({ g, i }) => {
    const id = g.fen[i].split(" ").slice(0, 4).join(" ");
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}
export function Learn({
  games,
  book,
  opt,
  Page,
  Board,
  open,
  markTrainingDay,
  session,
  progress,
}) {
  const history = useMemo(
    () =>
      recent(games)
        .filter(side)
        .slice(0, 20)
        .map((g) => summary(g, book, opt)),
    [games, opt, book],
  );
  const rows = history.filter((x) => x.acc !== "–").reverse();
  const errors = history.flatMap((x) => x.errors);
  const spots = Object.entries(
    errors.reduce((all, x) => {
      all[x.theme] = (all[x.theme] || 0) + 1;
      return all;
    }, {}),
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
  const [index, setIndex] = useState(0);

  const queue = useMemo(() => {
    if (session)
      return session.filter(
        (x) =>
          !(
            (x.phase === "Opening" && opt.opening === false) ||
            (x.phase === "Endgame" && opt.endgame === false)
          ),
      );
    const all = dedup(errors.filter((x) => x.grade === 9));
    const now = new Date(),
      offset = all.length
        ? (Math.floor(
            Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) /
              86400000,
          ) *
            (all.length > 5 ? 3 : 1)) %
          all.length
        : 0;
    return [...all.slice(offset), ...all.slice(0, offset)].slice(0, 3);
  }, [history, session]);
  const empty = (
    <>
      <p>Review a game to start tracking your own moves here.</p>
      <button className="gold" onClick={() => Page("Home")}>
        Review a game <ArrowRight />
      </button>
    </>
  );
  if (progress)
    return (
      <div className="coreStart">
        <small>
          {history.length} recent {history.length === 1 ? "review" : "reviews"}
        </small>
        <h1>Progress</h1>
        {!history.length ? (
          empty
        ) : (
          <>
            <div className="coreRow">
              <h2>Accuracy</h2>
              <b>
                {rows.length ? rows.at(-1).acc + "% latest" : "No graded moves"}
              </b>
            </div>
            {rows.length > 0 && (
              <>
                <div className="trendBars">
                  {rows.map(({ g, acc }) => (
                    <button
                      key={g.id}
                      title={match(g) + " · " + acc + "%"}
                      onClick={() => open(g)}
                      style={{ height: Math.max(4, +acc) + "%" }}
                    />
                  ))}
                </div>
                <div className="coreRow">
                  <span>Oldest</span>
                  <span>Latest</span>
                </div>
              </>
            )}
            <h2>Top blind spots</h2>
            <p>Recurring patterns in mistakes, misses and blunders.</p>
            {spots.map(([name, n]) => (
              <div className="coreRow" key={name}>
                <strong>{name}</strong>
                <code>
                  {n} {n === 1 ? "move" : "moves"}
                </code>
              </div>
            ))}
            {!spots.length && <p>No major mistakes in enabled phases.</p>}
            <button onClick={() => Page("Progress")}>
              Detailed player report <ArrowRight />
            </button>
          </>
        )}
      </div>
    );
  if (!queue.length)
    return (
      <div className="coreStart">
        <small>Personal practice</small>
        <h1>Drill</h1>
        {history.length ? (
          <>
            <p>
              No blunders found in the enabled phases of your last{" "}
              {history.length} reviewed games.
            </p>
            <button onClick={() => Page("Home")}>Review another game</button>
          </>
        ) : (
          empty
        )}
      </div>
    );
  if (index >= queue.length)
    return (
      <div className="coreStart">
        <small>Session complete</small>
        <h1>{queue.length} positions solved</h1>
        <button className="gold" onClick={() => Page("Trends")}>
          See progress <ArrowRight />
        </button>
      </div>
    );
  return (
    <Exercise
      key={index + queue[index].g.fen[queue[index].i]}
      {...{ Board, opt, markTrainingDay }}
      item={queue[index]}
      number={index + 1}
      total={queue.length}
      next={() => setIndex(index + 1)}
    />
  );
}
function Exercise({ item, number, total, Board, opt, markTrainingDay, next }) {
  const { g, i, phase, opening } = item,
    fen = g.fen[i],
    m = g.moves[i],
    pv = line(fen, g.data[i].pv.slice(0, phase === "Opening" ? 6 : 3));
  const [msg, set] = useState(""),
    [solved, solve] = useState(null),
    [at, seek] = useState(0);
  const active = useRef(null);
  useEffect(
    () => () => {
      active.current?.stop();
      active.current = null;
    },
    [],
  );
  async function play(u) {
    if (solved || active.current) return;
    const choice = line(fen, [u])[0];
    if (!choice) return;
    let text =
      "Best move. " +
      (explain(choice) || "Compare the continuation with your game.");
    if (u !== pv[0].lan) {
      try {
        const w = (active.current = worker());
        set("Checking " + choice.san + "…");
        const answer = await checkMove(choice, w);
        if (w !== active.current) return;
        active.current = null;
        if (!answer.ok) return set(answer.message);
        text = answer.message;
      } catch {
        active.current = null;
        return set("Could not check this move. Try again.");
      }
    }
    markTrainingDay();
    set(text);
    solve(choice);
  }
  return (
    <div className="studyGrid">
      <div>
        <Board
          fen={at ? pv[at - 1].after : solved?.after || fen}
          flip={m.color === "b"}
          opt={opt}
          play={solved ? undefined : play}
        />
      </div>
      <div className="studyText">
        <small>
          Drill {number} / {total} · {phase}
        </small>
        <h2>{(phase === "Opening" && opening) || match(g)}</h2>
        <p>
          Move {Math.floor(i / 2) + 1} · {m.color === "w" ? "White" : "Black"}{" "}
          to play
        </p>
        <div aria-live="polite">
          {msg || "Find a better move than " + m.san + "."}
        </div>
        {solved ? (
          <>
            <p>Recommended line</p>
            <div className="lineChoice">
              {pv.map((x, j) => (
                <button
                  key={j}
                  aria-pressed={at === j + 1}
                  onClick={() => seek(j + 1)}
                >
                  {x.san}
                </button>
              ))}
            </div>
            <button className="gold" onClick={next}>
              {number === total ? "Finish" : "Next position"} <ArrowRight />
            </button>
          </>
        ) : (
          <button
            onClick={() =>
              set(
                "Look at the " +
                  {
                    p: "pawn",
                    n: "knight",
                    b: "bishop",
                    q: "queen",
                    k: "king",
                    r: "rook",
                  }[pv[0].piece] +
                  " on " +
                  pv[0].from +
                  ".",
              )
            }
          >
            Hint
          </button>
        )}
      </div>
    </div>
  );
}
export function Review({
  g,
  board,
  graph,
  score,
  fmt,
  flip,
  F,
  engine,
  progress,
  done,
  pos,
  go,
  step,
  branch,
  B,
  n,
  move,
  message,
  detail,
  better,
  variationFeedback,
  Page,
  M,
  start,
  book,
  opt,
  result,
}) {
  const [focus, toggle] = useState(false);
  const queue = useMemo(
    () =>
      done && g.source !== "Shared" && side(g)
        ? dedup(summary(g, book, opt).errors).slice(0, 3)
        : [],
    [g, done, book, opt, result],
  );
  useEffect(() => {
    const escape = (e) => {
      if (e.key === "Escape") toggle(false);
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  const why = branch
    ? variationFeedback || "Explore this line, then return to the game."
    : !pos
      ? "Use the arrows to step through the game."
      : n == null
        ? "Checking this position…"
        : n >= 6 && better
          ? detail
            ? detail.replace(/\.$/, "") + " — try " + better + " instead."
            : "Try " + better + " to keep a stronger position."
          : n === 0
            ? "This sacrifice keeps a strong position."
            : move?.san.endsWith("#")
              ? "The king has no legal escape and the check cannot be blocked."
              : message.split(/(?<=\.) /)[0];
  return (
    <div className={"reviewSpace" + (focus ? " focused" : "")}>
      <div className="reviewTop">
        {!focus && (
          <>
            <button onClick={() => Page("Home")}>
              <ChevronLeft />
              Review
            </button>
            <strong>{match(g)}</strong>
            <button title="Flip board" onClick={() => F(!flip)}>
              <FlipVertical2 />
            </button>
            <button title="Settings" onClick={() => M("Settings")}>
              <Settings />
            </button>
          </>
        )}
        <button aria-pressed={focus} onClick={() => toggle(!focus)}>
          {focus ? <Minimize /> : <Maximize />}
          {focus ? "Exit focus" : "Focus mode"}
        </button>
      </div>
      <div className="studyGrid">
        <div>
          <div className="wrap">
            <div className={"evaluation" + (flip ? " reversed" : "")}>
              <div style={{ height: win(score?.score || 0) + "%" }} />
              <b>{score ? fmt(score) : ""}</b>
            </div>
            {board}
          </div>
          {!focus && graph}
        </div>
        <div className="studyText">
          <div className="oneNote" aria-live="polite">
            <small>
              {branch
                ? "Variation"
                : pos
                  ? "Move " +
                    Math.ceil(pos / 2) +
                    " · " +
                    (move.color === "w" ? "White" : "Black")
                  : "Starting position"}
            </small>
            {move && (
              <h2>
                {move.san} <span style={{ color: colors[n] }}>{names[n]}</span>
              </h2>
            )}
            <p>{why}</p>
            <div className="stepRow">
              <button
                title="Previous"
                onClick={() => step(-1)}
                disabled={!(branch ? branch.at : pos)}
              >
                <ChevronLeft />
              </button>
              {branch ? (
                <button onClick={() => B(null)}>Back to game</button>
              ) : (
                <code>
                  {pos} / {g.moves.length}
                </code>
              )}
              <button
                title="Next move"
                onClick={() => step(1)}
                disabled={
                  branch
                    ? branch.at === branch.moves.length
                    : pos === g.moves.length
                }
              >
                <ChevronRight />
              </button>
            </div>
          </div>
          {!focus && (
            <>
              {!done ? (
                progress
              ) : queue.length ? (
                <button className="gold" onClick={() => start(queue)}>
                  Drill Your {queue.length > 1 ? queue.length + " " : ""}Biggest
                  Mistake{queue.length > 1 ? "s" : ""} <ArrowRight />
                </button>
              ) : (
                <p>
                  {side(g)
                    ? "No major mistakes in enabled phases."
                    : "Import your game with your side selected to unlock drills."}
                </p>
              )}
              <details className="engineDetails">
                <summary>Engine & variations</summary>
                {engine || <p>Game over</p>}
                <button onClick={() => M("Deep review")}>Deep review</button>
              </details>
              <div className="moveSheet">
                {g.moves.map((m, i) => (
                  <React.Fragment key={i}>
                    {i % 2 === 0 && <code>{i / 2 + 1}.</code>}
                    <button
                      className={pos === i + 1 ? "current" : ""}
                      onClick={() => go(i + 1)}
                    >
                      {m.san}
                      <span style={{ color: colors[result[i]?.grade] }}>
                        {
                          ["!!", "!", "", "", "", "", "?!", "?", "×", "??"][
                            result[i]?.grade
                          ]
                        }
                      </span>
                    </button>
                  </React.Fragment>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
