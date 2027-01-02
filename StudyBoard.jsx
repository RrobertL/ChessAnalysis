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
function checked(fen) {
  const c = new Chess(fen);
  for (const side of ["w", "b"]) {
    const king = c.findPiece({ type: "k", color: side })[0];
    if (side !== c.turn() && c.isAttacked(king, c.turn())) throw Error();
    const rights = c.getCastlingRights(side),
      rank = side === "w" ? 1 : 8;
    for (const [castle, file] of [
      ["k", "h"],
      ["q", "a"],
    ]) {
      const rook = c.get(file + rank);
      if (
        rights[castle] &&
        (king !== "e" + rank || rook?.type !== "r" || rook.color !== side)
      )
        throw Error();
    }
    const pieces = c
      .board()
      .flat()
      .filter((p) => p?.color === side);
    if (pieces.length > 16 || pieces.filter((p) => p.type === "p").length > 8)
      throw Error();
  }
  return c;
}
function encode({ base, moves, at }) {
  return { base, at, lan: moves.map((m) => m.lan) };
}
function decode({ base, at, lan }) {
  const c = checked(base);
  if (!Number.isInteger(at) || at < 0 || at > lan.length) throw Error();
  return { base, at, moves: lan.map((l) => c.move(l)) };
}
export default function StudyBoard({
  Board,
  opt,
  book,
  seed,
  storageKey,
  back,
  blocked,
  fromReview,
  trainer,
}) {
  const [snapshot] = useState(() => {
    if (!fromReview)
      try {
        const data = JSON.parse(sessionStorage[storageKey]);
        if (data) return { ...decode(data), stack: data.stack.map(decode) };
      } catch {}
    return {
      moves: seed,
      at: seed.length,
      base: seed[0]?.before || initial,
      stack: [],
    };
  });
  const [base, setBase] = useState(snapshot.base),
    [moves, set] = useState(snapshot.moves),
    [at, jump] = useState(snapshot.at),
    [stack, remember] = useState(snapshot.stack),
    [depth, changeDepth] = useState(14),
    [draft, edit] = useState(""),
    [error, warn] = useState(""),
    [flip, turn] = useState(false);
  const [result, show] = useState(null),
    [attempt, retry] = useState(0);
  const cache = useRef(new Map());
  const path = moves.slice(0, at),
    move = path.at(-1),
    fen = move?.after || base;
  const name = base === initial ? openingName(path, book) : "Custom position";
  useEffect(() => {
    if (!fromReview)
      try {
        sessionStorage[storageKey] = JSON.stringify({
          ...encode({ base, moves, at }),
          stack: stack.map(encode),
        });
      } catch {}
  }, [base, moves, at, stack, storageKey, fromReview]);
  function branch() {
    remember((prev) => [...prev.slice(-11), { base, moves, at }]);
  }
  function restore() {
    const prev = stack.at(-1);
    setBase(prev.base);
    set(prev.moves);
    jump(prev.at);
    remember(stack.slice(0, -1));
    warn("");
  }
  function load() {
    try {
      const text = draft.trim();
      if (!text || text.length > 50000) throw Error();
      const single = /^[1-8KQRBNPkqrbnp]+\//.test(text);
      const game = single ? checked(text) : new Chess();
      if (!single) game.loadPgn(text);
      const list = game.history({ verbose: true });
      if (!single && !list.length) throw Error();
      const root = list[0]?.before || game.fen();
      checked(root);
      checked(game.fen());
      branch();
      setBase(root);
      set(list);
      jump(list.length);
      edit("");
      warn("");
    } catch {
      warn(
        "Enter a legal FEN with both kings or paste a single PGN game with moves.",
      );
    }
  }
  function download() {
    const game = new Chess(base);
    path.forEach((m) => game.move(m.lan));
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([game.pgn()], { type: "application/x-chess-pgn" }),
    );
    link.download = "chesslab-line.pgn";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  const c = new Chess(fen);
  const end = c.isCheckmate() ? "Checkmate" : c.isDraw() ? "Draw" : null;
  const key = depth + base + (move?.before || "") + fen;
  const info = result?.key === key ? result : null;
  useEffect(() => {
    let dead = false,
      fish;
    async function evaluate(f) {
      if (!cache.current.has(depth + f)) {
        fish ??= worker();
        const rows = await fish.run(
          f,
          3,
          "depth " + depth + " movetime " + (depth === 18 ? 2800 : 950),
        );
        const row = ranked(rows);
        if (!row || dead) throw Error();
        cache.current.set(depth + f, {
          ...row,
          choices: rows.filter((r) => r?.pv?.length && r.d === row.d),
        });
      }
      return cache.current.get(depth + f);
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
            base === initial &&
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
    if (moves[at]?.lan !== m.lan) {
      if (at < moves.length) branch();
      set([...path, m]);
    }
    jump(at + 1);
  }
  const label = end || standing(info?.b);
  return (
    <main className="openingRoom freeAnalysisLab">
      <header>
        <button className="plain" onClick={back}>
          <ChevronLeft /> {fromReview ? "Game review" : "Home"}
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
                branch();
                setBase(initial);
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
            {end || (c.turn() === "b" ? "Black" : "White") + " to move"}{" "}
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
          {stack.length > 0 && (
            <button className="returnLine" onClick={restore}>
              <RotateCcw /> Return to previous line
            </button>
          )}
          <details className="studyTools">
            <summary>Candidate moves</summary>
            {end ||
              (!info
                ? "Analyzing…"
                : info.error
                  ? "Analysis unavailable"
                  : info.b.choices.map((r, i) => {
                      const variation = line(fen, r.pv.slice(0, 6));
                      return (
                        <button
                          key={i}
                          disabled={!variation.length}
                          onClick={() => {
                            branch();
                            set([...path, ...variation]);
                            jump(at + 1);
                          }}
                        >
                          <b>{i + 1}</b> {variation.map((m) => m.san).join(" ")}{" "}
                          <ChevronRight />
                        </button>
                      );
                    }))}
          </details>
          <details className="studyTools">
            <summary>Position &amp; engine</summary>
            <label>
              Search depth
              <select
                value={depth}
                onChange={(e) => changeDepth(+e.target.value)}
              >
                {[10, 14, 18].map((d) => (
                  <option key={d} value={d}>
                    Up to {d}
                  </option>
                ))}
              </select>
            </label>
            <label>
              FEN or PGN
              <textarea
                value={draft}
                onChange={(e) => edit(e.target.value)}
                placeholder="Paste a position or game"
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button
              onClick={() => {
                edit(fen);
                warn("");
              }}
            >
              Edit current FEN
            </button>
            <button disabled={!draft.trim()} onClick={load}>
              Load position
            </button>
            <button disabled={!at} onClick={download}>
              Export line as PGN
            </button>
          </details>
          {base === initial && name && trainer && (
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
                {m.color === "b" && i ? m.san : notation(m)}
              </button>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
