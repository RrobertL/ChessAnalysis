import { Demo } from "./Demo.jsx";
import { Crystal } from "./Prism.jsx";
import { Badge } from "./art";
import { planKey } from "./development.js";
import { PuzzleLab } from "./PuzzleLab.jsx";
import { readBook, testTopics } from "./puzzles.js";
import { Growth } from "./Growth.jsx";
import { curriculum, patterns, snapshot } from "./development.js";
import { SuperCoach, Progress } from "./supercoach.jsx";
import { checkMove } from "./moveFeedback.js";
import { skillScores } from "./training.js";
import { celebrate } from "./feedback.js";
import { Chess } from "chess.js";
import React, { useState as state, useMemo, useEffect, useRef } from "react";
import {
  ScanLine,
  Target,
  ChessKnight,
  Pencil,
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
  pgnArchive,
  readPlayerGames,
  scan,
  summarize,
  keyOf,
  dayKey,
  pace,
  sideOf,
  lessons,
  dailyLesson,
  topics,
  mean,
} from "./report.js";
import { explain, coachingPoint } from "./tactics.js";
import {
  features,
  rememberPlan,
  practiceKey,
  recordAttempt,
  requestPlan,
  schedule,
  subjects,
  dayNumber,
} from "./coaching.js";
import { line, openingStanding } from "./engine.js";
const icons = [
  ChartNoAxesColumn,
  ChessPawn,
  Puzzle,
  Crown,
  Hourglass,
  BookOpen,
];
const tabs = ["Overview", ...topics, "Endgames"];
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
export function reportGames(key, cloud, games) {
  const report = load(key, cloud);
  const byKey = new Map(games.map((g) => [keyOf(g), g]));
  return (report?.keys || [])
    .map((id) => byKey.get(id))
    .filter((g) => g && g.data?.length === g.fen.length);
}
export function hasReport(key, cloud, games) {
  const report = load(key, cloud);
  return (
    !!report?.user &&
    Array.isArray(report.keys) &&
    games.some(
      (g) => g.data?.length === g.fen.length && report.keys.includes(keyOf(g)),
    )
  );
}
export function PlayerReport({
  trainOpening,
  onReportReady,
  studio,
  studioEntry = "Today",
  libraryModes,
  reportReturn,
  showRepertoire,
  puzzles,
  dashboard,
  markTrainingDay,
  children,
  showReport,
  showCoach,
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
  const previous = reportReturn?.current;
  const restore =
    previous &&
    previous.user === saved?.user &&
    previous.source === saved?.source &&
    previous.latest === saved?.keys[0]
      ? previous
      : null;
  const [source, provider] = state(
    requestReport?.source || saved?.source || "Chess.com",
  );
  const [archive, setArchive] = state(null);
  const [user, name] = state(
    requestReport?.user || saved?.user || handles[source]?.name || "",
  );
  const [status, message] = state(""),
    [busy, wait] = state(false),
    [error, fail] = state(""),
    [tab, select] = state(restore?.tab || "Overview"),
    [date, today] = state(dayKey);
  const controller = useRef();
  const [stage, step] = state(0),
    [batch, prepare] = state([]),
    [choice, pick] = state("All"),
    [focus, prioritize] = state([]),
    [minutes, budget] = state(20),
    [goal, aim] = state(0),
    [progress, advance] = state(0),
    [session, train] = state(null);
  const [mode, view] = state("Report");
  const [previousStudio, rememberStudio] = state(studioEntry);
  useEffect(() => {
    if (!dashboard) window.scrollTo(0, 0);
  }, [mode, stage, dashboard]);
  const [finished, finish] = state(null);
  const [editing, edit] = state(false);
  const speeds = [...new Set(batch.map((g) => pace(g.h.TimeControl)))].sort(
    (a, b) =>
      batch.filter((g) => pace(g.h.TimeControl) === b).length -
      batch.filter((g) => pace(g.h.TimeControl) === a).length,
  );
  const picked = batch.filter(
    (g) => choice === "All" || pace(g.h.TimeControl) === choice,
  );
  const ratingOf = (g) => Number(g?.h[sideOf(g) + "Elo"]) || 0;
  const rating = picked.length ? ratingOf(picked[0]) : 0;
  const base = Math.ceil((rating || 900) / 50) * 50;
  function cancel() {
    controller.current?.abort();
    step(0);
    wait(false);
    finish(null);
    advance(0);
  }
  function confirm() {
    const c = new AbortController();
    controller.current = c;
    step(2);
    wait(true);
    advance(0);
    message("Starting Stockfish…");
    scan(picked, games, c.signal, (i, j, n) => {
      advance(Math.floor((100 * (i + j / n)) / picked.length));
      message(
        "Game " +
          (i + 1) +
          " of " +
          picked.length +
          " · " +
          (j === n - 1
            ? "Checking critical moves"
            : "Position " + (j + 1) + " of " + n),
      );
    })
      .then((reviewed) => {
        if (c.signal.aborted) return;
        finish(reviewed);
        advance(100);
        message("Analysis complete");
        wait(false);
      })
      .catch((err) => {
        if (!c.signal.aborted) {
          fail(err.message);
          cancel();
        }
      });
  }
  async function complete() {
    const reviewed = finished,
      player = user.trim();
    const keys = reviewed.map(keyOf);
    const same =
      saved?.source === source &&
      saved.user.toLowerCase() === player.toLowerCase();
    const memory = same ? saved.memory || {} : {};
    const settings = {
      focus,
      minutes,
      goal: goal || base + 150,
      speed: choice,
      startRating:
        same && saved.settings?.speed === choice
          ? saved.settings.startRating
          : rating,
    };
    step(6);
    wait(true);
    const stats = reviewed.map((g) => summarize(g, book));
    const course =
      same && saved.settings?.speed === choice && saved.course
        ? saved.course
        : { start: date, results: [] };
    const compatible = same && saved.settings?.speed === choice;
    const previousDNA =
      compatible &&
      full.length &&
      JSON.stringify(keys) !== JSON.stringify(saved.keys)
        ? { date: saved.analyzed || saved.date, scores: snapshot(full) }
        : compatible
          ? saved.previousDNA
          : null;
    const input = features(
      stats,
      settings,
      date,
      memory,
      same ? saved.shown : {},
    );
    input.priority = curriculum(schedule(input).leaks, course, date).priority;
    const signature = planKey(stats);
    const unchanged =
      same &&
      saved.date === date &&
      saved.plan &&
      saved.signature === signature &&
      JSON.stringify(saved.keys) === JSON.stringify(keys) &&
      saved.settings?.minutes === minutes &&
      JSON.stringify(saved.settings?.focus) === JSON.stringify(focus);
    const plan = unchanged ? saved.plan : await requestPlan(input);
    if (source !== "PGN") remember(source, player, notify);
    store([...reviewed, ...games.filter((g) => !keys.includes(keyOf(g)))]);
    if (cloud) {
      const result = await Promise.allSettled(
        reviewed.map((g) => cloud.saveGame(g)),
      );
      if (result.some((x) => x.status === "rejected"))
        fail("Some games did not sync. Reopen ChessLab to retry.");
    }
    save({
      source,
      user: player,
      settings,
      keys,
      signature,
      course,
      previousDNA,
      analyzed: date,
      date,
      plan,
      shown: rememberPlan(same ? saved.shown : {}, plan, stats, date),
      memory,
      done: same && saved.date === date ? saved.done : [],
      history: same ? saved.history || {} : {},
      cycle: same ? saved.cycle : null,
      commitment: (same && saved.commitment) || null,
    });
    speedTo("All");
    range(0);
    select("Overview");
    edit(false);
    onReportReady?.();
    view("Guide");
    step(0);
    finish(null);
    wait(false);
    window.scrollTo(0, 0);
  }

  const [speed, speedTo] = state(restore?.speed || "All"),
    [days, range] = state(restore?.days || 0);
  useEffect(() => {
    if (reportReturn && saved)
      reportReturn.current = {
        user: saved.user,
        source: saved.source,
        latest: saved.keys[0],
        tab,
        speed,
        days,
      };
  }, [tab, speed, days, saved, reportReturn]);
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
    if (source === "PGN" && !archive) {
      edit(true);
      fail("Choose a PGN file first.");
      return;
    }
    if (source !== "PGN" && !/^[a-zA-Z0-9_-]{1,100}$/.test(player)) {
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
      const gamesFound =
        source === "PGN"
          ? await readPlayerGames(archive, player, signal)
          : await collect(source, player, signal);
      if (signal.aborted) return;
      const counts = new Map();
      for (const g of gamesFound) {
        const key = pace(g.h.TimeControl);
        counts.set(key, (counts.get(key) || 0) + 1);
      }
      prepare(gamesFound);
      pick([...counts].sort((a, b) => b[1] - a[1])[0][0]);
      const same =
        saved?.source === source &&
        saved.user.toLowerCase() === player.toLowerCase();
      prioritize(same ? saved.settings?.focus || [] : []);
      budget(same ? saved.settings?.minutes || 20 : 20);
      aim(0);
      step(1);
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
  const settings = saved?.settings || { minutes: 20, focus: [] };
  const done = saved?.date === date ? saved.done : [];
  const candidates = full
    .flatMap((r) => r.turns)
    .filter((t) => t.loss >= 3 && t.m.lan !== t.best.lan);
  const course = saved?.course || {
    start: saved?.analyzed || saved?.date || date,
    results: [],
  };
  const input = features(full, settings, date, saved?.memory, saved?.shown);
  const basePlan = schedule(input);
  const road = curriculum(basePlan.leaks, course, date);
  const groups = useMemo(() => patterns(full), [full]);
  const signature = planKey(full);
  const plan =
    saved?.date === date &&
    saved.plan &&
    saved.signature === signature &&
    saved.keys.length === full.length
      ? saved.plan
      : schedule({ ...input, priority: road.priority });
  // Save what was offered even when no position was attempted.
  useEffect(() => {
    if (
      !full.length ||
      full.length !== saved?.keys.length ||
      session ||
      stage ||
      (saved.date === date && saved.signature === signature && saved.shown)
    )
      return;
    save({
      ...saved,
      course,
      date,
      done,
      plan,
      signature,
      shown: rememberPlan(saved.shown, plan, full, date),
    });
  }, [date, signature, saved?.date, session, stage]);
  const [page, set] = state(dashboard ? 0 : 1);
  const [assessment, assess] = state(null);
  function test(list, subject) {
    train({ list, subject, assessment: true });
    window.scrollTo(0, 0);
  }
  function finishTest(clean) {
    const score = {
      date,
      subject: session.subject,
      clean,
      count: session.list.length,
    };
    const next = { ...course, results: [...road.results, score] };
    // Keep today's checklist stable. Apply the new emphasis at the next rollover.
    save({ ...saved, course: next, date, done, signature, plan });
    assess({ ...score, next: curriculum(basePlan.leaks, next, date).priority });
    train(null);
    window.scrollTo(0, 0);
  }
  if (assessment)
    return (
      <main className="rp guided">
        <div className="steps growthPanel">
          <small>
            WEEK {road.index}　 /　 {assessment.subject}
          </small>
          <h1>
            {assessment.clean} / {assessment.count} clean
          </h1>
          <p>
            {assessment.clean / assessment.count >= 0.8
              ? "You met the target."
              : "Practice the positions you needed help with."}{" "}
            {assessment.next
              ? "Tomorrow’s plan will prioritize " +
                assessment.next.toLowerCase() +
                "."
              : "You finished the four-week program."}
          </p>
          <button className="gold" onClick={() => assess(null)}>
            Back to training
          </button>
        </div>
      </main>
    );
  const tasks = plan.groups
    .map((g) => ({
      ...g,
      drills: g.indices.map((i) => candidates[i]).filter(Boolean),
    }))
    .filter((g) => g.drills.length);
  const total = 1 + tasks.reduce((sum, t) => sum + t.drills.length, 0);
  const completed =
    Number(done.includes("lesson")) +
    tasks.flatMap((t) => t.drills).filter((t) => done.includes(practiceKey(t)))
      .length;
  function mark(t, clean) {
    const id = t ? practiceKey(t) : "lesson";
    if (done.includes(id)) return;
    markTrainingDay?.();
    if (!saved) return;
    const memory = { ...saved.memory };
    if (t)
      memory[id] = {
        ...recordAttempt(memory[id], date, clean),
        first: memory[id]?.first || memory[id]?.last || date,
      };
    const history = { ...saved.history };
    const last = history[date] || { attempts: 0, clean: 0 };
    history[date] = {
      attempts: last.attempts + Number(!!t),
      clean: last.clean + Number(!!t && clean),
      complete:
        completed +
          Number(
            !t ||
              tasks.some((k) => k.drills.some((d) => practiceKey(d) === id)),
          ) >=
        total,
    };
    save({
      ...saved,
      signature,
      course,
      plan,
      date,
      done: [...done, id],
      memory: Object.fromEntries(
        Object.entries(memory)
          .sort((a, b) => b[1].last.localeCompare(a[1].last))
          .slice(0, 500),
      ),
      history,
    });
  }
  function start(list, subject) {
    if (list.length) {
      train({ list, subject });
      window.scrollTo(0, 0);
    }
  }
  if (session?.transfer)
    return (
      <PuzzleLab
        {...{ Board, opt, scoped, notify, markTrainingDay }}
        transfer={session.transfer}
        home={() => {
          train(null);
          window.scrollTo(0, 0);
        }}
      />
    );
  if (session)
    return (
      <Practice
        {...{ session, Board, opt, mark, done, open, finishTest }}
        close={() => train(null)}
      />
    );
  if (stage)
    return (
      <Setup
        {...{
          stage,
          step,
          choice,
          pick,
          focus,
          prioritize,
          minutes,
          budget,
          goal,
          aim,
          progress,
          status,
          source,
          user,
          speeds,
          batch,
          ratingOf,
          base,
          rating,
          picked,
          cancel,
          confirm,
          finished,
          complete: () =>
            complete().catch((err) => {
              fail(err.message);
              cancel();
            }),
        }}
      />
    );
  const activeTask = tasks.find((group) =>
    group.drills.some((t) => !done.includes(practiceKey(t))),
  );
  const remaining =
    activeTask?.drills.filter((t) => !done.includes(practiceKey(t))) || [];
  const evidenceGroup =
    remaining.length &&
    groups.find((g) =>
      g.items.some((t) => practiceKey(t) === practiceKey(remaining[0])),
    );
  const planProps = {
    activeTask,
    remaining,
    evidenceGroup,
    lesson: dailyLesson(
      tasks[0]?.subject || plan.leaks[0]?.subject,
      dayNumber(date),
    ),
    opt,
    saved,
    save,
    plan,
    settings,
    full,
    tasks,
    done,
    total,
    completed,
    mark,
    start,
    view,
    date,
  };
  if (dashboard && !full.length) return children;
  if (dashboard || mode === "DNA") {
    const profile = JSON.stringify([
      saved.source,
      saved.user.toLowerCase(),
      settings.speed,
    ]);
    const topics = testTopics(groups);
    const bank = readBook(scoped("puzzleBook1"));
    const resume =
      bank.transfer?.profile === profile &&
      bank.transfer.index < bank.transfer.ids.length;
    const checks = (bank.testLog || []).filter((x) => x.profile === profile);
    const content = (
      <>
        <Growth
          blind={
            resume || topics.length
              ? {
                  checks,
                  resume,
                  start: () => {
                    train({ transfer: { profile, topics } });
                    window.scrollTo(0, 0);
                  },
                }
              : null
          }
          page={page}
          set={set}
          {...planProps}
          {...{
            Board,
            road,
            test,
            groups,
            showCoach,
            showReport,
            dashboard,
            open,
            reportError: error,
          }}
          restart={() =>
            save({
              ...saved,
              course: { start: date, results: [] },
              lastCourse: course,
            })
          }
        />
        {!dashboard && (
          <button onClick={() => view("Report")}>Back to report</button>
        )}
      </>
    );
    return dashboard ? content : <main className="growthMain">{content}</main>;
  }
  if (studio)
    return (
      <SuperCoach
        {...planProps}
        {...{
          games,
          book,
          Board,
          scoped,
          showReport,
          error,
          puzzles,
          open,
          trainOpening,
          previousStudio,
          rememberStudio,
        }}
        libraryModes={libraryModes}
        daily={<TaskList {...planProps} />}
      />
    );
  if (full.length && mode === "Weekly")
    return (
      <main className="rp loaded">
        <div className="rpRow">
          <h1>Progress</h1>
          <button onClick={() => view("Report")}>← Back to report</button>
        </div>
        <Progress
          rows={full}
          {...{ games, book, saved, date, start, open }}
          showReport={() => view("Report")}
        />
      </main>
    );
  if (full.length && mode !== "Report")
    return <Guide {...planProps} mode={mode} />;
  return (
    <main className={"rp " + (full.length ? "loaded" : "empty")}>
      <div className="rpTop">
        <div>
          <small className="reportLabel">
            <ChartNoAxesColumn /> Player report
          </small>
          {saved && (
            <button
              aria-label="Change player"
              className="plain"
              onClick={() => edit(!editing)}
            >
              <Pencil size={16} />
            </button>
          )}
          <h1 className="reportTitle">
            {saved && (
              <span className="initialMark">{saved.user[0].toUpperCase()}</span>
            )}
            {saved?.user || "Turn your games into better decisions."}
          </h1>
          <span>
            {saved
              ? saved.source +
                " · " +
                full.length +
                (full.length === 1 ? " game · " : " games · ") +
                (saved.analyzed
                  ? "Updated " + saved.analyzed
                  : "Saved on this device") +
                (full[0]?.rating
                  ? " · " + full[0].pace + " " + full[0].rating
                  : "")
              : "Find the mistakes you keep making. Play those positions again with feedback from Stockfish."}
          </span>
        </div>
        {saved && !editing ? (
          <div className="rpSwitch">
            <details className="reportMenu">
              <summary>Progress & goals</summary>
              <div>
                <button onClick={() => view("Weekly")}>Weekly review</button>
                {["Player DNA", "Mistake patterns", "Roadmap"].map(
                  (title, i) => (
                    <button
                      key={title}
                      onClick={() => {
                        set(i + 1);
                        view("DNA");
                      }}
                    >
                      {title}
                    </button>
                  ),
                )}
                <button onClick={() => view("Guide")}>My priorities</button>
              </div>
            </details>
            <button
              onClick={source === "PGN" ? () => edit(true) : run}
              disabled={busy}
            >
              <RefreshCw /> Update report
            </button>
          </div>
        ) : (
          <form onSubmit={run}>
            {!saved && (
              <div className="providerTabs">
                {["Chess.com", "Lichess.org", "PGN"].map((k) => (
                  <button
                    type="button"
                    key={k}
                    disabled={busy}
                    aria-pressed={source === k}
                    onClick={() => {
                      provider(k);
                      name(handles[k]?.name || "");
                      fail("");
                      setArchive(null);
                    }}
                  >
                    {k === "PGN" ? "Upload PGN" : k}
                  </button>
                ))}
              </div>
            )}
            <select
              hidden={!saved}
              aria-label="Game provider"
              disabled={busy}
              value={source}
              onChange={(e) => {
                fail("");
                setArchive(null);
                provider(e.target.value);
                name(handles[e.target.value]?.name || "");
              }}
            >
              <option>Chess.com</option>
              <option>Lichess.org</option>
              <option value="PGN">PGN file</option>
            </select>
            {source === "PGN" ? (
              <>
                <label className="pgnPicker">
                  Choose PGN file
                  <input
                    type="file"
                    accept=".pgn,.txt"
                    disabled={busy}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      fail("");
                      setArchive(null);
                      name("");
                      if (file.size > 5000000)
                        return fail("Choose a PGN under 5 MB.");
                      wait(true);
                      const reader = new AbortController();
                      controller.current = reader;
                      message("Reading game headers…");
                      try {
                        const text = await file.text();
                        if (reader.signal.aborted) return;
                        const data = pgnArchive(text);
                        setArchive({ ...data, filename: file.name });
                        name(
                          data.players.find(([n]) => n === saved?.user)?.[0] ||
                            data.players[0][0],
                        );
                      } catch (err) {
                        fail(err.message);
                      } finally {
                        wait(false);
                        e.target.value = "";
                      }
                    }}
                  />
                </label>
                {archive && (
                  <>
                    <small className="pgnCaption">
                      {archive.filename} · Choose your name. Up to 20 recent
                      games.
                    </small>
                    <select
                      aria-label="Your name in the PGN"
                      disabled={busy}
                      value={user}
                      onChange={(e) => name(e.target.value)}
                    >
                      {archive.players.map(([n, count]) => (
                        <option key={n} value={n}>
                          {n} ({count})
                        </option>
                      ))}
                    </select>
                  </>
                )}
              </>
            ) : (
              <input
                required
                aria-label="Chess username"
                disabled={busy}
                value={user}
                onChange={(e) => name(e.target.value)}
                placeholder="Username"
              />
            )}
            {busy ? (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  controller.current?.abort();
                }}
              >
                Cancel
              </button>
            ) : (
              <button className="gold" disabled={source === "PGN" && !archive}>
                {saved ? (
                  <>
                    <RefreshCw /> Update report
                  </>
                ) : (
                  <>
                    Analyze my games <ArrowRight />
                  </>
                )}
              </button>
            )}
            {!saved && <small>Free · No sign-up · Saved in this browser</small>}
          </form>
        )}
      </div>
      {busy && (
        <div role="status" className="rpBox">
          <progress aria-label="Analyzing games" /> {status} · Keep this tab
          open
          <div className="loadingLines" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {saved && full.length !== saved.keys.length && (
        <p role="alert">
          Some saved reviews are missing. Update the report to restore them.
        </p>
      )}
      {!full.length ? (
        <>
          <Demo {...{ Board, opt, book }} />
        </>
      ) : (
        <>
          <select
            className="mobileCategories"
            aria-label="Report section"
            value={tab}
            onChange={(e) => select(e.target.value)}
          >
            {tabs.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <nav className="rpTabs" aria-label="Report sections">
            {tabs.map((k) => (
              <button
                key={k}
                aria-current={k === tab ? "page" : undefined}
                className={k === tab ? "selected" : ""}
                onClick={() => {
                  select(k);
                  window.scrollTo(0, 0);
                }}
              >
                <SymbolArt name={k} />
                {k}
              </button>
            ))}
          </nav>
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
            {tab === "Openings" && (
              <>
                <button onClick={() => trainOpening()}>Opening trainer</button>
                <button onClick={showRepertoire}>
                  <BookOpen />
                  My repertoire
                </button>
              </>
            )}
          </div>
          {rows.length > 0 && rows.length < 5 && (
            <small className="sampleWarning">
              Small sample · Patterns may change as you add games.
            </small>
          )}
          {tab === "Overview" && rows.length > 0 && (
            <ReportFocus
              {...{
                tasks,
                done,
                completed,
                total,
                view,
                start,
                Board,
                opt,
                lesson: planProps.lesson,
                rows,
                open,
              }}
            />
          )}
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
              {...{ rows, tab, Board, opt, open, start }}
            />
          )}
          <details className="planFold">
            <summary>
              Daily plan · {completed}/{total} complete
            </summary>
            <TaskList {...planProps} />
          </details>
        </>
      )}
    </main>
  );
}
function ReportFocus({
  rows,
  open,
  tasks,
  done,
  completed,
  total,
  view,
  start,
  Board,
  opt,
  lesson,
}) {
  const pending = (t) => !done.includes(practiceKey(t));
  const group = tasks.find((task) => task.drills.some(pending));
  const issue = patterns(rows)[0];
  const positions = issue
    ? [...new Map(issue.items.map((t) => [practiceKey(t), t])).values()]
    : [];
  const next = positions[0];
  const complete = completed === total;
  const side = next?.m.color === "w" ? "White" : "Black";

  return (
    <section className="reportFocus">
      <div className="focusCopy">
        <small>
          <Target />{" "}
          {next
            ? "Top priority · " + issue.subject
            : complete
              ? "Daily plan complete"
              : "Today’s lesson"}
        </small>
        <h2>
          {next ? issue.title : complete ? "You’re all caught up." : lesson[0]}
        </h2>
        <p>
          {next ? (
            <>
              {issue.items.length} occurrences across{" "}
              {new Set(issue.items.map((t) => t.g)).size} of {rows.length}{" "}
              games. {issue.tip}
            </>
          ) : complete ? (
            "Review your results below or update your report after your next game."
          ) : (
            "Read your lesson and try the idea in your next game."
          )}
        </p>
        <div className="focusActions">
          {next && (
            <button
              className="gold"
              onClick={() => start(positions, issue.subject)}
            >
              Practice {positions.length}{" "}
              {positions.length === 1 ? "position" : "positions"} <ArrowRight />
            </button>
          )}
          {next && (
            <button onClick={() => open(next.g, next.i, "review")}>
              Review move
            </button>
          )}
          <button
            className={next ? "plain" : "gold"}
            onClick={() => view("Plan")}
          >
            Today’s plan{" "}
            <span>
              {completed}/{total}
            </span>
          </button>
        </div>
      </div>
      {next && (
        <div className="focusBoard" aria-hidden="true">
          <Board small opt={opt} flip={side === "Black"} fen={next.m.before} />
        </div>
      )}
    </section>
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
  const metrics = skillScores(rows).map((n, i) =>
    n == null ? "—" : i === 4 ? n.toFixed(1) : Math.round(n) + "%",
  );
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
          <h2>Performance</h2>
          <div className="rpSwitch">
            {["elo", "rating"]
              .filter((k) => rows.some((r) => Number.isFinite(r[k])))
              .map((k) => (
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
        <div className="performanceSplit">
          <div className="gameResults">
            <small>Game results</small>
            <div className="resultStrip">
              {[wins, draws, rows.length - wins - draws].map((n, i) => (
                <i key={i} style={{ flex: n }} />
              ))}
            </div>
            <div>
              {wins} won · {draws} drawn · {rows.length - wins - draws} lost
            </div>
          </div>
          <div className="rpFacts">
            <div>
              Win rate<b>{pct(wins, rows.length)}</b>
            </div>
            <div>
              Accuracy<b>{acc}</b>
            </div>
            {rating > 0 && (
              <div>
                Rating<b>{rating}</b>
              </div>
            )}
          </div>
          {points.length > 0 && (
            <div className="rpChart">
              <small>
                {metric === "elo" ? "Estimated Elo" : "Rating"} trend
              </small>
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
                      <path
                        key={y}
                        stroke="var(--edge)"
                        d={"M0 " + y + "h400"}
                      />
                    ))}
                    <polygon
                      points={"5,160 " + path + " 395,160"}
                      fill="url(#goldArea)"
                    />
                    <polyline
                      pathLength="1"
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
          )}
        </div>
        <div className="rpRow">
          <span>
            {metric === "elo" && points.length > 0
              ? "Elo estimates use games with 16+ plies. "
              : "Results for the selected games. "}
            {new Set(rows.map((r) => r.pace)).size > 1 ? "Mixed speeds." : ""}
          </span>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(
                  "ChessLab · " +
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
              <button
                key={k}
                onClick={() => {
                  select(k);
                  window.scrollTo(0, 0);
                }}
              >
                <b>{metrics[i]}</b>
                <i>
                  <em style={{ height: (parseFloat(metrics[i]) || 0) + "%" }} />
                </i>
                {
                  [
                    "Safe moves",
                    "Tactics found",
                    "Leads converted",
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
function Collection({ rows, tab, Board, opt, open, start }) {
  const [filter, set] = state({}),
    [page, next] = state(0),
    [picked, pick] = state(null);
  const turns = rows.flatMap((r) => r.turns),
    all = turns.filter((t) =>
      tab === "Endgames" ? t.phase === "Endgame" : t.tags.includes(tab),
    ),
    wins = rows.filter((r) => r.winning);
  const found = all.filter((t) => t.type && t.found).length,
    total = all.filter((t) => t.type).length;
  const details = {
    Endgames: all.length
      ? all.length +
        " endgame decisions · " +
        avg(all.map((t) => t.acc)) +
        " accuracy"
      : "No endgame decisions in this selection. Try a longer period.",
    Blunders:
      all.length +
      " blunders in " +
      rows.length +
      " games. Look for the reply you overlooked.",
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
      " games where you had a clear advantage.",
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
  const visible = filtered.slice(page, page + 3);
  const t =
    visible.find((x) => x.g === picked?.g && x.i === picked?.i) || visible[0];
  return (
    <section className="rpBox collection">
      <h2>
        <SymbolArt name={tab} /> {tab} collection
      </h2>
      {(all.length > 0 || tab === "Openings") && (
        <Insight {...{ rows, tab, all, start, Board, opt }} />
      )}
      <p>{details[tab]}</p>
      {tab === "Tactics" && (
        <div className="rpSwitch segments">
          {["Found", "Missed", "Allowed"].map((k, i) => (
            <button
              key={k}
              className={filter.Status === k ? "selected" : ""}
              onClick={() => {
                set({ Status: filter.Status === k ? "" : k });
                next(0);
              }}
            >
              {k}{" "}
              {[found, total - found, all.filter((t) => t.allowed).length][i]}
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
      {filtered.length > 0 && (
        <div className="positionDesk">
          <div className="positionList">
            {visible.map((entry, i) => (
              <button
                key={i}
                aria-pressed={entry === t}
                onClick={() => pick(entry)}
              >
                <span>{page + i + 1}</span>
                <div>
                  <b>
                    {Math.floor(entry.i / 2) + 1}
                    {entry.m.color === "w" ? ". " : "… "}
                    {entry.m.san} · {entry.grade}
                  </b>
                  <small>
                    {entry.g.h.White} vs {entry.g.h.Black}
                  </small>
                </div>
                <ChevronRight />
              </button>
            ))}
          </div>
          <Board small opt={opt} fen={t.m.before} flip={t.m.color === "b"} />
          <div className="positionNotes">
            <small>{t.m.color === "w" ? "White" : "Black"} to move</small>
            <h3>
              {Math.floor(t.i / 2) + 1}
              {t.m.color === "w" ? ". " : "… "}
              {t.m.san} <Badge grade={t.grade} />{" "}
              {t.grade === "Theoretical" ? "Book" : t.grade}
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
            {t.best.san !== t.m.san && (
              <details key={t.i + t.m.before}>
                <summary>See engine choice</summary>
                <p>
                  {t.best.san} · {coachingPoint(t.m, t.best, t.reply)}
                </p>
              </details>
            )}
            <button className="gold" onClick={() => start([t], tab)}>
              Retry position
            </button>
            <button onClick={() => open(t.g, t.i, "review")}>
              Review move <ArrowRight />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

const tint = ["#20c798", "#ef7068", "#b898ff", "#f7a835", "#edbf3b", "#77a3ee"];
function SymbolArt({ name }) {
  const i = ["Overview", ...subjects].indexOf(name);
  const Icon = icons[i] || ChessKnight;
  return (
    <span aria-hidden className="reportIcon" style={{ color: tint[i] }}>
      <Icon />
    </span>
  );
}
function Coach({ children }) {
  return (
    <div className="voice">
      <svg viewBox="0 0 96 100" aria-hidden>
        <path fill="#45364f" d="M8 96Q8 60 48 61T88 96Z" />
        <path fill="#fff1d5" d="M28 62L48 93L69 62Z" />
        <path fill="#ffb627" d="M41 70H55L50 77L53 86L48 93L43 86L46 77Z" />
        <path
          fill="#de8c29"
          d="M7 9L29 17Q48 10 67 17L89 9L85 49Q81 71 48 73Q15 71 11 49Z"
        />
        <path fill="#ffda86" d="M9 15Q48 39 87 15Q76 61 48 70Q20 61 9 15" />
        {[30, 66].map((x) => (
          <g key={x}>
            <circle
              cx={x}
              cy="40"
              r="17"
              fill="#fff5d8"
              stroke="#322833"
              strokeWidth="5"
            />
            <circle cx={x} cy="41" r="7" fill="#312839" />
            <circle cx={x + 2} cy="38" r="2.5" fill="white" />
          </g>
        ))}
        <path fill="#9b421e" d="M41 52L48 46L55 52L48 61Z" />
        <path
          d="M9 14L43 28M87 14L53 28"
          stroke="#312839"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </svg>
      <div>{children}</div>
    </div>
  );
}
function Setup({
  stage,
  step,
  choice,
  pick,
  focus,
  prioritize,
  minutes,
  budget,
  goal,
  aim,
  progress,
  status,
  source,
  user,
  speeds,
  batch,
  ratingOf,
  base,
  rating,
  picked,
  cancel,
  confirm,
  finished,
  complete,
}) {
  const prompt = [
    "",
    source === "PGN"
      ? "Is this you? Choose which games to analyze."
      : "Is this your account? I picked the time control you play most in this sample.",
    "What gets in your way during a game?",
    "How much time can you practice each day?",
    "Which rating would you like to work toward?",
    "I’m checking your decisions against Stockfish.",
    "Preparing your first session…",
  ][stage];
  const choices =
    stage === 3 ? [10, 20, 35] : [base + 50, base + 150, base + 300];
  return (
    <main className="rp guided">
      <div
        className="ribbon"
        style={{
          width:
            (stage === 1 ? 5 : stage === 6 ? 100 : 10 + progress * 0.9) + "%",
        }}
      />
      {stage > 1 && (
        <div className="runStatus">
          {status} · {progress}%
        </div>
      )}
      <div className="steps" key={stage}>
        <small className="setupLabel">
          {
            [
              "",
              "Choose your games",
              "Training focus",
              "Daily routine",
              "Rating goal",
              "Analysis",
              "Report ready",
            ][stage]
          }
        </small>
        <Coach>{prompt}</Coach>
        {stage === 1 ? (
          <div className="identity">
            <div className="playerSeal">{user[0]?.toUpperCase()}</div>
            <small>{source}</small>
            <h1>{user}</h1>
            <div className="rpSwitch">
              {[...speeds, ...(speeds.length > 1 ? ["All"] : [])].map((s) => (
                <button
                  key={s}
                  className={choice === s ? "selected" : ""}
                  onClick={() => pick(s)}
                >
                  {s !== "All" &&
                    (ratingOf(batch.find((g) => pace(g.h.TimeControl) === s)) ||
                      "")}{" "}
                  {s}
                </button>
              ))}
            </div>
            <p>
              {picked.length} of {batch.length} recent games
            </p>
          </div>
        ) : stage === 2 ? (
          <>
            <div className="concerns">
              {subjects.map((k, i) => (
                <button
                  key={k}
                  aria-pressed={focus.includes(k)}
                  disabled={!focus.includes(k) && focus.length === 2}
                  className={focus.includes(k) ? "selected" : ""}
                  onClick={() =>
                    prioritize(
                      focus.includes(k)
                        ? focus.filter((x) => x !== k)
                        : [...focus, k],
                    )
                  }
                >
                  <SymbolArt name={k} />
                  <b>{k}</b>
                  <span>
                    {
                      [
                        "I overlook threats.",
                        "I miss forcing moves.",
                        "I let winning positions slip.",
                        "I rush under pressure.",
                        "I get lost early.",
                        "I struggle to find a plan.",
                      ][i]
                    }
                  </span>
                  <i>{focus.includes(k) ? "✓" : ""}</i>
                </button>
              ))}
            </div>
            <p>Pick up to two. I’ll check them against your games.</p>
          </>
        ) : stage === 3 || stage === 4 ? (
          <div className="options">
            {choices.map((v, i) => (
              <button
                key={v}
                className={
                  (stage === 3 ? minutes : goal || base + 150) === v
                    ? "selected"
                    : ""
                }
                onClick={() => (stage === 3 ? budget(v) : aim(v))}
              >
                <b>
                  {v} {stage === 3 ? "min" : "Elo"}
                </b>
                <span>
                  {
                    (stage === 3
                      ? [
                          "A quick daily review",
                          "A lesson and focused practice",
                          "Longer calculation sessions",
                        ]
                      : ["Next milestone", "A stretch goal", "Long-term goal"])[
                      i
                    ]
                  }
                </span>
                <i />
              </button>
            ))}
            {stage === 4 && (
              <p>
                {rating
                  ? "Latest game rating · " + rating
                  : "Suggested targets for unrated games"}
              </p>
            )}
          </div>
        ) : (
          <div className="waitBox">
            <h2>{finished ? "Your games are ready" : status}</h2>
            <progress value={progress} max="100" />
            <p>
              {minutes} minutes a day ·{" "}
              {focus.join(" + ") || "Priorities from your games"}
            </p>
          </div>
        )}
        {stage < 6 && (
          <>
            <button
              className="gold big"
              disabled={stage === 5 && !finished}
              onClick={() => {
                if (stage === 1) return confirm();
                if (stage === 4 && !goal) aim(base + 150);
                if (stage === 5 || (stage === 4 && finished)) return complete();
                step(stage + 1);
              }}
            >
              {stage === 1
                ? "Yes, analyze my games"
                : stage === 2 && !focus.length
                  ? "Not sure yet"
                  : stage === 4
                    ? "Show me how"
                    : stage === 5
                      ? finished
                        ? "See my report"
                        : "Analyzing…"
                      : "Next"}
            </button>
            {stage === 2 && (
              <button onClick={() => (finished ? complete() : step(5))}>
                Skip preferences · use defaults
              </button>
            )}
            <button
              className="plain"
              onClick={() => (stage <= 2 ? cancel() : step(stage - 1))}
            >
              {stage === 1
                ? "Use a different username"
                : stage === 2
                  ? "Cancel analysis"
                  : "Back"}
            </button>
          </>
        )}
      </div>
    </main>
  );
}
function Guide(props) {
  const { saved, settings, full, plan, tasks, mode, view, save, date } = props;
  const [expanded, more] = state(false),
    [slider, slide] = state(0);
  const top = plan.leaks[0],
    rating = full.find((r) => r.rating)?.rating;
  const goal = settings.goal || Math.ceil((rating || 900) / 50) * 50 + 150;
  const first = tasks.find((t) => t.subject === top?.subject) || tasks[0];
  const history = Object.entries(saved.history || {}).filter(
    ([d]) => dayNumber(date) - dayNumber(d) < 28,
  );
  const count = history.filter(([, h]) => h.complete).length;
  const attempts = history.reduce((a, [, h]) => a + h.attempts, 0),
    clean = history.reduce((a, [, h]) => a + h.clean, 0);
  return (
    <main className="rp guided">
      <div className="steps wideSteps" key={mode}>
        <button className="plain" onClick={() => view("Report")}>
          ← Full report
        </button>
        {mode === "Guide" ? (
          <>
            <Coach>
              {top ? (
                <>
                  Your biggest training priority is{" "}
                  <b>{top.subject.toLowerCase()}</b>. I found examples in{" "}
                  {top.games} of {full.length} games. {lessons[top.subject][1]}
                </>
              ) : (
                "No major training gaps in this sample. Try another set of games."
              )}
            </Coach>
            <div className="rpRow">
              <div>
                Latest rating · {settings.speed || "All"}
                <h2>{rating || "—"}</h2>
              </div>
              <div>
                Rating goal<h2 className="amber">{goal}</h2>
              </div>
            </div>
            {settings.startRating > 0 && rating && (
              <div className="goalTrack">
                <span
                  style={{
                    width:
                      Math.max(
                        0,
                        Math.min(
                          100,
                          ((rating - settings.startRating) /
                            Math.max(1, goal - settings.startRating)) *
                            100,
                        ),
                      ) + "%",
                  }}
                />
              </div>
            )}
            <div className="coachGraph">
              <small>Where your winning chances slipped away</small>
              <ImpactChart leaks={plan.leaks} count={full.length} />
              {plan.leaks.slice(0, expanded ? 6 : 1).map((l) => (
                <div key={l.subject} className="leak">
                  <SymbolArt name={l.subject} />
                  <div>
                    <b>{l.subject}</b>
                    <span>
                      {l.games} games · {lessons[l.subject][0]}
                    </span>
                  </div>
                  <strong>{l.share}%</strong>
                </div>
              ))}
              {plan.leaks.length > 1 && (
                <button onClick={() => more(!expanded)}>
                  {expanded
                    ? "Show less"
                    : "See " + (plan.leaks.length - 1) + " other areas"}
                </button>
              )}
              <p>
                Share of estimated winning chances lost, capped at 35 points per
                decision. Each mistake counts once.
              </p>
            </div>
            {first && (
              <button
                className="gold big"
                onClick={() => props.start(first.drills, first.subject)}
              >
                Practice these positions <ArrowRight />
              </button>
            )}
            <button className="big" onClick={() => view("Plan")}>
              Build my daily routine
            </button>
          </>
        ) : (
          <>
            <div className="rpRow">
              <small>FOUR-WEEK PRACTICE</small>
              <b>
                {count} days complete · {clean}/{attempts} unaided
              </b>
            </div>
            <div className="paceChart">
              <div className="rpRow">
                <b>Practice minutes</b>
                <span>28-day target · {settings.minutes * 28} min</span>
              </div>
              <svg
                viewBox="0 0 560 128"
                aria-label="Four week target and activity"
              >
                <defs>
                  <linearGradient id="planGold" x2="0" y2="1">
                    <stop stopColor="#ffc127" stopOpacity=".22" />
                    <stop offset="1" stopColor="#ffc127" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d="M8 116 L552 10 V116Z" fill="url(#planGold)" />
                <path d="M8 116L552 10" stroke="#ffc127" strokeWidth="4" />
                <path
                  d="M8 116H552"
                  stroke="#777"
                  strokeWidth="3"
                  strokeDasharray="9 7"
                />
                {[0, 1, 2, 3, 4].map((i) => (
                  <circle
                    key={i}
                    cx={8 + 136 * i}
                    cy={116 - 26.5 * i}
                    r="5"
                    fill="#ffc127"
                  />
                ))}
              </svg>
              <div className="rpRow">
                <span>Start</span>
                {[1, 2, 3, 4].map((i) => (
                  <span key={i}>{settings.minutes * 7 * i} min</span>
                ))}
              </div>
            </div>
            <small>Last 28 days · green means complete</small>
            <div className="days">
              {Array.from({ length: 28 }, (_, i) => {
                const d = new Date();
                d.setDate(d.getDate() + i - 27);
                const key = dayKey(d);
                return (
                  <i
                    title={key}
                    key={i}
                    className={
                      saved.history?.[key]?.complete
                        ? "hit"
                        : saved.history?.[key]
                          ? "part"
                          : ""
                    }
                  />
                );
              })}
            </div>
            <TaskList {...props} />
            {!saved.commitment ? (
              <div className="commit">
                <span>Slide to commit to {settings.minutes} min a day</span>
                <input
                  aria-label="Commit to daily practice"
                  type="range"
                  min="0"
                  max="100"
                  value={slider}
                  onChange={(e) => {
                    slide(+e.target.value);
                    if (+e.target.value >= 98) {
                      celebrate(e.target, props.opt);
                      save({ ...saved, commitment: date });
                    }
                  }}
                />
              </div>
            ) : (
              <b>
                ✓ {settings.minutes} min a day · since {saved.commitment}
              </b>
            )}
            <button className="plain" onClick={() => view("Report")}>
              {saved.commitment ? "Return to report" : "Skip and see my report"}
            </button>
          </>
        )}
      </div>
    </main>
  );
}
function TaskList({
  lesson,
  tasks,
  done,
  total,
  completed,
  mark,
  start,
  settings,
  plan,
  full,
}) {
  const [reading, read] = state(false);
  const subject = tasks[0]?.subject || plan.leaks[0]?.subject || "Blunders";
  return (
    <section className="routine">
      <div className="rpRow">
        <h2>Today’s plan</h2>
        <b>
          {completed} / {total} complete · ~{Math.ceil(plan.seconds / 60)} min
        </b>
      </div>
      <div className="taskRows">
        <button onClick={() => read(!reading)}>
          <i>{done.includes("lesson") ? "✓" : ""}</i>
          <SymbolArt name="Overview" />
          <div>
            <b>Lesson · {lesson[0]}</b>
            <span>{done.includes("lesson") ? "1" : "0"}/1 read · 2 min</span>
          </div>
          <ChevronRight />
        </button>
        {reading && (
          <div className="reading">
            <p>{lesson[1]}</p>
            <p>
              In your next game, pause before moving and name the best reply for
              your opponent.
            </p>
            <button
              className="gold"
              onClick={() => {
                mark(null);
                read(false);
              }}
            >
              Mark lesson read
            </button>
          </div>
        )}
        {tasks.map(({ subject, drills, seconds }) => {
          const cleared = drills.filter((t) =>
            done.includes(practiceKey(t)),
          ).length;
          const item =
            drills.find((t) => !done.includes(practiceKey(t))) || drills[0];
          const tag =
            subject === "Openings"
              ? full.find((r) => r.g === item.g)?.opening.split(":")[0]
              : item.allowed || item.type || item.phase;
          return (
            <button
              key={subject}
              onClick={() =>
                start(
                  cleared === drills.length
                    ? drills
                    : drills.filter((t) => !done.includes(practiceKey(t))),
                  subject,
                )
              }
            >
              <i>{cleared === drills.length ? "✓" : ""}</i>
              <SymbolArt name={subject} />
              <div>
                <b>{lessons[subject][0]}</b>
                <span>
                  {cleared}/{drills.length} reps · {Math.ceil(seconds / 60)}{" "}
                  min　{tag}
                </span>
              </div>
              <ChevronRight />
            </button>
          );
        })}
      </div>
      {!tasks.length && (
        <p>No new positions due. Refresh your report after your next games.</p>
      )}
      {completed === total && (
        <p>Session complete. Return tomorrow for your next review.</p>
      )}
    </section>
  );
}
function Insight({ rows, tab, all, start, Board, opt }) {
  const mistakes = all
    .filter((t) => t.loss >= 3)
    .sort((a, b) => b.loss - a.loss);
  const openings = new Map();
  const measured = rows.filter((r) => r.prepTime !== null);
  const fraction = pct(
    measured.reduce((a, r) => a + r.prepTime, 0),
    measured.reduce((a, r) => a + r.spent, 0),
  );
  for (const row of rows) {
    const family = row.opening.split(":")[0] + " · " + row.side;
    if (!openings.has(family)) openings.set(family, []);
    openings.get(family).push(row);
  }
  const groups = [...openings].sort((a, b) => b[1].length - a[1].length);
  const [show, expand] = state(false);

  const causes = new Map();
  for (const t of mistakes) {
    const k = t.allowed
      ? "Allowed " + t.allowed
      : t.type
        ? "Missed " + t.type
        : t.phase;
    causes.set(k, (causes.get(k) || 0) + 1);
  }
  const common = [...causes].sort((a, b) => b[1] - a[1])[0];
  return (
    <>
      <div className="finding">
        <div>
          <small>Review spots</small>
          <strong>{mistakes.length}</strong>
          <span>across {new Set(mistakes.map((t) => t.g)).size} games</span>
        </div>
        <div>
          <small>COACH’S NOTE</small>
          <h2>
            {tab === "Openings" && measured.length
              ? fraction + " of recorded thinking time went into the opening"
              : common
                ? common[0] + " · " + common[1] + " positions"
                : "No clear misses in this sample"}
          </h2>
          <p>{lessons[tab][1]}</p>
        </div>
      </div>
      {tab === "Openings" && (
        <>
          <div className="repertoire">
            <table>
              <thead>
                <tr>
                  <th>Opening</th>
                  <th>Games</th>
                  <th>W / D / L</th>
                  <th>Accuracy</th>
                  <th title="Your average position at the end of the known opening line">
                    After opening
                  </th>
                  <th>Book depth</th>
                  <th>Study</th>
                </tr>
              </thead>
              <tbody>
                {groups
                  .slice(0, show ? groups.length : 4)
                  .map(([name, group]) => {
                    const reps = mistakes.filter((t) =>
                      group.some((r) => r.g === t.g),
                    );
                    const scores = ["Win", "Draw", "Loss"].map(
                      (k) => group.filter((r) => r.result === k).length,
                    );
                    const exit = mean(
                      group.filter((r) => r.depth).map((r) => r.exit),
                    );
                    const row = group[0];
                    return (
                      <tr key={name}>
                        <td>
                          <div>
                            <div style={{ width: 52, flexShrink: 0 }}>
                              <Board
                                small
                                opt={opt}
                                fen={row.g.fen[row.depth]}
                                flip={row.side === "Black"}
                              />
                            </div>
                            <b>{name}</b>
                          </div>
                        </td>
                        <td>{group.length}</td>
                        <td>
                          <div className="wdl">
                            {scores.map((n, i) => (
                              <i key={i} style={{ flex: n }} />
                            ))}
                          </div>
                          {scores.join(" / ")}
                        </td>
                        <td>
                          {avg(
                            group.flatMap((r) =>
                              r.turns
                                .filter((t) => t.tags.includes("Openings"))
                                .map((t) => t.acc),
                            ),
                          )}
                        </td>
                        <td>{openingStanding(exit)}</td>
                        <td>{avg(group.map((r) => r.depth))} ply</td>
                        <td>
                          <button
                            disabled={!reps.length}
                            onClick={() => start(reps, tab)}
                          >
                            {reps.length} ↗
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
          {groups.length > 4 && (
            <button onClick={() => expand(!show)}>
              {show ? "Show less" : "All " + groups.length + " lines"}
            </button>
          )}
          <p>
            Average book depth <b>{avg(rows.map((r) => r.depth))} ply</b> ·{" "}
            {groups[0][0]} accounts for{" "}
            <b>{pct(groups[0][1].length, rows.length)}</b> of your games.
          </p>
        </>
      )}
      {mistakes.length > 0 && (
        <button
          className="practiceGroup"
          onClick={() =>
            start(
              [...new Map(mistakes.map((t) => [practiceKey(t), t])).values()],
              tab,
            )
          }
        >
          Practice these positions <ArrowRight />
        </button>
      )}
    </>
  );
}
function Practice({
  session,
  Board,
  opt,
  close,
  mark,
  done,
  open,
  finishTest,
}) {
  const exam = session.assessment;
  const correct = useRef(new Set());
  const reviewed = useRef(new Set());
  const [recap, showRecap] = state(false);
  function credit(t, clean) {
    if (!reviewed.current.has(idx) && clean) correct.current.add(idx);
    reviewed.current.add(idx);
    if (!exam) mark(t, clean);
  }

  const { list, subject } = session;
  const [idx, choose] = state(
    Math.max(
      0,
      exam ? 0 : list.findIndex((t) => !done.includes(practiceKey(t))),
    ),
  );
  const helped = useRef(new Set());
  const position = useRef(null);
  const [ply, setPly] = state(0),
    [assisted, assist] = state(false),
    [hint, reveal] = state(0),
    [message, say] = state(""),
    [solved, solve] = state(false),
    [review, compare] = state(false);
  const t = list[idx],
    g = t.g;
  const sequence = line(
    t.m.before,
    g.data[t.i].pv.slice(0, subject === "Openings" ? 5 : 3),
  );
  const target = sequence[ply],
    flip = t.m.color === "b";

  const gameLine = line(t.m.after, g.data[t.i + 1].pv.slice(0, 3));
  const [beforeReply, rewind] = state(false);
  const previous =
    !exam && !solved && !ply && t.i > 0 ? g.moves[t.i - 1] : null;
  const preview = beforeReply && previous;
  const [reviewStep, seek] = state(0);
  const frames = review ? [t.m, ...gameLine] : sequence;
  const current = frames[reviewStep - 1];
  function reset(i) {
    rewind(false);
    accept(null);
    choose(i);
    setPly(0);
    assist(helped.current.has(i));
    reveal(0);
    say("");
    solve(false);
    compare(false);
    seek(0);
  }
  const [checking, check] = state(false);
  const [accepted, accept] = state(null);
  async function play(u) {
    if (solved || checking) return;
    const attempted = new Chess(target.before).move(u);
    if (attempted.lan !== target.lan) {
      check(true);
      say("Checking your move with Stockfish…");
      const result = await checkMove(attempted);
      check(false);
      if (result.ok === null) return say(result.message);
      if (result.ok) {
        accept(attempted);
        solve(true);
        credit(t, !assisted);
        celebrate(position.current, opt);
        say(result.message);
        return;
      }
      helped.current.add(idx);
      assist(true);
      say(result.message + " Try another move.");
      return;
    }
    if (sequence[ply + 2] && !attempted.san.endsWith("#")) {
      setPly(ply + 2);
      reveal(0);
      say(
        "Good. " +
          target.san +
          " was met with " +
          sequence[ply + 1].san +
          ". What comes next?",
      );
      return;
    }
    celebrate(position.current, opt);
    solve(true);
    seek(1);
    credit(t, !assisted);
    say(
      assisted
        ? exam
          ? "Solved with help."
          : "Solved with help. We’ll revisit this after a break."
        : "Correct! You found the line.",
    );
  }
  const nextUnplayed = list.findIndex(
    (_, j) => j > idx && !reviewed.current.has(j),
  );
  if (recap) {
    const skipped = list.findIndex((_, j) => !reviewed.current.has(j));
    const retry = [...reviewed.current].find((j) => !correct.current.has(j));
    const count = reviewed.current.size;
    return (
      <main className="rp guided">
        <section className="steps recap">
          <small>{subject}　 /　 SESSION RECAP</small>
          <h2>
            {count === 1 ? "One position solved" : count + " positions solved"}
          </h2>
          <div className="reps" aria-hidden="true">
            {list.map((_, j) => (
              <i
                key={j}
                className={
                  correct.current.has(j)
                    ? "clean"
                    : reviewed.current.has(j)
                      ? "helped"
                      : ""
                }
              />
            ))}
          </div>
          <p>
            {correct.current.size} first try · {count - correct.current.size}{" "}
            with help · {list.length - count} unplayed
          </p>
          <h3>In your next game</h3>
          <p>{lessons[subject]?.[1] || lessons.Blunders[1]}</p>
          <button className="gold" onClick={close}>
            Back to training <ArrowRight />
          </button>
          {skipped >= 0 && (
            <button
              onClick={() => {
                showRecap(false);
                reset(skipped);
              }}
            >
              Resume unplayed positions
            </button>
          )}
          {retry != null && (
            <button
              className="plain"
              onClick={() => {
                showRecap(false);
                reset(retry);
              }}
            >
              Retry this position
            </button>
          )}
        </section>
      </main>
    );
  }
  const fen =
    accepted?.after || (solved ? current?.after || t.m.before : target.before);
  return (
    <main className="rp guided">
      <div
        className="ribbon"
        style={{ width: (100 * (idx + Number(solved))) / list.length + "%" }}
      />
      <div className="practicePane">
        <div className="rpRow">
          <button disabled={checking} onClick={close}>
            ← Back
          </button>
          <b>
            {exam ? "Assessment" : subject} · {idx + 1} / {list.length}
          </b>
          {!exam && (
            <button onClick={() => open(g, t.i, "review")}>Full game</button>
          )}
        </div>
        <div className="position" ref={position}>
          <div className="rpRow">
            <b>
              {preview
                ? "Before " + previous.san
                : solved
                  ? "Review"
                  : (flip ? "Black" : "White") + " to move"}
            </b>
            {previous && (
              <button
                className="contextToggle"
                disabled={checking}
                aria-pressed={!!preview}
                onClick={() => rewind(!beforeReply)}
              >
                {preview ? "Replay " + previous.san : "Before " + previous.san}
              </button>
            )}
          </div>
          <Board
            key={idx + "-" + ply}
            {...{ opt, flip }}
            fen={preview ? previous.before : fen}
            play={preview || solved || checking ? undefined : play}
            move={
              preview
                ? undefined
                : accepted || (solved ? current : sequence[ply - 1] || previous)
            }
            arrows={
              preview
                ? [[previous.lan, "#669aff"]]
                : !solved && hint === 2
                  ? [[target.lan, "#23bf8d"]]
                  : []
            }
          />
        </div>
        <Coach>
          <div role="status">
            {preview
              ? "What changes after " +
                previous.san +
                "? Check which pieces are now attacked or undefended."
              : message ||
                (exam ? (
                  "Find the best continuation."
                ) : (
                  <>
                    {t.allowed
                      ? threat(t)
                      : t.type
                        ? "Look for a " + t.type.toLowerCase() + "."
                        : lessons[subject][0] + "."}{" "}
                  </>
                ))}
          </div>
          {!preview && !solved && hint > 0 && (
            <p>
              {hint === 1
                ? "Start with the piece on " + target.from + "."
                : "Play " + target.san + ". " + explain(target)}
            </p>
          )}
          {solved && (
            <>
              <p className="wrong">
                Your move {t.m.san} {t.reply ? "allowed " + t.reply.san : ""}.{" "}
                {t.reply && responseNote(t.reply)}
              </p>
              <p className="right">
                Better move · {t.best.san}.{" "}
                {coachingPoint(t.m, t.best, t.reply)}
              </p>
            </>
          )}
        </Coach>
        {!solved ? (
          <div className="rpRow">
            <button
              disabled={!!preview || checking || hint === 2}
              onClick={() => {
                helped.current.add(idx);
                assist(true);
                reveal(hint + 1);
              }}
            >
              {hint ? "Show move" : "Hint"}
            </button>
            {!exam && list.length > 1 && (
              <button
                disabled={checking}
                onClick={() => {
                  if (nextUnplayed < 0) showRecap(true);
                  else reset(nextUnplayed);
                }}
              >
                Skip
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="rpSwitch">
              {["Best line", "Game move"].map((name, i) => (
                <button
                  key={name}
                  className={review === !!i ? "selected" : ""}
                  onClick={() => {
                    accept(null);
                    compare(!!i);
                    seek(1);
                  }}
                >
                  {name}
                </button>
              ))}
              <button
                onClick={() => {
                  accept(null);
                  seek(0);
                }}
              >
                Start
              </button>
              {frames.map((m, i) => (
                <button
                  key={i}
                  className={reviewStep === i + 1 ? "selected" : ""}
                  onClick={() => {
                    accept(null);
                    seek(i + 1);
                  }}
                >
                  {m.san}
                </button>
              ))}
            </div>
            <button
              className="gold big"
              onClick={() =>
                nextUnplayed >= 0
                  ? reset(nextUnplayed)
                  : exam
                    ? finishTest(correct.current.size)
                    : showRecap(true)
              }
            >
              {nextUnplayed >= 0
                ? "Next position"
                : exam
                  ? "See results"
                  : "Finish practice"}{" "}
              <ArrowRight />
            </button>
          </>
        )}
      </div>
    </main>
  );
}
function ImpactChart({ leaks, count }) {
  if (!leaks[0]?.series) return null;
  const total = leaks.reduce((n, l) => n + l.impact, 0);
  const points = Array(count + 1).fill(0);
  const coords = (arr) =>
    arr
      .map((y, i) => [6 + (590 * i) / count, 155 - (y * 141) / total].join(","))
      .join(" ");
  return (
    <div className="impact">
      <svg
        viewBox="0 0 660 170"
        role="img"
        aria-label="Cumulative share of estimated winning chance losses across the sample, oldest game first"
      >
        {[14, 84, 155].map((y) => (
          <path
            key={y}
            d={"M6 " + y + "H596"}
            stroke="var(--edge)"
            strokeDasharray="4 5"
          />
        ))}
        {leaks.map((l, i) => {
          const from = coords(points).split(" ").reverse().join(" ");
          let accumulated = 0;
          for (let j = 1; j <= count; j++) {
            accumulated += l.series[count - j];
            points[j] += accumulated;
          }
          const color = tint[subjects.indexOf(l.subject)];
          return (
            <g key={l.subject}>
              <polygon
                points={coords(points) + " " + from}
                fill={color}
                opacity=".42"
              >
                <title>
                  {l.subject} · {l.share}%
                </title>
              </polygon>
              <polyline
                points={coords(points)}
                fill="none"
                stroke={i === leaks.length - 1 ? "#ffc127" : color}
                strokeWidth={i === leaks.length - 1 ? 4 : 1}
              />
            </g>
          );
        })}
        <circle cx="596" cy="14" r="6" fill="#ffc127" />
        <text x="613" y="19" fill="#ffc127" fontWeight="800">
          100%
        </text>
      </svg>
      <div className="rpRow">
        <span>Oldest game</span>
        <span>Cumulative · {count} games</span>
        <span>Latest</span>
      </div>
    </div>
  );
}
const pieces = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};
function responseNote(m) {
  if (m.san.endsWith("#")) return "That ends the game in checkmate.";
  if (m.captured)
    return (
      "They can take your " +
      pieces[m.captured] +
      " on " +
      m.to +
      (m.san.endsWith("+") ? " with check." : ".")
    );
  return explain(m) || "Compare the positions using the two lines below.";
}
function threat(t) {
  if (t.allowed.includes("mate")) return "Find a way to keep your king safe.";
  if (t.allowed === "Loose piece" || t.allowed === "Favorable capture")
    return "Which of your pieces needs protection?";
  return "Watch for a " + t.allowed.toLowerCase() + ".";
}
