import { Crystal, Sculpture } from "./Prism.jsx";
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
  startTest,
  readBook,
  themes,
  grade,
  reviews,
  newRun,
  dailyFocus,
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
  transfer,
  daily,
  home,
  markTrainingDay,
  basics,
  notify,
}) {
  const key = scoped("puzzleBook1");
  const [book, setBook] = useState(() => readBook(key)),
    [pool, load] = useState(null),
    [error, fail] = useState(false),
    [session, run] = useState(transfer ? "transfer" : daily ? "daily" : null);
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
      start("daily", dailyFocus(book, date).group);
  }, [pool, session, date]);
  const [empty, setEmpty] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!transfer || !pool || ready) return;
    const next = startTest(pool, book, transfer.profile, transfer.topics, date);
    if (!next) setEmpty(true);
    else save(next);
    setReady(true);
  }, [pool, ready]);
  if (transfer && (empty || error))
    return (
      <main className="lab">
        <h2>{error ? "Couldn’t load puzzles" : "No fresh set available"}</h2>
        <p>
          {error
            ? "Check your connection and try again."
            : "You’ve worked through the matching positions. Keep practicing from your own games."}
        </p>
        <button onClick={home}>Back to patterns</button>
      </main>
    );
  const back = () => {
    if (daily || transfer) home();
    else run(null);
    window.scrollTo(0, 0);
  };

  if (
    !pool ||
    (transfer && !ready) ||
    (session === "daily" && book.daily?.date !== date)
  )
    return (
      <main className="lab">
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
      </main>
    );
  const recall = reviews(book, date);
  const nextRecall =
    recall.next === 1
      ? "Next review tomorrow"
      : "Next review in " + recall.next + " days";
  const r = book[session];
  if (r) {
    const current = pool.find((p) => p.id === r.ids[r.index]);
    const clean = r.results.filter(Boolean).length;
    const update = (patch) => save({ ...book, [session]: { ...r, ...patch } });
    const solved = r.results.length > r.index;
    const finish = (ok) => {
      markTrainingDay();
      const next = grade(book, current, ok, dayKey());
      const results = [...r.results, ok];
      if (transfer && results.length === r.ids.length) {
        const missed = r.ids.flatMap((id, i) =>
          results[i] ? [] : [pool.find((p) => p.id === id).group],
        );
        next.testLog = [
          ...(book.testLog || []),
          {
            profile: r.profile,
            date: dayKey(),
            score: results.filter(Boolean).length,
            missed,
          },
        ].slice(-60);
      }
      save({ ...next, [session]: { ...r, results } });
    };
    return (
      <main className="lab sessionRoom lessonRoom">
        <header>
          <div>
            <button className="quiet" onClick={back}>
              <ChevronLeft />{" "}
              {transfer ? "Mistake patterns" : daily ? "Today" : "Puzzles"}
            </button>
            <h1>
              {transfer
                ? "Blind test"
                : r.type === "daily"
                  ? "Daily lesson"
                  : title(r)}
            </h1>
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
            focusReason={r.type === "daily" && r.index === 0 ? r.reason : null}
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
            <small>{transfer ? "Blind test" : title(r)} · Complete</small>
            <h1>
              {clean} of {r.ids.length} <em>first try.</em>
            </h1>
            <p>
              {clean === r.ids.length
                ? "Every line solved without help."
                : r.ids.length -
                  clean +
                  " saved for practice. Solve them without hints to schedule a follow-up."}
            </p>
            {r.type === "retry" && clean > 0 && (
              <p>
                {recall.next
                  ? nextRecall +
                    ". The gap grows each time you solve a scheduled review without help."
                  : "You finished the last scheduled review."}
              </p>
            )}
            {transfer ? (
              <>
                <div className="testLines">
                  {r.ids.map((id, i) => {
                    const p = pool.find((p) => p.id === id);
                    return (
                      <div key={id}>
                        <span>
                          {themes[p.group][0]}
                          <small>
                            {r.topics.includes(p.group)
                              ? "From your patterns"
                              : "Mixed challenge"}
                          </small>
                        </span>
                        <b>{r.results[i] ? "First try" : "Review"}</b>
                      </div>
                    );
                  })}
                </div>
                <button className="gold" onClick={home}>
                  Back to patterns <ArrowRight />
                </button>
              </>
            ) : (
              <>
                {" "}
                {daily && (
                  <button className="gold" onClick={home}>
                    Back to today <ArrowRight />
                  </button>
                )}
                <button
                  className={daily ? "quiet" : "gold"}
                  onClick={() => start("mix")}
                >
                  Five fresh puzzles <ArrowRight />
                </button>
                {recall.ids.length > 0 && (
                  <button onClick={() => start("retry")}>
                    Review mistakes · {recall.ids.length}
                  </button>
                )}
              </>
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
        <Crystal index={2} />
      </section>
      <div className="quickSets">
        <button onClick={() => start("daily", dailyFocus(book, date).group)}>
          <Target />
          <span>
            <small>Daily lesson · {dailyDone}/5</small>
            {themes[dailyFocus(book, date).group][0]}
          </span>
          <ArrowUpRight />
        </button>
        <button disabled={!recall.ids.length} onClick={() => start("retry")}>
          <Repeat2 />
          <span>
            <small>Mistake review</small>
            {recall.ids.length
              ? recall.ids.length + " to revisit"
              : recall.next
                ? nextRecall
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
  focusReason,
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
  const coaching = !solved && !busy && target ? cue(target) : "";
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
          {(teach || solved) && (
            <Piece className="themeGlyph" aria-hidden="true" />
          )}{" "}
          {label}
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
              ? step && coaching
                ? coaching
                : tip
              : "Find the best continuation. Play through your opponent’s replies."}
        </p>
        {focusReason && !solved && <p className="focusReason">{focusReason}</p>}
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
                    (step && teach
                      ? "Compare its legal destinations."
                      : coaching || tip),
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

// Only describe properties of a legal move in this exact position.
function cue(move) {
  const before = new Chess(move.before);
  if (before.inCheck())
    return "You’re in check. Compare king moves, captures and blocks before choosing.";
  if (move.promotion)
    return "Look at promotion squares. Which new piece keeps the initiative?";
  const after = new Chess(move.after);
  if (after.isCheckmate())
    return "Find a check that covers every escape. Can they take the checking piece or block the line?";
  if (after.inCheck()) {
    const count = after.moves().length;
    return count === 1
      ? "Find a check that leaves just one legal reply."
      : "Look for a check. Calculate all " +
          count +
          " replies to the strongest one.";
  }
  if (move.captured)
    return "Compare captures. Which exchanges leave you ahead after their best reply?";
  return "Look for a quiet move. Check what your piece will attack or defend from its new square.";
}

export function TrainingHome({ scoped, games, page, report, review }) {
  const [date, tick] = useState(dayKey);
  useEffect(() => {
    const t = setInterval(() => tick(dayKey()), 30000);
    return () => clearInterval(t);
  }, []);
  const book = readBook(scoped("puzzleBook1"));
  const recall = reviews(book, date);
  const { group, reason } = dailyFocus(book, date);
  const [topic, tip] = themes[group];
  const run = book.daily?.date === date ? book.daily : null;
  const count = run?.results.length || 0,
    total = run?.ids.length || 5;
  const complete = count === total;
  const practice = book.practice;
  const resume = practice && practice.index < practice.ids.length;
  const practiceText = resume
    ? title(practice) +
      " · " +
      practice.results.length +
      " of " +
      practice.ids.length +
      " solved"
    : recall.ids.length
      ? recall.ids.length + " to revisit in Mistake review"
      : recall.next
        ? "Mistake review · " +
          (recall.next === 1 ? "tomorrow" : "in " + recall.next + " days")
        : "Six skills, mixed sets and saved positions";
  const block = (heading, items) => (
    <section>
      <h2>{heading}</h2>
      {items.map(([name, detail, onClick]) => (
        <button key={name} onClick={onClick}>
          <Crystal
            index={
              {
                "Explore puzzles": 2,
                "Training studio": 1,
                "Review a game": 5,
                "Build my report": 4,
              }[name]
            }
          />
          <span>
            <strong>{name}</strong>
            <span>{detail}</span>
          </span>
          <ArrowUpRight aria-hidden="true" />
        </button>
      ))}
    </section>
  );
  return (
    <div className="todayDesk">
      <section className="todayLead">
        <div>
          <time dateTime={date}>
            {new Date(date + "T12:00").toLocaleDateString("en", {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </time>
          <h1>
            {complete ? (
              "Lesson complete"
            ) : (
              <>
                {
                  [
                    "Find the",
                    "Calculate",
                    "Spot the",
                    "Break the",
                    "Protect",
                    "Master the",
                  ][group]
                }
                <br />
                <em>
                  {
                    [
                      "checkmate.",
                      "the mate.",
                      "fork.",
                      "defense.",
                      "loose pieces.",
                      "endgame.",
                    ][group]
                  }
                </em>
              </>
            )}
          </h1>
          <div className="dailyTopic">
            <span>{topic}</span>
            <span className="lessonCount">
              {count} / {total}
            </span>
          </div>
          <p>
            {complete
              ? run.results.filter(Boolean).length +
                " of " +
                total +
                " solved on your first try. " +
                (recall.ids.length
                  ? "Revisit missed lines in Puzzles."
                  : "Try a mixed set to test a different skill.")
              : reason || tip}
          </p>
          <button className="gold" onClick={() => page("Lesson")}>
            {complete
              ? run.index === total
                ? "Review results"
                : "Finish lesson"
              : run
                ? "Continue lesson"
                : "Start daily lesson"}{" "}
            <ArrowRight />
          </button>
        </div>
        <Sculpture complete={complete} />
      </section>
      <div className="todayPaths">
        {block("Practice", [
          ["Explore puzzles", practiceText, () => page("Puzzles")],
          [
            "Training studio",
            "Super Coach, Woodpecker and sparring",
            () => page("Super Coach"),
          ],
        ])}
        {block("Your games", [
          [
            "Review a game",
            games.length
              ? games.length + " in your library"
              : "Import from Chess.com, Lichess or PGN",
            games.length ? () => page("Games") : review,
          ],
          [
            "Build my report",
            "Turn recent mistakes into a personal plan",
            report,
          ],
        ])}
      </div>
    </div>
  );
}
