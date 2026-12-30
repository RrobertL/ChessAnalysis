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
const accents = [
  "#80e1be",
  "#fbc976",
  "#bda8ff",
  "#8cc7fe",
  "#ffa18f",
  "#bddc78",
];
const title = (r) =>
  r.type === "saved"
    ? "Saved puzzles"
    : r.type === "retry"
      ? "Mistake review"
      : r.group < 0
        ? "Mixed practice"
        : themes[r.group][0];
export function PuzzleLab({ Board, opt, scoped, daily, hub, basics, notify }) {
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
  if (!pool || (daily && !book.daily))
    return (
      <main className="lab">
        <h1>{error ? "Couldn’t load puzzles" : "Preparing the board…"}</h1>
        {error && <button onClick={fetchPool}>Retry</button>}
      </main>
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
      <main className="lab sessionRoom lessonRoom">
        <header>
          <button className="quiet" onClick={back}>
            <ChevronLeft /> Puzzles
          </button>
          <strong>{r.type === "daily" ? "Daily lesson" : title(r)}</strong>
          <span>{clean} clean</span>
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
      </main>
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
          <h1>
            Puzzles<em>.</em>
          </h1>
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
            <Shuffle /> {active ? "Continue training" : "Mixed practice"}
          </small>
          <h2>
            {active ? (
              title(book.practice)
            ) : (
              <>
                Read the <em>position.</em>
              </>
            )}
          </h2>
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
        <svg viewBox="0 0 420 260" className="labOrbit" aria-hidden="true">
          {[75, 104, 137, 171].map((x) => (
            <circle
              key={x}
              cx="206"
              cy="137"
              r={x}
              fill="none"
              stroke="#fce4ad"
              opacity=".26"
            />
          ))}
          <g transform="translate(206 136) rotate(-18) scale(1 .68) rotate(45)">
            {Array.from({ length: 36 }, (_, i) => (
              <rect
                key={i}
                x={(i % 6) * 39 - 117}
                y={Math.floor(i / 6) * 39 - 117}
                width="38"
                height="38"
                fill={(i + Math.floor(i / 6)) % 2 ? "#22554b" : "#aad5b8"}
              />
            ))}
            <path
              d="M-58 58V-20H-19"
              stroke="#ffcc71"
              strokeWidth="6"
              fill="none"
            />
            <circle cx="-19" cy="-20" r="11" fill="#ffcc71" />
          </g>
          <defs>
            <linearGradient id="goldPiece">
              <stop stopColor="#997044" />
              <stop offset=".28" stopColor="#fff3c1" />
              <stop offset=".56" stopColor="#e7b367" />
              <stop offset="1" stopColor="#765032" />
            </linearGradient>
          </defs>
          <g transform="translate(274 150)">
            <ellipse rx="61" ry="14" fill="#0f2927" opacity=".56" />
            <path
              fill="url(#goldPiece)"
              stroke="#ffe1a5"
              d="M-42-6C-38-43-12-42-10-74Q-34-53-48-61L-56-73-21-111-23-129-4-118 11-134 12-114Q58-93 38-6Z"
            />
            <path
              fill="#654632"
              d="M10-110Q50-84 25-14H38Q57-82 10-110M-34-87L-19-94-25-86Z"
            />
            <path fill="#fff1c3" d="M-26-18Q6-59-4-75L-7-57Z" />
            <path
              stroke="#ad7737"
              strokeWidth="4"
              d="M22-98l18 12M27-84l17 11M29-69l16 9M30-54l15 7"
            />
            <rect
              x="-50"
              y="-14"
              width="100"
              height="14"
              rx="6"
              fill="url(#goldPiece)"
              stroke="#ffd89b"
            />
            <path d="M-46 0h92l11 11H-57Z" fill="url(#goldPiece)" />
          </g>
        </svg>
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
              style={{ "--tone": accents[i] }}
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
          {label} · {p.rating} puzzle rating
          <button
            className="quiet pinPuzzle"
            aria-pressed={pinned}
            aria-label={pinned ? "Remove bookmark" : "Save puzzle"}
            onClick={pin}
          >
            <Bookmark fill={pinned ? "currentColor" : "none"} />
          </button>
        </small>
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
