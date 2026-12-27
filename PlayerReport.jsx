import React, { useState as state, useMemo, useEffect, useRef } from "react";
import {
  ChartNoAxesColumn,
  ChessPawn,
  Puzzle,
  Crown,
  Hourglass,
  BookOpen,
  ArrowRight,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Check,
  Share2,
} from "lucide-react";
import {
  collect,
  scan,
  summarize,
  keyOf,
  dayKey,
  daily,
  lessons,
  topics,
  mean,
} from "./report.js";
import { explain } from "./tactics.js";
import { line } from "./engine.js";
const icons = [
  ChartNoAxesColumn,
  ChessPawn,
  Puzzle,
  Crown,
  Hourglass,
  BookOpen,
];
const tabs = ["Overview", ...topics];
const pct = (n, d) => (d ? Math.round((n * 100) / d) + "%" : "—");
const avg = (a) => mean(a)?.toFixed(1) ?? "—";
function load(key, cloud) {
  try {
    const local = JSON.parse(localStorage.getItem(key)),
      remote = cloud?.loadReport();
    const latest = remote && (!local || remote.at >= local.at) ? remote : local;
    return latest ? JSON.parse(latest.payload) : null;
  } catch {
    return null;
  }
}
export function PlayerReport({
  games,
  store,
  open,
  cloud,
  handles,
  scoped,
  remember,
  notify,
  book,
  Board,
  opt,
  requestReport,
}) {
  const key = scoped("playerReport2");
  const [saved, setSaved] = state(() => load(key, cloud));
  const [source, provider] = state(
    requestReport?.source || saved?.source || "Chess.com",
  );
  const [user, name] = state(
    requestReport?.user || saved?.user || handles[source]?.name || "",
  );
  const [status, message] = state(""),
    [busy, wait] = state(false),
    [error, fail] = state(""),
    [tab, select] = state("Overview"),
    [date, today] = state(dayKey);
  const controller = useRef();
  const [speed, speedTo] = state("All"),
    [days, range] = state(0);
  const full = useMemo(() => {
    const map = new Map(
      games
        .filter((g) => g.data?.length === g.fen.length)
        .map((g) => [keyOf(g), g]),
    );
    return (saved?.keys || [])
      .map((k) => map.get(k))
      .filter(Boolean)
      .map((g) => summarize(g, book));
  }, [games, saved?.keys, book]);
  const rows = full.filter(
    (r) =>
      (speed === "All" || speed === r.pace) &&
      (!days || Date.parse(r.date) >= Date.parse(date) - (days - 1) * 86400000),
  );
  function save(next) {
    setSaved(next);
    const record = { at: Date.now(), payload: JSON.stringify(next) };
    try {
      localStorage.setItem(key, JSON.stringify(record));
    } catch {
      fail("Browser storage unavailable.");
    }
    cloud
      ?.saveReport(record)
      .catch(() =>
        fail("Report sync failed. Your local copy is still available."),
      );
  }
  async function run(e) {
    e?.preventDefault();
    const player = user.trim();
    if (!/^[a-zA-Z0-9_-]{1,100}$/.test(player)) {
      fail("Enter a valid chess username.");
      return;
    }
    const c = new AbortController();
    controller.current = c;
    const signal = c.signal;
    wait(true);
    fail("");
    message("Finding recent games…");
    try {
      const batch = await collect(source, player, signal);
      const reviewed = await scan(batch, games, signal, (i, j, n) =>
        message(
          "Game " +
            (i + 1) +
            " of " +
            batch.length +
            " · " +
            (j === n - 1
              ? "Checking critical moves"
              : "Position " + (j + 1) + " of " + n),
        ),
      );
      signal.throwIfAborted();
      remember(source, player, notify);
      const keys = reviewed.map(keyOf);
      store([...reviewed, ...games.filter((g) => !keys.includes(keyOf(g)))]);
      if (cloud) {
        message("Saving games…");
        const results = await Promise.allSettled(
          reviewed.map((g) => cloud.saveGame(g)),
        );
        if (results.some((x) => x.status === "rejected"))
          fail("Some games did not sync. Reopen Tempo to retry.");
      }
      const same = JSON.stringify(keys) === JSON.stringify(saved?.keys);
      save({
        source,
        user: player,
        keys,
        date: dayKey(),
        done: same && saved.date === dayKey() ? saved.done : [],
      });
      speedTo("All");
      range(0);
      select("Overview");
    } catch (e) {
      if (!signal.aborted) fail(e.message || "Unable to build report.");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (requestReport) run();
    const timer = setInterval(() => today(dayKey()), 15000);
    return () => {
      clearInterval(timer);
      controller.current?.abort();
    };
  }, []);
  const done = saved?.date === date ? saved.done : [];
  const plan = daily(full, date);
  return (
    <main className="rp">
      <div className="rpTop">
        <div>
          <small>PLAYER REPORT</small>
          <h1>{saved?.user || "How are you playing?"}</h1>
          <span>
            {saved
              ? saved.source +
                " · " +
                full.length +
                " games · " +
                (cloud ? "Tempo account" : "Saved on this device")
              : "Find recurring mistakes and train on positions from your last 20 games."}
          </span>
        </div>
        <form onSubmit={run}>
          <select
            aria-label="Game provider"
            disabled={busy}
            value={source}
            onChange={(e) => {
              provider(e.target.value);
              name(handles[e.target.value]?.name || "");
            }}
          >
            <option>Chess.com</option>
            <option>Lichess.org</option>
          </select>
          <input
            required
            aria-label="Chess username"
            disabled={busy}
            value={user}
            onChange={(e) => name(e.target.value)}
            placeholder="Username"
          />
          {busy ? (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                controller.current.abort();
              }}
            >
              Cancel
            </button>
          ) : (
            <button className="gold">
              <RefreshCw />
              {saved ? "Update report" : "Get my report"}
            </button>
          )}
        </form>
      </div>
      {busy && (
        <div role="status" className="rpBox">
          <progress /> {status} · Keep this tab open
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {saved && full.length !== saved.keys.length && (
        <p role="alert">
          Some saved reviews are missing. Update the report to restore them.
        </p>
      )}
      <div className="rpTabs">
        {tabs.map((k, i) => {
          const Icon = icons[i];
          return (
            <button
              key={k}
              disabled={!full.length}
              className={k === tab ? "selected" : ""}
              onClick={() => select(k)}
            >
              <Icon />
              {k}
            </button>
          );
        })}
      </div>
      {!full.length ? (
        <div className="rpIntro rpBox">
          <div>
            <small>YOUR DAILY PLAN</small>
            <h2>Turn a missed move into tomorrow’s strength.</h2>
            <p>
              Enter your public chess username above. Stockfish reviews your
              moves, then picks a lesson and up to three positions for you to
              replay each day.
            </p>
            <p>
              First analysis can take a few minutes. Returning players reuse
              completed reviews.
            </p>
          </div>
          <div>
            <Board
              opt={opt}
              small
              fen="6rk/pp3ppp/2p5/6N1/8/1Q6/PP3PBP/6K1 w - - 0 1"
              arrows={[["g5f7", "#f9b928"]]}
            />
          </div>
        </div>
      ) : (
        <>
          <div className="rpRow">
            <div className="rpSwitch">
              <select
                aria-label="Time control"
                value={speed}
                onChange={(e) => speedTo(e.target.value)}
              >
                <option value="All">All speeds</option>
                {[...new Set(full.map((r) => r.pace))].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
              <select
                aria-label="Period"
                value={days}
                onChange={(e) => range(+e.target.value)}
              >
                <option value="0">All dates</option>
                {[7, 30, 90].map((d) => (
                  <option key={d} value={d}>
                    Last {d} days
                  </option>
                ))}
              </select>
              <span>
                {rows.length} of {full.length} games
              </span>
            </div>
            <button
              onClick={() =>
                document
                  .getElementById("daily-plan")
                  .scrollIntoView({ behavior: "smooth" })
              }
            >
              Today’s plan · {done.length}/{plan.drills.length + 1}{" "}
              <ArrowRight />
            </button>
          </div>
          {!rows.length ? (
            <p>
              No games match these filters. Try a longer period or another
              speed.
            </p>
          ) : tab === "Overview" ? (
            <Overview {...{ rows, open, select, notify }} />
          ) : (
            <Collection
              key={tab + saved.user + speed + days + saved.keys[0]}
              {...{ rows, tab, Board, opt, open }}
            />
          )}
          <section id="daily-plan" className="rpBox">
            <div className="rpRow">
              <h2>Today’s plan</h2>
              <b>
                {date} · {done.length} / {plan.drills.length + 1} complete
              </b>
            </div>
            <Lesson
              key={date + saved.keys.join("|")}
              {...{ plan, done, Board, opt }}
              mark={(id) => {
                if (!done.includes(id))
                  save({ ...saved, date, done: [...done, id] });
              }}
            />
          </section>
        </>
      )}
    </main>
  );
}
function Overview({ rows, open, select, notify }) {
  const [metric, toggle] = state(rows.some((r) => r.elo) ? "elo" : "rating");
  const points = rows
    .map((r) => r[metric])
    .reverse()
    .filter(Number.isFinite);
  const low = Math.min(...points),
    high = Math.max(...points),
    now = points.at(-1);
  const path = points
    .map((v, i) => [
      points.length === 1 ? 200 : 5 + (i * 390) / (points.length - 1),
      145 - ((v - low) * 125) / (high - low || 1),
    ])
    .map((x) => x.join(","))
    .join(" ");
  const wins = rows.filter((r) => r.result === "Win").length,
    draws = rows.filter((r) => r.result === "Draw").length;
  const acc = avg(rows.map((r) => r.acc)),
    rating = rows.find((r) => r.rating)?.rating;
  const turns = rows.flatMap((r) => r.turns),
    tactics = turns.filter((t) => t.type),
    winning = rows.filter((r) => r.winning),
    clock = turns.filter((t) => t.clock !== null);
  const metrics = [
    pct(turns.filter((t) => t.grade !== "Blunder").length, turns.length),
    pct(tactics.filter((t) => t.found).length, tactics.length),
    pct(winning.filter((r) => r.result === "Win").length, winning.length),
    pct(clock.filter((t) => !t.tags.includes("Clock")).length, clock.length),
    avg(turns.filter((t) => t.tags.includes("Openings")).map((t) => t.acc)),
  ];
  let streak = 0,
    longest = 0;
  for (const row of rows) {
    streak = row.result === "Win" ? streak + 1 : 0;
    longest = Math.max(streak, longest);
  }
  const [day, choose] = state("");
  const dates = Array.from({ length: 91 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 90 + i);
    return dayKey(d);
  });
  const count = (d) => rows.filter((r) => r.date === d).length;
  return (
    <>
      <section className="rpBox">
        <div className="rpRow">
          <h2>How you are playing</h2>
          <div className="rpSwitch">
            {["elo", "rating"].map((k) => (
              <button
                key={k}
                className={metric === k ? "selected" : ""}
                onClick={() => toggle(k)}
              >
                {k === "elo" ? "Estimated Elo" : "Rating"}
              </button>
            ))}
          </div>
        </div>
        <div className="rpStats">
          <div className="rpGauge">
            <svg viewBox="0 0 220 184">
              <path
                d="M25 166 A100 100 0 1 1 195 166"
                pathLength="100"
                stroke="var(--well)"
              />
              <path
                d="M25 166 A100 100 0 1 1 195 166"
                pathLength="100"
                stroke="var(--gold)"
                strokeDasharray={Math.min(100, (now || 0) / 30) + " 100"}
              />
            </svg>
            <div>
              <strong>{now ?? "—"}</strong>
              {metric === "elo" ? "Estimated Elo" : "Player rating"}
            </div>
          </div>
          <div className="rpFacts">
            <div>
              Win rate<b>{pct(wins, rows.length)}</b>
            </div>
            <div>
              Accuracy<b>{acc}</b>
            </div>
            <div>
              Rating<b>{rating ?? "—"}</b>
            </div>
          </div>
          <div className="rpChart">
            {points.length ? (
              <>
                <svg viewBox="0 0 400 160">
                  <defs>
                    <linearGradient id="goldArea" x2="0" y2="1">
                      <stop stopColor="#ffc127" stopOpacity=".25" />
                      <stop offset="1" stopColor="#ffc127" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  {[20, 62, 104, 146].map((y) => (
                    <path key={y} stroke="var(--edge)" d={"M0 " + y + "h400"} />
                  ))}
                  <polygon
                    points={"5,160 " + path + " 395,160"}
                    fill="url(#goldArea)"
                  />
                  <polyline
                    points={path}
                    fill="none"
                    stroke="var(--gold)"
                    strokeWidth="3"
                  />
                  {path.split(" ").map((p, i) => (
                    <circle
                      key={i}
                      cx={p.split(",")[0]}
                      cy={p.split(",")[1]}
                      r="4"
                      fill={i === points.length - 1 ? "white" : "var(--gold)"}
                    >
                      <title>{points[i]}</title>
                    </circle>
                  ))}
                </svg>
                <div className="rpRow">
                  <span>
                    Latest <b>{now}</b>
                  </span>
                  <span>High {high}</span>
                  <span>Low {low}</span>
                </div>
              </>
            ) : (
              <p>No ratings available for these games.</p>
            )}
          </div>
        </div>
        <div className="rpRow">
          <span>
            Estimates compare accuracy and ratings over 16+ plies.{" "}
            {new Set(rows.map((r) => r.pace)).size > 1 ? "Mixed speeds." : ""}
          </span>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(
                  "Tempo · " +
                    rows.length +
                    " games · " +
                    wins +
                    " wins · " +
                    acc +
                    " accuracy",
                );
                notify("Summary copied");
              } catch {
                notify("Clipboard unavailable");
              }
            }}
          >
            <Share2 />
            Copy summary
          </button>
        </div>
      </section>
      <section className="rpBox">
        <div className="rpRow">
          <h2>Last {rows.length} games</h2>
          <span>
            {wins} won　{draws} drawn　{rows.length - wins - draws}{" "}
            lost　·　Best win streak {longest}
          </span>
        </div>
        <div className="rpResults">
          {[...rows].reverse().map((r, i) => (
            <button
              key={i}
              className={r.result}
              title={r.date + " · " + r.opponent + " · " + r.result}
              onClick={() => open(r.g)}
            >
              {r.result[0]}
            </button>
          ))}
        </div>
      </section>
      <div className="rpSplit">
        <section className="rpBox">
          <h2>Skill breakdown</h2>
          <div className="rpBars">
            {topics.map((k, i) => (
              <button key={k} onClick={() => select(k)}>
                <b>{metrics[i]}</b>
                <i>
                  <em style={{ height: (parseFloat(metrics[i]) || 0) + "%" }} />
                </i>
                {
                  [
                    "Safe moves",
                    "Tactics found",
                    "Wins from +2.5",
                    "Time to spare",
                    "Opening acc.",
                  ][i]
                }
              </button>
            ))}
          </div>
        </section>
        <section className="rpBox">
          <h2>Activity</h2>
          <div className="rpHeat">
            {dates.map((d) => (
              <button
                key={d}
                aria-label={d + " · " + count(d) + " games"}
                title={d}
                style={{
                  background: count(d) ? "var(--gold)" : "var(--well)",
                  opacity: count(d) === 1 ? 0.65 : 1,
                }}
                onClick={() => choose(d)}
              />
            ))}
          </div>
          {day
            ? day + " · " + count(day) + " games"
            : "Last 13 weeks · report games only"}
        </section>
      </div>
    </>
  );
}
function Collection({ rows, tab, Board, opt, open }) {
  const [filter, set] = state({}),
    [page, next] = state(0);
  const turns = rows.flatMap((r) => r.turns),
    all = turns.filter((t) => t.tags.includes(tab)),
    wins = rows.filter((r) => r.winning);
  const found = all.filter((t) => t.type && t.found).length,
    total = all.filter((t) => t.type).length;
  const details = {
    Blunders:
      all.length +
      " blunders in " +
      rows.length +
      " games · more than 19 points of winning chances lost.",
    Tactics:
      found +
      " found · " +
      (total - found) +
      " missed · " +
      all.filter((t) => t.allowed).length +
      " allowed. Counts include detected motifs only.",
    Conversion:
      wins.filter((r) => r.result === "Win").length +
      " wins from " +
      wins.length +
      " games with at least a +2.5 advantage on your turn.",
    Clock: turns.some((t) => t.clock !== null)
      ? all.length +
        " moves under pressure · below 10% of starting time, capped at 60s. Accuracy " +
        avg(all.map((t) => t.acc)) +
        " vs " +
        avg(
          turns
            .filter((t) => t.clock !== null && !t.tags.includes(tab))
            .map((t) => t.acc),
        ) +
        " otherwise."
      : "No usable clock annotations.",
    Openings:
      "Opening accuracy " +
      avg(all.map((t) => t.acc)) +
      " · " +
      new Set(rows.map((r) => r.opening)).size +
      " opening lines.",
  };
  const openings = [...new Set(rows.map((r) => r.opening))]
    .map((name) => {
      const games = rows.filter((r) => r.opening === name);
      return {
        name,
        n: games.length,
        wins: games.filter((r) => r.result === "Win").length,
        accuracy: avg(
          games.flatMap((r) =>
            r.turns
              .filter((t) => t.tags.includes("Openings"))
              .map((t) => t.acc),
          ),
        ),
      };
    })
    .sort((a, b) => b.n - a.n);
  const items = all.map((t) => ({
    ...t,
    Piece: {
      p: "Pawn",
      b: "Bishop",
      n: "Knight",
      r: "Rook",
      q: "Queen",
      k: "King",
    }[t.best.piece],
    Result: t.result,
    Type: t.type || t.allowed || t.grade,
    Opening: rows.find((r) => r.g === t.g).opening,
  }));
  const filtered = items
    .filter((t) =>
      Object.entries(filter).every(
        ([k, v]) =>
          !v ||
          (k === "Status"
            ? v === "Allowed"
              ? t.allowed
              : v === "Found"
                ? t.type && t.found
                : t.type && !t.found
            : t[k] === v),
      ),
    )
    .sort((a, b) => b.loss - a.loss);
  return (
    <section className="rpBox">
      <h2>{tab} collection</h2>
      <p>{details[tab]}</p>
      {tab === "Openings" && (
        <div className="rpLines">
          {openings.map((o) => (
            <button
              key={o.name}
              onClick={() => {
                set({ Opening: o.name });
                next(0);
              }}
            >
              {o.name}{" "}
              <span>
                {o.wins}/{o.n} won · {o.accuracy} accuracy
              </span>
            </button>
          ))}
        </div>
      )}
      {tab === "Tactics" && total > 0 && (
        <div className="rpTrack">
          <div style={{ width: pct(found, total) }} />
        </div>
      )}
      <div className="rpRow">
        <div className="rpSwitch">
          {[
            ...(tab === "Tactics" ? ["Status"] : []),
            tab === "Openings" ? "Opening" : "Type",
            "Piece",
            "Result",
          ].map((k) => (
            <select
              key={k}
              aria-label={k}
              value={filter[k] || ""}
              onChange={(e) => {
                set({ ...filter, [k]: e.target.value });
                next(0);
              }}
            >
              <option value="">
                All {k.toLowerCase()}
                {k === "Status" ? "es" : "s"}
              </option>
              {(k === "Status"
                ? ["Found", "Missed", "Allowed"]
                : [...new Set(items.map((t) => t[k]))]
              ).map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          ))}
        </div>
        <div className="rpSwitch">
          <button
            aria-label="Previous"
            disabled={!page}
            onClick={() => next(page - 3)}
          >
            <ChevronLeft />
          </button>
          {filtered.length
            ? page +
              1 +
              "–" +
              Math.min(page + 3, filtered.length) +
              " of " +
              filtered.length
            : "No positions"}
          <button
            aria-label="Next"
            disabled={page + 3 >= filtered.length}
            onClick={() => next(page + 3)}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="rpCards">
        {filtered.slice(page, page + 3).map((t, i) => (
          <div key={page + i}>
            <Board
              small
              opt={opt}
              fen={t.m.before}
              flip={t.m.color === "b"}
              arrows={[[t.best.lan, "#18bd87"]]}
            />
            <h3>
              {Math.floor(t.i / 2) + 1}
              {t.m.color === "w" ? ". " : "… "}
              {t.m.san} · {t.grade}
            </h3>
            {tab === "Openings" && <p>{t.Opening}</p>}
            {tab === "Clock" && (
              <p>{Math.round(t.clock)} seconds left before this move</p>
            )}
            {tab === "Tactics" && (
              <p>
                {t.type && (t.found ? "Found " : "Missed ") + t.type}{" "}
                {t.allowed &&
                  (t.type ? " · " : "") +
                    "Allowed " +
                    t.allowed +
                    " with " +
                    t.reply.san}
              </p>
            )}
            <p>
              Best {t.best.san} · {explain(t.best)}
            </p>
            <button onClick={() => open(t.g, t.i)}>
              Replay position <ArrowRight />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
function Lesson({ plan, done, mark, Board, opt }) {
  const { focus, drills } = plan;
  const [index, go] = state(
      Math.max(
        0,
        drills.findIndex((_, i) => !done.includes(i)),
      ),
    ),
    [msg, tell] = state(""),
    [hint, show] = state(false);
  const t = drills[index],
    solved = done.includes(index);
  const [revealed, reveal] = state(false);
  function play(move) {
    if (solved) return;
    if (move === t.best.lan) {
      mark(index);
      tell("");
    } else tell("Try a different move. Check the opponent’s strongest reply.");
  }
  return (
    <div className="rpLesson">
      <div>
        <small>{focus.toUpperCase()} · LESSON</small>
        <h2>{lessons[focus][0]}</h2>
        <p>{lessons[focus][1]}</p>
        <button
          disabled={done.includes("lesson")}
          onClick={() => mark("lesson")}
        >
          <Check />
          {done.includes("lesson") ? "Lesson complete" : "Mark lesson read"}
        </button>
        {t && (
          <>
            <h3>
              {t.m.color === "w" ? "White" : "Black"} to move · {index + 1} of{" "}
              {drills.length}
            </h3>
            <p>
              Find Stockfish’s first choice against{" "}
              {t.g.h[t.m.color === "w" ? "Black" : "White"]}.
            </p>
            <p>
              {t.type
                ? "Look for a " + t.type.toLowerCase() + "."
                : t.allowed
                  ? "Prevent the opponent’s " + t.allowed.toLowerCase() + "."
                  : "Compare your options before playing."}
            </p>
            <div className="rpSwitch">
              {drills.map((_, i) => (
                <button
                  key={i}
                  className={index === i ? "selected" : ""}
                  onClick={() => {
                    go(i);
                    tell("");
                    show(false);
                    reveal(false);
                  }}
                >
                  {done.includes(i) ? <Check /> : i + 1}
                </button>
              ))}
              {!solved && (
                <button onClick={() => (hint ? reveal(true) : show(true))}>
                  {hint ? "Show move" : "Hint"}
                </button>
              )}
            </div>
            <p role="status">
              {solved
                ? "Correct! " +
                  t.best.san +
                  " · " +
                  explain(t.best) +
                  " You played " +
                  t.m.san +
                  ", losing " +
                  t.loss.toFixed(1) +
                  " points of winning chances."
                : revealed
                  ? "Play " +
                    t.best.san +
                    " from " +
                    t.best.from +
                    ". " +
                    explain(t.best)
                  : hint
                    ? "Look at the piece on " + t.best.from + ". " + msg
                    : msg}
            </p>
            {solved && t.reply && (
              <p>
                After {t.m.san}, your opponent could play {t.reply.san}.{" "}
                {explain(t.reply).replace(/^You capture/, "They capture")}
              </p>
            )}
            {solved && (
              <p>
                Engine line ·{" "}
                {line(t.m.before, t.g.data[t.i].pv.slice(0, 5))
                  .map((m) => m.san)
                  .join(" ")}
              </p>
            )}
          </>
        )}
      </div>
      {t ? (
        <Board
          key={index}
          opt={opt}
          fen={solved ? t.best.after : t.m.before}
          flip={t.m.color === "b"}
          arrows={revealed && !solved ? [[t.best.lan, "#16b794"]] : []}
          play={solved ? undefined : play}
        />
      ) : (
        <p>
          No clear missed moves in this sample. Update after playing more games.
        </p>
      )}
    </div>
  );
}
