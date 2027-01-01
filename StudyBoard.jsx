import React, { useState, useEffect, useRef } from "react";
import { Chess } from "chess.js";
import {
  ChevronLeft,
  ChevronRight,
  ArrowDownUp,
  RotateCcw,
  BookOpen,
} from "lucide-react";
import { worker, ranked, grades, standing, win, line } from "./engine.js";
import { Badge, badgeNames } from "./art.jsx";
import { openingName } from "./libraryLines.js";
import { notation, purpose } from "./openings.js";
import { coachingPoint } from "./tactics.js";
const initial = new Chess().fen();
export default function StudyBoard({
  Board,
  opt,
  book,
  seed,
  back,
  blocked,
  fromReview,
  trainer,
}) {
  const [moves, set] = useState(seed),
    [at, jump] = useState(seed.length),
    [flip, turn] = useState(false);
  const [result, show] = useState(null),
    [attempt, retry] = useState(0);
  const cache = useRef(new Map());
  const path = moves.slice(0, at),
    move = path.at(-1),
    fen = move?.after || initial;
  const name = openingName(path, book);
  const c = new Chess(fen);
  const end = c.isCheckmate() ? "Checkmate" : c.isDraw() ? "Draw" : null;
  const key = (move?.before || "") + fen;
  const info = result?.key === key ? result : null;
  useEffect(() => {
    let dead = false,
      fish;
    async function evaluate(f) {
      if (!cache.current.has(f)) {
        fish ??= worker();
        const row = ranked(await fish.run(f, 3, "depth 14 movetime 950"));
        if (!row || dead) throw Error();
        cache.current.set(f, row);
      }
      return cache.current.get(f);
    }
    (async () => {
      try {
        const b = await evaluate(fen);
        if (dead) return;
        const a = move ? await evaluate(move.before) : null;
        if (dead) return;
        let n, text;
        if (move) {
          const grade = grades({ moves: [move] }, [a, b], new Map()).result[0];
          n = grade.forced ? 10 : grade.grade;
          if (
            [2, 3, 4].includes(n) &&
            book.has(path.map((m) => m.san).join(" "))
          )
            n = 5;
          const best = line(move.before, a.pv.slice(0, 1))[0],
            reply = line(fen, b.pv.slice(0, 1))[0];
          text =
            n >= 6 && n <= 9 && best
              ? coachingPoint(move, best, reply) ||
                "Consider " + best.san + " instead."
              : purpose(move);
        }
        show({ key, b, n, text });
      } catch {
        if (!dead) show({ key, error: true });
      } finally {
        fish?.stop();
      }
    })();
    return () => {
      dead = true;
      fish?.stop();
    };
  }, [key, attempt]);
  useEffect(() => {
    function onKey(e) {
      if (
        blocked ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)
      )
        return;
      if (e.key === "ArrowLeft") jump(Math.max(0, at - 1));
      if (e.key === "ArrowRight") jump(Math.min(moves.length, at + 1));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [at, moves, blocked]);
  function play(lan) {
    const m = new Chess(fen).move(lan);
    if (moves[at]?.lan !== lan) set([...path, m]);
    jump(at + 1);
  }
  const label = end || standing(info?.b);
  return (
    <main className="openingRoom freeAnalysisLab">
      <header>
        <button className="plain" onClick={back}>
          <ChevronLeft /> {fromReview ? "Game review" : "Today"}
        </button>
        <span>Stockfish 19 · Local analysis</span>
      </header>
      <div className="opSplit">
        <div>
          <div className="opArena">
            <div className="opEval" role="img" aria-label={label}>
              <span
                style={{
                  height: (info?.b ? win(info.b.score) : 50) + "%",
                  [flip ? "top" : "bottom"]: 0,
                }}
              />
            </div>
            <Board
              {...{ fen, opt, flip, move }}
              n={info?.n}
              play={end ? undefined : play}
            />
          </div>
          <div className="labControls">
            <button title="Flip board" onClick={() => turn(!flip)}>
              <ArrowDownUp />
            </button>
            <button
              title="Previous move"
              disabled={!at}
              onClick={() => jump(at - 1)}
            >
              <ChevronLeft />
            </button>
            <button
              title="Next move"
              disabled={at === moves.length}
              onClick={() => jump(at + 1)}
            >
              <ChevronRight />
            </button>
            <button
              title="Reset board"
              onClick={() => {
                set([]);
                jump(0);
              }}
            >
              <RotateCcw />
            </button>
          </div>
        </div>
        <section className="opGuide">
          <small>Analysis board</small>
          <h2>{name || (!at ? "Starting position" : "Open play")}</h2>
          <p>
            {end || (at % 2 ? "Black" : "White") + " to move"}{" "}
            {!end && " · " + label}
          </p>
          <div className="opPlan" role="status">
            {info?.error ? (
              <button onClick={() => retry(attempt + 1)}>Retry analysis</button>
            ) : move ? (
              <>
                <b>
                  {info && <Badge n={info.n} />}
                  {notation(move)} · {info ? badgeNames[info.n] : "Analyzing…"}
                </b>
                <p>{info?.text}</p>
              </>
            ) : (
              <>
                <b>
                  <BookOpen />
                  Explore a line
                </b>
                <p>
                  Play either side. Step back and make a different move to try
                  another continuation.
                </p>
              </>
            )}
          </div>
          {info?.b?.pv.length > 0 && (
            <details>
              <summary>Suggested continuation</summary>
              <p>
                {line(fen, info.b.pv.slice(0, 6))
                  .map((m) => m.san)
                  .join("  ")}
              </p>
            </details>
          )}
          {name && trainer && (
            <button className="plain" onClick={() => trainer(name)}>
              <BookOpen /> Find in opening trainer
            </button>
          )}
          <div className="labHistory">
            {moves.map((m, i) => (
              <button
                key={i}
                aria-pressed={at === i + 1}
                onClick={() => jump(i + 1)}
              >
                {i % 2 ? m.san : notation(m)}
              </button>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
