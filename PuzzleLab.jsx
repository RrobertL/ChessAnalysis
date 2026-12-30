import React, { useEffect, useState, useRef } from "react";
import { Chess } from "chess.js";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChessKing,
  ChessQueen,
  ChessKnight,
  ChessBishop,
  ChessRook,
  ChessPawn,
  Repeat2,
  Shuffle,
  Lightbulb,
  Bookmark,
  Target,
} from "lucide-react";
import { explain } from "./tactics.js";
import { dayKey } from "./report.js";
import { line, describeLine } from "./engine.js";
import { checkMove } from "./moveFeedback.js";
import { celebrate } from "./feedback.js";
import {
  loadPuzzles,
  readBook,
  themes,
  grade,
  newRun,
  todayTopic,
} from "./puzzles.js";

const icons = [
  ChessKing,
  ChessQueen,
  ChessKnight,
  ChessBishop,
  ChessRook,
  ChessPawn,
];
const title = (r) =>
  r.type === "saved"
    ? "Saved puzzles"
    : r.type === "retry"
      ? "Mistake review"
      : r.group < 0
        ? "Mixed practice"
        : themes[r.group][0];
export function PuzzleLab({
  Board,
  opt,
  scoped,
  daily,
  home,
  hub,
  basics,
  notify,
}) {
  const key = scoped("puzzleBook1");
  const [book, setBook] = useState(() => readBook(key)),
    [pool, load] = useState(null),
    [error, fail] = useState(false),
    [session, run] = useState(daily ? "daily" : null);
  const [date, setDate] = useState(dayKey);
  useEffect(() => {
    const timer = setInterval(() => setDate(dayKey()), 30000);
    return () => clearInterval(timer);
  }, []);
  function save(next) {
    setBook(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      notify("Storage is full. This session won’t be saved.");
    }
  }
  function start(type, group = -1) {
    const slot = type === "daily" ? "daily" : "practice";
    if (type !== "daily" || book.daily?.date !== date)
      save(newRun(pool, book, type, group, date));
    run(slot);
    window.scrollTo(0, 0);
  }
  function fetchPool() {
    fail(false);
    loadPuzzles()
      .then(load)
      .catch(() => fail(true));
  }
  useEffect(fetchPool, []);
  useEffect(() => {
    if (pool && session === "daily" && book.daily?.date !== date)
      start("daily", todayTopic(date));
  }, [pool, session, date]);
  const back = () => {
    if (daily) hub();
    else run(null);
    window.scrollTo(0, 0);
  };
  const Room = home ? "section" : "main";
  if (!pool || (session === "daily" && book.daily?.date !== date))
    return (
      <Room className="lab">
        {error ? (
          <h1>Couldn’t load puzzles</h1>
        ) : (
          <div role="status" className="challenge motion-safe:animate-pulse">
            <div className="aspect-square rounded-lg bg-surface" />
            <div className="grid gap-4">
              <span>Preparing the board…</span>
              <div className="h-5 rounded bg-surface" />
              <div className="h-5 w-2/3 rounded bg-surface" />
            </div>
          </div>
        )}
        {error && <button onClick={fetchPool}>Retry</button>}
      </Room>
    );
  const r = book[session];
  if (r) {
    const current = pool.find((p) => p.id === r.ids[r.index]);
    const clean = r.results.filter(Boolean).length;
    const update = (patch) => save({ ...book, [session]: { ...r, ...patch } });
    const solved = r.results.length > r.index;
    const finish = (ok) => {
      const next = grade(book, current, ok);
      save({ ...next, [session]: { ...r, results: [...r.results, ok] } });
    };
    return (
      <Room className={home ? "lab sessionRoom" : "lab sessionRoom lessonRoom"}>
        <header>
          <div>
            {home ? (
              <time dateTime={date}>
                {new Date(date + "T12:00").toLocaleDateString("en", {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
              </time>
            ) : (
              <button className="quiet" onClick={back}>
                <ChevronLeft /> Puzzles
              </button>
            )}
            <h1>{r.type === "daily" ? "Daily lesson" : title(r)}</h1>
          </div>
          <div className="sessionCount">
            <b>
              {r.results.length} / {r.ids.length}
            </b>{" "}
            solved
            <span>
              {r.results.length
                ? Math.round((clean / r.results.length) * 100) + "% first try"
                : "First try · —"}
            </span>
          </div>
        </header>
        <div className="labProgress">
          {r.ids.map((id, i) => (
            <i
              key={id}
              className={
                i < r.results.length
                  ? r.results[i]
                    ? "clean"
                    : "miss"
                  : i === r.index
                    ? "active"
                    : ""
              }
            />
          ))}
        </div>
        {current ? (
          <Challenge
            key={current.id}
            ordinal={r.index + 1}
            {...{ Board, opt, current, finish, solved }}
            pinned={book.saved.includes(current.id)}
            pin={() =>
              save({
                ...book,
                saved: book.saved.includes(current.id)
                  ? book.saved.filter((id) => id !== current.id)
                  : [current.id, ...book.saved],
              })
            }
            helped={r.help}
            assist={() => update({ help: true })}
            label={
              r.type === "daily"
                ? title(r)
                : "Puzzle " + (r.index + 1) + " of " + r.ids.length
            }
            teach={r.group >= 0}
            next={() => update({ index: r.index + 1, help: false })}
            last={r.index === r.ids.length - 1}
          />
        ) : (
          <section className="labSummary">
            <small>{title(r)} · Complete</small>
            <h1>
              {clean} of {r.ids.length} <em>first try.</em>
            </h1>
            <p>
              {clean === r.ids.length
                ? "Every line solved without help."
                : r.ids.length -
                  clean +
                  " saved for practice. Solve them without hints to clear them."}
            </p>
            <button className="gold" onClick={() => start("mix")}>
              Five fresh puzzles <ArrowRight />
            </button>
            {book.missed.length > 0 && (
              <button onClick={() => start("retry")}>
                Review mistakes · {book.missed.length}
              </button>
            )}
          </section>
        )}
      </Room>
    );
  }
  const active =
    book.practice && book.practice.index < book.practice.ids.length;
  const dailyDone = book.daily?.date === date ? book.daily.results.length : 0;
  return (
    <main className="lab">
      <header>
        <div>
          <small>Training room</small>
          <h1>Puzzles</h1>
        </div>
        <div className="labNumbers">
          <span>
            <b>{book.total}</b>Solved
          </span>
          <span>
            <b>
              {book.total
                ? Math.round((100 * book.clean) / book.total) + "%"
                : "—"}
            </b>
            First try
          </span>
        </div>
      </header>
      <section className="puzzleFeature">
        <div>
          <small>
            <Shuffle /> {active ? "Continue training" : "Quick set"}
          </small>
          <h2>{active ? title(book.practice) : <>Five mixed puzzles</>}</h2>
          <p>
            {active
              ? book.practice.results.length +
                " of " +
                book.practice.ids.length +
                " solved. Pick up where you left off."
              : "Five positions from real games. Play the whole line against the strongest reply."}
          </p>
          <button
            className="gold"
            onClick={() => (active ? run("practice") : start("mix"))}
          >
            {active ? "Resume set" : "Start a set"} <ArrowRight />
          </button>
          {active && (
            <button className="quiet" onClick={() => start("mix")}>
              New mix
            </button>
          )}
        </div>
      </section>
      <div className="quickSets">
        <button onClick={() => start("daily", todayTopic(date))}>
          <Target />
          <span>
            <small>Daily lesson · {dailyDone}/5</small>
            {themes[todayTopic(date)][0]}
          </span>
          <ArrowUpRight />
        </button>
        <button disabled={!book.missed.length} onClick={() => start("retry")}>
          <Repeat2 />
          <span>
            <small>Mistake review</small>
            {book.missed.length
              ? book.missed.length + " to revisit"
              : "No mistakes saved"}
          </span>
          <ArrowUpRight />
        </button>
        <button disabled={!book.saved.length} onClick={() => start("saved")}>
          <Bookmark />
          <span>
            <small>Saved puzzles</small>
            {book.saved.length
              ? book.saved.length + " saved"
              : "Bookmark a position"}
          </span>
          <ArrowUpRight />
        </button>
      </div>
      <header>
        <h2>Choose a skill</h2>
        <select
          aria-label="Puzzle difficulty"
          value={book.level}
          onChange={(e) => save({ ...book, level: +e.target.value })}
        >
          {["Adaptive", "Easy", "Intermediate", "Advanced"].map((x, i) => (
            <option key={i} value={i}>
              {x}
            </option>
          ))}
        </select>
      </header>
      <div className="skillGrid">
        {themes.map(([name], i) => {
          const Icon = icons[i],
            score = book.stats[i];
          return (
            <button
              key={i}

              onClick={() => start("topic", i)}
            >
              <Icon />
              <ArrowUpRight />
              <b>{name}</b>
              <span>
                {score
                  ? score[0] + " / " + score[1] + " first try"
                  : "5 puzzles"}
              </span>
            </button>
          );
        })}
      </div>
      <footer>
        <button className="quiet" onClick={basics}>
          Mate basics <ArrowRight />
        </button>
        <span>
          {pool.length.toLocaleString()} positions ·{" "}
          <a
            href="https://database.lichess.org/#puzzles"
            target="_blank"
            rel="noreferrer"
          >
            Lichess CC0
          </a>
        </span>
      </footer>
    </main>
  );
}

function Challenge({
  Board,
  opt,
  current: p,
  ordinal,
  finish,
  solved,
  helped,
  pinned,
  pin,
  assist,
  label,
  teach,
  next,
  last,
}) {
  const moves = line(p.fen, p.moves);
  const [step, advance] = useState(0),
    [message, say] = useState(""),
    [busy, wait] = useState(false),
    [hint, reveal] = useState(false);
  const live = useRef(true),
    anchor = useRef(null);
  useEffect(
    () => () => {
      live.current = false;
    },
    [],
  );
  const target = moves[step];
  const [frame, seek] = useState(moves.length);
  const lastMove = moves[(solved ? frame : step) - 1];
  const comment =
    lastMove &&
    (describeLine(lastMove) ||
      explain(lastMove)?.replace("You capture", "This move captures") ||
      lastMove.san +
        " moves from " +
        lastMove.from +
        " to " +
        lastMove.to +
        ".");
  const tip = themes[p.group][1];
  const Piece = icons[p.group];
  async function play(u) {
    if (busy || solved) return;
    if (u !== target.lan) {
      wait(true);
      say("Checking your move…");
      const alt = await checkMove(new Chess(target.before).move(u));
      if (!live.current) return;
      wait(false);
      if (alt.ok === false) assist();
      say(
        alt.message +
          (alt.ok
            ? " Find the puzzle continuation to finish the line."
            : " Try again."),
      );
      return;
    }
    if (step === moves.length - 1) {
      finish(!helped);
      celebrate(anchor.current, opt);
      return;
    }
    wait(true);
    say(target.san + " is right.");
    advance(step + 1);
    setTimeout(() => {
      if (!live.current) return;
      advance(step + 2);
      wait(false);
      reveal(false);
      say("They played " + moves[step + 1].san + ". Find your next move.");
    }, 460);
  }
  return (
    <div className="challenge" ref={anchor}>
      <Board
        opt={opt}
        fen={lastMove?.after || p.fen}
        flip={moves[0].color === "b"}
        move={lastMove}
        play={busy || solved ? undefined : play}
        arrows={hint && !busy && !solved ? [[target.lan, "#e2ae49"]] : []}
      />
      <div className="puzzlePrompt">
        <small>
          <Piece className="themeGlyph" aria-hidden="true" /> {label}
          <button
            className="quiet pinPuzzle"
            aria-pressed={pinned}
            aria-label={pinned ? "Remove bookmark" : "Save puzzle"}
            onClick={pin}
          >
            <Bookmark fill={pinned ? "currentColor" : "none"} />
          </button>
        </small>
        <div className="positionMeta">
          Position {String(ordinal).padStart(2, "0")}　/　Rating{" "}
          <b>{p.rating}</b>
        </div>
        <h2>
          {solved
            ? helped
              ? "Line complete."
              : "Well played."
            : moves[0].color === "w"
              ? "White to move."
              : "Black to move."}
        </h2>
        <p>
          {solved
            ? comment || "Starting position. Select a move to review the line."
            : teach
              ? tip
              : "Find the best continuation. Play through your opponent’s replies."}
        </p>
        <div className="labMoves">
          {solved && (
            <button
              aria-label="Starting position"
              aria-pressed={frame === 0}
              onClick={() => seek(0)}
            >
              <ChevronLeft />
            </button>
          )}
          {moves.slice(0, solved ? moves.length : step).map((m, i) =>
            solved ? (
              <button
                key={i}
                aria-pressed={frame === i + 1}
                onClick={() => seek(i + 1)}
              >
                {m.san}
              </button>
            ) : (
              <b key={i}>{m.san}</b>
            ),
          )}
        </div>
        {solved ? (
          <>
            <p>
              <strong>{themes[p.group][0]}</strong> · {tip}
            </p>
            <button className="gold" onClick={next}>
              {last ? "See results" : "Next puzzle"} <ArrowRight />
            </button>
          </>
        ) : (
          <>
            <p role="status">{message}</p>
            <button
              disabled={busy}
              onClick={() => {
                assist();
                reveal(true);
                say("Play " + target.san + ". " + tip);
              }}
            >
              Show move
            </button>
            <button
              className="quiet"
              disabled={busy || hint}
              onClick={() => {
                assist();
                say(
                  "Look at " +
                    target.from +
                    ". " +
                    (teach
                      ? "Consider every legal move from that square."
                      : tip),
                );
              }}
            >
              <Lightbulb /> Hint
            </button>
          </>
        )}
        <a
          href={"https://lichess.org/training/" + p.id}
          target="_blank"
          rel="noreferrer"
        >
          Lichess · {p.id} <ArrowUpRight />
        </a>
      </div>
    </div>
  );
}
