import React, { useEffect, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import {
  ArrowRight,
  Search,
  X,
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  BookOpen,
  RotateCcw,
  Target,
  Swords,
} from "lucide-react";
import { worker, ranked, line, grades, standing, win } from "./engine.js";
import { Badge, badgeNames } from "./art.jsx";
import { dayKey, sideOf } from "./report.js";
import { dayNumber } from "./coaching.js";
import { coachingPoint } from "./tactics.js";
import {
  repertoire,
  studyLine,
  notation,
  strategy,
  purpose,
  familiar,
  strength,
  openingOver,
  scheduleLine,
} from "./openings.js";
import "./openings.css";
import { bookLine, catalog, searchLines, followUp } from "./libraryLines.js";

function load(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || {};
  } catch {
    return {};
  }
}
const colorName = (c) => (c === "w" ? "White" : "Black");
const isDue = (record) => record && record.due <= dayNumber(dayKey());
const when = (record) =>
  !record
    ? "New"
    : isDue(record)
      ? "Review due"
      : record.due - dayNumber(dayKey()) === 1
        ? "Tomorrow"
        : "In " + (record.due - dayNumber(dayKey())) + " days";
const entry = (item) => item.row.g.fen[item.i];
export default function OpeningTrainer({
  games,
  target,
  initialQuery = "",
  book,
  scoped,
  Board,
  opt,
  markTrainingDay,
  notify,
  back,
}) {
  const pool = useMemo(() => repertoire(games, book), [games, book]);
  const profile = games[0];
  const key = scoped(
    "openingStudy1:" + profile?.source + ":" + profile?.user?.toLowerCase(),
  );
  const [memory, update] = useState(() => load(key));
  const [selected, select] = useState(() =>
    target ? repertoire([target], book)[0]?.lines[0] : null,
  );
  const [side, filter] = useState("Both");
  const [round, reset] = useState(0);
  const [query, search] = useState(initialQuery);
  const [limit, more] = useState(8);
  const [map, showMap] = useState(false);
  const [editing, edit] = useState(false);
  const index = useMemo(() => catalog(book), [book]);
  const matches = useMemo(
    () =>
      searchLines(index, query).filter(
        (e) => side !== "Black" || e.seq.includes(" "),
      ),
    [index, query, side],
  );
  const saved = memory.saved || [];
  const hidden = memory.hidden || [];
  const custom = useMemo(
    () =>
      saved.map(({ seq, side }) => bookLine(book, seq, side)).filter(Boolean),
    [memory, book],
  );
  const visible = custom.filter((x) => side === "Both" || side === x.row.side);
  const all = pool.filter((g) => side === "Both" || side === g.side);
  const groups = all.filter((g) => !hidden.includes(g.key));
  const list = [
    ...new Map(
      [...visible, ...groups.flatMap((g) => g.lines)].map((x) => [x.id, x]),
    ).values(),
  ];
  function toggle(seq, color) {
    const exists = saved.some((x) => x.seq === seq && x.side === color);
    save(
      { id: "saved" },
      exists
        ? saved.filter((x) => x.seq !== seq || x.side !== color)
        : [{ seq, side: color }, ...saved],
    );
  }
  function outcome(item) {
    const stat = followUp(item, memory[item.id], games, book);
    if (!stat) return null;
    return (
      <small className="opOutcome">
        {stat.seen
          ? "Since training · " +
            (stat.seen - stat.errors) +
            " of " +
            stat.seen +
            " games without an error here"
          : "Tracking this position in future games"}
      </small>
    );
  }
  const due = list.filter((item) => isDue(memory[item.id]));
  const fresh = list.find((item) => !memory[item.id]);
  const pick =
    due[0] ||
    fresh ||
    [...list].sort((a, b) => memory[a.id].due - memory[b.id].due)[0];
  function save(item, data) {
    const next = {
      ...memory,
      [item.id]: Array.isArray(data) ? data : { ...memory[item.id], ...data },
    };
    if (
      item.seq &&
      !saved.some((x) => x.side === item.row.side && x.seq === item.seq)
    )
      next.saved = [{ seq: item.seq, side: item.row.side }, ...saved];
    update(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      notify("This drill will only be saved for this session.");
    }
  }
  function choose(item) {
    select(item);
    reset((v) => v + 1);
    window.scrollTo(0, 0);
  }
  const record = selected && memory[selected.id];
  return (
    <main className="openingRoom">
      <header>
        <button
          className="plain"
          onClick={() => (selected ? choose(null) : back())}
        >
          <ChevronLeft />
          {selected ? "All openings" : target ? "Game review" : "Today"}
        </button>
        <span>
          {profile?.user} · {games.length}{" "}
          {games.length === 1 ? "game" : "games"}
        </span>
      </header>
      {selected ? (
        <Session
          key={round}
          {...{ games, book, Board, opt, record, markTrainingDay, notify }}
          item={selected}
          save={(data) => save(selected, data)}
          exit={() => choose(null)}
        />
      ) : (
        <>
          <div className="opHeading">
            <h1>Opening trainer</h1>
            <div className="trendPicker">
              {["Both", "White", "Black"].map((c) => (
                <button
                  key={c}
                  aria-pressed={side === c}
                  onClick={() => filter(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <label className="lineSearch">
            <Search />
            <input
              type="search"
              aria-label="Search openings"
              placeholder="Search openings or moves…"
              value={query}
              onChange={(e) => {
                search(e.target.value);
                more(8);
              }}
            />
            {query && (
              <button
                className="plain"
                aria-label="Clear search"
                onClick={() => search("")}
              >
                <X />
              </button>
            )}
          </label>
          {!query.trim() && (
            <div className="mapBar">
              <div className="trendPicker">
                {["Repertoire", "Mastery map"].map((text, i) => (
                  <button
                    key={text}
                    aria-pressed={map === Boolean(i)}
                    onClick={() => showMap(Boolean(i))}
                  >
                    {text}
                  </button>
                ))}
              </div>
              <small>
                {list.filter((x) => memory[x.id]?.clean).length} / {list.length}{" "}
                lines recalled · {due.length} due
              </small>
            </div>
          )}
          {query.trim() ? (
            <section className="lineResults">
              <small role="status">
                {matches.length} matching lines · Choose your side to start
              </small>
              {matches.slice(0, limit).map(({ seq, name }) => (
                <div className="lineRow" key={seq}>
                  <div>
                    <b>{name}</b>
                    <small>{seq}</small>
                  </div>
                  <div className="lineActions">
                    {["White", "Black"]
                      .filter(
                        (c) =>
                          (side === "Both" || c === side) &&
                          (c === "White" || seq.includes(" ")),
                      )
                      .map((c) => {
                        const pinned = saved.some(
                          (x) => x.seq === seq && x.side === c,
                        );
                        const label =
                          (pinned ? "Remove " : "Save ") + name + " as " + c;
                        return (
                          <div key={c}>
                            <button
                              onClick={() => choose(bookLine(book, seq, c))}
                            >
                              {c}
                            </button>
                            <button
                              title={label}
                              aria-label={label}
                              aria-pressed={pinned}
                              onClick={() => toggle(seq, c)}
                            >
                              {pinned ? <BookmarkCheck /> : <Bookmark />}
                            </button>
                          </div>
                        );
                      })}
                  </div>
                </div>
              ))}
              {limit < matches.length && (
                <button onClick={() => more(limit + 12)}>
                  Show more lines
                </button>
              )}
              {!matches.length && (
                <p>Try a family name like French, or the first few moves.</p>
              )}
            </section>
          ) : map ? (
            <Mastery {...{ list, memory, choose }} />
          ) : (
            <>
              <div className="opHeading">
                <h2>My lines</h2>
                <button className="plain" onClick={() => edit(!editing)}>
                  {editing ? "Done" : "Edit repertoire"}
                </button>
              </div>
              {editing && (
                <div className="opPlan">
                  <p>
                    Hide openings from practice or bring them back. Your games
                    and progress stay saved.
                  </p>
                  {all.map((g) => (
                    <label className="lineCheck" key={g.key}>
                      <input
                        type="checkbox"
                        checked={!hidden.includes(g.key)}
                        onChange={() =>
                          save(
                            { id: "hidden" },
                            hidden.includes(g.key)
                              ? hidden.filter((k) => k !== g.key)
                              : [...hidden, g.key],
                          )
                        }
                      />
                      {g.name} · {g.side}
                    </label>
                  ))}
                </div>
              )}
              {visible.map((item) => (
                <div className="lineRow" key={item.id}>
                  <div>
                    <b>{item.row.name}</b>
                    <small>
                      {item.row.side} · {when(memory[item.id])} · {item.seq}
                    </small>
                  </div>
                  <div className="lineActions">
                    <button onClick={() => choose(item)}>
                      Study line <ArrowRight />
                    </button>
                    <button
                      title="Remove saved line"
                      onClick={() => toggle(item.seq, item.row.side)}
                    >
                      <X />
                    </button>
                  </div>
                </div>
              ))}
              {pick && !editing ? (
                <>
                  <section className="opFeature">
                    <div>
                      <small>
                        {due.length
                          ? due.length + " due for review"
                          : fresh
                            ? "Recommended"
                            : "Next review · " + when(memory[pick.id])}
                        　 /　 {pick.row.side}
                      </small>
                      <h2>{pick.row.family}</h2>
                      <p>
                        {pick.errors
                          ? "Revisit " +
                            notation(pick.row.moves[pick.i]) +
                            ". " +
                            (pick.errors > 1
                              ? "This position gave you trouble in " +
                                pick.errors +
                                " games."
                              : "Find a stronger continuation.")
                          : pick.seq
                            ? pick.row.name
                            : "Learn the plan behind a line you’ve played."}
                      </p>
                      <button className="gold" onClick={() => choose(pick)}>
                        {due.length || !fresh ? "Review line" : "Learn line"}{" "}
                        <ArrowRight />
                      </button>
                    </div>
                    <Board
                      small
                      opt={opt}
                      flip={pick.row.color === "b"}
                      fen={pick.seq ? pick.row.moves.at(-1).after : entry(pick)}
                    />
                  </section>
                  {!!groups.length && <h2>From your games</h2>}
                  <div className="opList">
                    {groups.map((group) => (
                      <details
                        key={group.key}
                        open={group.lines.includes(pick)}
                      >
                        <summary>
                          <span>
                            <b>{group.name}</b>
                            <small>
                              {group.side} · {group.games}{" "}
                              {group.games === 1 ? "game" : "games"} ·{" "}
                              {group.errors} with errors
                            </small>
                          </span>
                          <span>
                            {group.lines.length}{" "}
                            {group.lines.length === 1 ? "line" : "lines"}
                          </span>
                        </summary>
                        {group.lines.map((item) => (
                          <button key={item.id} onClick={() => choose(item)}>
                            <span>
                              {item.errors ? "Repair " : "Study "}
                              {notation(item.row.moves[item.i])}
                              <small>
                                {item.row.name} · {item.count}× seen
                              </small>
                              {outcome(item)}
                            </span>
                            <span>
                              {when(memory[item.id])} <ArrowRight />
                            </span>
                          </button>
                        ))}
                      </details>
                    ))}
                  </div>
                </>
              ) : (
                !editing && (
                  <p>
                    Search for a line to save or use Edit repertoire to restore
                    an opening.
                  </p>
                )
              )}
            </>
          )}
        </>
      )}
    </main>
  );
}

function Mastery({ list, memory, choose }) {
  const [priority, filter] = useState(false);
  const status = (item) => {
    const r = memory[item.id];
    return !r
      ? "New"
      : !r.clean
        ? "Retry"
        : isDue(r)
          ? "Review due"
          : r.level >= 3
            ? "Mastered"
            : "Learning";
  };
  const roots = new Map();
  for (const item of list) {
    const { row, i } = item;
    if (priority && !["Retry", "Review due"].includes(status(item))) continue;
    const name = row.family + " · " + row.side;
    if (!roots.has(name)) roots.set(name, { lines: [], children: new Map() });
    let node = roots.get(name);
    node.lines.push(item);
    const moves = item.seq
      ? row.moves
      : studyLine(item, memory[item.id]?.alternative || row.g.data[i].pv).moves;
    const sequence = moves.map((m) => m.san);
    for (const san of sequence) {
      if (!node.children.has(san))
        node.children.set(san, { children: new Map(), items: [] });
      node = node.children.get(san);
    }
    node.items.push(item);
  }
  function branches(node) {
    return (
      <ul>
        {[...node.children].map(([san, start]) => {
          let branch = start,
            parts = [san];
          while (!branch.items.length && branch.children.size === 1) {
            const [next, child] = [...branch.children][0];
            parts.push(next);
            branch = child;
          }
          return (
            <li key={san}>
              <div>
                <code>{parts.join("  ")}</code>
                {branch.items.map((item) => (
                  <button
                    key={item.id}
                    data-stage={status(item)}
                    onClick={() => choose(item)}
                  >
                    <span>
                      {status(item)} · {item.seq ? "Book" : "Game"}
                    </span>
                    <ArrowRight />
                  </button>
                ))}
              </div>
              {branch.children.size > 0 && branches(branch)}
            </li>
          );
        })}
      </ul>
    );
  }
  return (
    <section className="masterTree">
      <div className="opHeading">
        <h2>Opening branches</h2>
        <button aria-pressed={priority} onClick={() => filter(!priority)}>
          {priority ? "Show all" : "Due & missed"}
        </button>
      </div>
      <p>
        Each branch shows the moves to learn. Recall a line without help on
        three scheduled tests to master it.
      </p>
      {!roots.size && (
        <p>
          {priority
            ? "No overdue lines or misses."
            : "Save a line from search to see its branches here."}
        </p>
      )}
      {[...roots].map(([name, root], i) => {
        const mastered = root.lines.filter(
          (x) => status(x) === "Mastered",
        ).length;
        return (
          <details key={name} open={priority || i === 0}>
            <summary>
              {name}
              <small>
                {mastered} / {root.lines.length} mastered
              </small>
              <progress
                aria-label={name + " mastery"}
                max={root.lines.length}
                value={mastered}
              />
            </summary>
            {branches(root)}
          </details>
        );
      })}
    </section>
  );
}
function Session({
  item,
  record,
  save,
  Board,
  opt,
  games,
  book,
  exit,
  markTrainingDay,
}) {
  const { row, i } = item;
  const [alternative, setAlt] = useState(null);
  const [verifying, verify] = useState(!!record?.alternative);
  const [useAlt, prefer] = useState(false);
  const [stage, setStage] = useState("Learn");
  const [sparKey, restart] = useState(0);
  const main = item.seq ? null : row.g.data[i].pv;
  const study = useMemo(
    () =>
      item.seq
        ? {
            moves: row.moves,
            first: i,
            key: item.id,
          }
        : studyLine(item, useAlt ? alternative.pv : main),
    [item, useAlt, alternative],
  );
  const { moves, first } = study;
  const [at, step] = useState(first);
  const [feedback, tell] = useState("");
  const [assisted, hint] = useState(false);
  const [missed, miss] = useState(false);
  const [waiting, wait] = useState(false);
  const complete = at >= moves.length;
  const test = stage === "Test";
  const live = stage === "Play";
  const target = moves[at];
  const color = row.color;
  const anchor = entry(item);
  const plan = strategy(row.name, color, anchor);
  const [rating, level] = useState(
    Math.min(
      2400,
      Math.max(
        400,
        row.rating ||
          games.map((g) => Number(g.h[sideOf(g) + "Elo"])).find(Boolean) ||
          1200,
      ),
    ),
  );
  useEffect(() => {
    if (item.seq || games.length < 2) {
      verify(false);
      return;
    }
    let engine,
      dead = false;
    async function find() {
      try {
        engine = worker();
        const rows = await engine.run(anchor, 5, "depth 13 movetime 1200");
        if (!dead && rows[0]?.pv[0] === main[0]) {
          const candidate = familiar(item, games, book, rows);
          setAlt(candidate);
          if (candidate && record?.alternative?.[0] === candidate.pv[0])
            prefer(true);
        }
      } catch {
      } finally {
        if (!dead) verify(false);
        engine?.stop();
      }
    }
    find();
    return () => {
      dead = true;
      engine?.stop();
    };
  }, [item]);
  function begin(mode) {
    step(first);
    tell("");
    hint(false);
    miss(false);
    wait(false);
    setStage(mode);
    restart((v) => v + 1);
  }
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(
      () => {
        const next = Math.min(at + 1, moves.length);
        step(next);
        wait(false);
        tell("");
        hint(false);
        if (next === moves.length) {
          markTrainingDay();
          if (test) {
            const progress = scheduleLine(
              record?.key === study.key ? record : null,
              !missed,
            );
            save({
              ...progress,
              learnedOn:
                record?.learnedOn ||
                (!missed ? new Date().toISOString().slice(0, 10) : null),
              key: study.key,
              alternative: useAlt ? alternative.pv : null,
            });
          }
        }
      },
      opt.animate ? 470 : 220,
    );
    return () => clearTimeout(timer);
  }, [waiting, at]);
  function needsRetry() {
    if (test && !missed)
      save({
        ...scheduleLine(record, false),
        key: study.key,
        alternative: useAlt ? alternative.pv : null,
      });
    miss(true);
  }
  function play(uci) {
    if (uci !== target.lan) {
      needsRetry();
      const tried = line(target.before, [uci])[0];
      tell(
        (tried?.san || "That move") +
          " isn’t the move in this line. Try again.",
      );
      return;
    }
    tell(target.san + " · " + purpose(target));
    step(at + 1);
    wait(true);
  }
  // A correct move is shown briefly, then the opponent replies automatically.
  const last = moves[at - 1];
  const ended = complete && !waiting;
  const show = !test || assisted;
  const previous = at > 0 ? last : null;
  const fen = previous?.after || row.g.fen[0];
  const explanation = row.errors.includes(i)
    ? coachingPoint(
        row.moves[i],
        moves[i],
        line(row.moves[i].after, row.g.data[i + 1]?.pv.slice(0, 1))[0],
      )
    : "";
  if (verifying) return <p role="status">Checking your saved line…</p>;
  return (
    <>
      <h1>{item.seq ? row.name : row.family}</h1>
      <div className="opSteps">
        {[
          ["Learn", BookOpen],
          ["Test", Target],
          ["Play", Swords],
        ].map(([name, Icon]) => (
          <button
            key={name}
            aria-pressed={stage === name}
            onClick={() => begin(name)}
          >
            <Icon />
            {name}
          </button>
        ))}
      </div>
      {live ? (
        <Spar
          key={sparKey}
          {...{ item, study, Board, opt, rating, level, book, markTrainingDay }}
          retry={() => begin("Play")}
          learn={() => begin("Learn")}
        />
      ) : (
        <div className="opSplit">
          <div>
            <Board
              {...{ opt, fen }}
              flip={color === "b"}
              move={previous}
              play={!complete && !waiting ? play : undefined}
              arrows={
                show && !waiting && target ? [[target.lan, "#7ea8ff"]] : []
              }
            />
            <div className="opMoves">
              {moves.slice(0, at).map((m, j) => (
                <span key={j}>{m.color === "w" ? notation(m) : m.san}</span>
              ))}
            </div>
          </div>
          <section className="opGuide">
            <small>
              {row.side} · {test ? "Recall" : "Guided line"} ·{" "}
              {moves.slice(first, at).filter((m) => m.color === color).length} /{" "}
              {moves.slice(first).filter((m) => m.color === color).length}
            </small>
            <h2>
              {ended
                ? test
                  ? missed
                    ? "Try it without help"
                    : "Line recalled"
                  : "Line learned"
                : waiting
                  ? "Good move"
                  : show
                    ? "Play " + target.san
                    : row.side + " to play"}
            </h2>
            <p role="status">
              {feedback ||
                (ended
                  ? test
                    ? "Next review · " + when(record)
                    : "Now play your side again without the arrows."
                  : show
                    ? purpose(target)
                    : "Recall the line. Your opponent replies automatically.")}
            </p>
            {!test && !ended && (
              <>
                <div className="opPlan">
                  <b>The plan</b>
                  <p>{plan}</p>
                </div>
                {row.errors.includes(i) && (
                  <p>
                    You played <b>{notation(row.moves[i])}</b>.{" "}
                    {at === i && !waiting
                      ? explanation || "Try " + moves[i].san + " instead."
                      : "We’ll practice a correction here."}
                  </p>
                )}
                {!item.seq && (at === first || at === i) && !waiting && (
                  <>
                    <p>
                      Stockfish’s choice at the key position ·{" "}
                      <b>{notation(line(anchor, main.slice(0, 1))[0])}</b>
                    </p>
                    {alternative && (
                      <div className="opPlan">
                        <p>
                          You played {alternative.m.san} here{" "}
                          {alternative.count} times. It’s a close alternative in
                          the {alternative.name}.
                        </p>
                        <button
                          onClick={() => {
                            prefer(!useAlt);
                            begin("Learn");
                          }}
                        >
                          {useAlt
                            ? "Use top move"
                            : "Learn " + alternative.m.san}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </>
            )}
            {test && !ended && !waiting && !assisted && (
              <button
                onClick={() => {
                  hint(true);
                  needsRetry();
                  tell(purpose(target));
                }}
              >
                Hint
              </button>
            )}
            {ended && (
              <button
                className="gold"
                onClick={() => begin(!test || missed ? "Test" : "Play")}
              >
                {!test
                  ? "Test my recall"
                  : missed
                    ? "Test again"
                    : "Play Stockfish"}{" "}
                <ArrowRight />
              </button>
            )}
            {ended && <button onClick={exit}>All openings</button>}
            {!ended && (
              <button className="plain" onClick={() => begin(stage)}>
                <RotateCcw />
                Restart line
              </button>
            )}
          </section>
        </div>
      )}
    </>
  );
}

function Spar({
  item,
  study,
  Board,
  opt,
  rating,
  level,
  book,
  markTrainingDay,
  retry,
  learn,
}) {
  const { row, i } = item;
  const [history, setHistory] = useState(() => study.moves.slice(0, i));
  const [score, evaluate] = useState(row.g.data?.[i] || { score: 0 });
  const [last, grade] = useState(null);
  const [stop, finish] = useState("");
  const [loading, busy] = useState(false);
  const [error, fail] = useState(false);
  const [started, begin] = useState(false);
  const engine = useRef(null);
  const opponent = useRef(null);
  const token = useRef(0);
  useEffect(
    () => () => {
      token.current++;
      engine.current?.stop();
      opponent.current?.stop();
    },
    [],
  );
  const fen = history.at(-1)?.after || row.g.fen[0];
  const flip = row.color === "b";
  async function play(uci) {
    if (loading || stop) return;
    const id = ++token.current;
    const before = history;
    const move = new Chess(fen).move(uci);
    const played = [...before, move];
    setHistory(played);
    busy(true);
    fail(false);
    grade(null);
    try {
      const judge = (engine.current ??= worker());
      const assess = async (f) =>
        ranked(await judge.run(f, 3, "depth 13 movetime 800"));
      const a = await assess(fen);
      if (id !== token.current) return;
      const b = await assess(move.after);
      if (id !== token.current) return;
      if (!a || !b) throw Error();
      const evaluation = grades({ moves: [move] }, [a, b], new Map()).result[0];
      const inBook = book.has(played.map((m) => m.san).join(" "));
      const n = evaluation.forced
        ? 10
        : inBook && [2, 3, 4].includes(evaluation.grade)
          ? 5
          : evaluation.grade;
      const best = line(fen, a.pv.slice(0, 1))[0];
      const reply = line(move.after, b.pv.slice(0, 1))[0];
      const bad = n >= 7 && n <= 9;
      const text = bad
        ? coachingPoint(move, best, reply) || purpose(best)
        : purpose(move);
      evaluate(b);
      grade({ n, move, text, best });
      markTrainingDay();
      if (bad || openingOver(played, book)) {
        finish(bad ? "Time to review" : "Opening complete");
        return;
      }
      const bot = (opponent.current ??= worker());
      const { skill, limit } = strength(rating);
      const lan = await bot.run(move.after, 1, limit, undefined, skill);
      if (id !== token.current) return;
      if (typeof lan !== "string") throw Error();
      const answer = new Chess(move.after).move(lan);
      const next = [...played, answer];
      const c = await assess(answer.after);
      if (id !== token.current) return;
      if (!c) throw Error();
      setHistory(next);
      evaluate(c);
      if (openingOver(next, book)) finish("Opening complete");
    } catch {
      if (id === token.current) {
        engine.current?.stop();
        opponent.current?.stop();
        engine.current = null;
        opponent.current = null;
        setHistory(before);
        grade(null);
        evaluate(score);
        fail(true);
      }
    } finally {
      if (id === token.current) busy(false);
    }
  }
  return (
    <div className="opSplit">
      <div>
        <div className="opArena">
          <div
            role="img"
            className="opEval"
            aria-label={standing(score)}
            title={standing(score)}
          >
            <span
              style={{
                height: win(score.score) + "%",
                top: flip ? 0 : "auto",
                bottom: flip ? "auto" : 0,
              }}
            />
          </div>
          <Board
            opt={opt}
            fen={fen}
            flip={flip}
            move={history.at(-1)}
            n={history.at(-1) === last?.move ? last?.n : undefined}
            play={started && !loading && !stop ? play : undefined}
          />
        </div>
        <div className="opMoves">
          {history.map((m, j) => (
            <span key={j}>{m.color === "w" ? notation(m) : m.san}</span>
          ))}
        </div>
      </div>
      <section className="opGuide">
        <small>Stockfish · {row.side} to train</small>
        <h2>
          {stop ||
            (!started
              ? "Play the opening"
              : loading
                ? last
                  ? "Stockfish is thinking…"
                  : "Checking your move…"
                : row.side + " to play")}
        </h2>
        {!started ? (
          <>
            <p>
              Start at the key position. Play until the opening ends or you make
              a mistake. An inaccuracy won’t end the game.
            </p>
            <label>
              Practice level · {rating}
              <input
                type="range"
                min="400"
                max="2400"
                step="1"
                value={rating}
                onChange={(e) => level(Number(e.target.value))}
              />
            </label>
            <p>
              Approximate strength
              {row.rating ? " based on your game rating of " + row.rating : ""}.
              Move feedback uses a separate analysis engine.
            </p>
            <button className="gold" onClick={() => begin(true)}>
              Start game <ArrowRight />
            </button>
          </>
        ) : (
          <>
            <p role="status">{standing(score)}</p>
            {last && (
              <div className="opPlan">
                <b>
                  <Badge n={last.n} />
                  {last.move.san} · {badgeNames[last.n]}
                </b>
                <p>{last.text}</p>
                {last.best?.lan !== last.move.lan && (
                  <p>Best move · {last.best?.san}</p>
                )}
              </div>
            )}
            {error && (
              <p role="alert">
                Stockfish couldn’t finish. Replay your move to retry.
              </p>
            )}
            {stop && (
              <>
                <button className="gold" onClick={retry}>
                  Play again
                </button>
                <button onClick={learn}>Review the line</button>
              </>
            )}
          </>
        )}
      </section>
    </div>
  );
}
