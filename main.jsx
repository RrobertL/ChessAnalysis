import { Badge, badgeNames, badgeColors, descriptions } from "./art";
import { PuzzleLab, TrainingHome } from "./PuzzleLab.jsx";
import { Welcome } from "./Journey.jsx";
import { checkMove, useMoveFeedback } from "./moveFeedback.js";
import { critical, evidence, structure } from "./development.js";
import { moveSound } from "./feedback.js";
import { keyOf, dayKey } from "./report.js";
import { readBook } from "./puzzles.js";
import StudyBoard from "./StudyBoard.jsx";
import { openingName } from "./libraryLines.js";
import { PanelsTopLeft } from "lucide-react";
import OpeningTrainer from "./OpeningTrainer.jsx";
import { openingGame, notation } from "./openings.js";
import { PlayerReport, hasReport, reportGames } from "./PlayerReport.jsx";

import { providers, recent, mergeHistory } from "./history.js";

import {
  ranked,
  describeLine,
  accuracy,
  performance as estimatePerformance,
  phases,
} from "./engine";
import { sets, reviewStreak, Daily, Insights, Principles } from "./details";
import {
  House,
  Puzzle,
  MessagesSquare,
  Ellipsis,
  FolderOpen,
  LibraryBig,
  Dumbbell,
  Wrench,
  UserRound,
  ChessPawn,
  Pencil,
  Flag,
  Search,
  ChevronDown,
  FileText,
  Hourglass,
  MonitorDown,
  Palette,
  ScanSearch,
  Clipboard,
  Pause,
} from "lucide-react";
import React, {
  useState as state,
  useEffect as effect,
  useRef,
  useMemo,
} from "react";
import { createRoot } from "react-dom/client";
import { Chess } from "chess.js";
import { get, set } from "idb-keyval";
import { toPng } from "html-to-image";
import {
  ChartColumn,
  BookOpen,
  Settings,
  Lightbulb,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  ChevronsLeft,
  Sun,
  Moon,
  Share2,
  Zap,
  Import,
  FlipVertical2,
  Volume2,
  VolumeX,
  RotateCw,
  ArrowRight,
  Check,
  Flame,
  ChessKnight,
  Target,
  X,
  Crown,
  Play,
  SlidersHorizontal,
  Download,
  Copy,
  ChartSpline,
  Menu,
} from "lucide-react";
import { worker, parse, line, win, grades, standing } from "./engine";

import "./style.css";
import "./finish.css";
import "./report.css";
import "./workspace.css";
import "./prism.css";
import "./academy.css";
import "./studio.css";
import { CircleHelp, ListRestart } from "lucide-react";
import { explain, coachingPoint } from "./tactics";
const imageSrc = (path) => window.packed?.[path] || path;
function download(name, content) {
  const a = document.createElement("a");
  a.download = name;
  a.href = content
    ? URL.createObjectURL(new Blob([content], { type: "text/plain" }))
    : "/Chesslab.html";
  a.click();
  if (content) setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const load = async (path) =>
  window.packed?.[path] ?? (await fetch(path)).text();
import { connect } from "./account.js";
import { accountsEnabled } from "./availability.js";
const account = accountsEnabled ? await connect() : null;
const profile = account?.user,
  scoped = (key) => (profile ? "user:" + profile.uid + ":" + key : key);
const libraryReady = get(scoped("games")).catch(() => []);
const book = new Map(
  (await load("/openings.tsv").catch(() => "")).split("\n").map((s) => {
    let [eco, n, p] = s.split("\t");
    return [p?.replace(/\d+\. /g, "")?.trim(), n];
  }),
);
const emptyGame = {
  id: "",
  user: "",
  source: "",
  moves: [],
  clocks: [],
  fen: [new Chess().fen()],
  h: { White: "White", Black: "Black" },
};
let saved = (await libraryReady) || [],
  shared;
saved = saved.filter((x) => x.source !== "Examples");
const cloud = account?.history;
let flagFailure = () => {
  syncFailed = true;
};
let handles = {},
  syncFailed = false;
try {
  handles = JSON.parse(localStorage[scoped("handles")] || "{}") || {};
} catch {}
function cacheNames() {
  try {
    localStorage[scoped("handles")] = JSON.stringify(handles);
  } catch {}
}
for (const source of providers) {
  const name = saved.find((x) => x.source === source)?.user;
  if (name && !handles[source]) handles[source] = { name, at: 0 };
}
if (cloud) {
  try {
    const result = mergeHistory(
      saved,
      handles,
      await Promise.race([
        cloud.read(),
        new Promise((_, reject) => setTimeout(reject, 30000)),
      ]),
    );
    saved = result.games;
    syncFailed = result.invalid;
    cacheNames();
    set(scoped("games"), saved).catch(() => {
      flagFailure();
    });
    for (const p of result.names)
      cloud.saveName(p, handles[p]).catch(() => {
        flagFailure();
      });
    for (const g of result.pending)
      cloud.saveGame(g).catch(() => {
        flagFailure();
      });
  } catch {
    flagFailure();
  }
}
function remember(source, name, notify) {
  handles[source] = { name: name.trim(), at: Date.now() };
  cacheNames();
  cloud
    ?.saveName(source, handles[source])
    .catch(() => notify("Username sync failed. Reload to retry."));
}
try {
  if (location.hash.startsWith("#game=")) {
    let [raw, i, variation] = JSON.parse(
      decodeURIComponent(location.hash.slice(6)),
    );
    shared = parse(raw, "Shared", "Guest")[0];
    shared.start =
      Number.isInteger(i) && i >= 0 && i < shared.fen.length ? i : 0;
    if (Array.isArray(variation?.moves)) {
      const base =
        shared.fen[Math.max(0, shared.start - (variation.previous ? 1 : 0))];
      const moves = line(base, variation.moves.slice(0, 256));
      if (moves.length)
        shared.branch = { base, moves, at: moves.length, title: "Variation" };
    }
  }
} catch {}
const labels = badgeNames.slice(0, 10);
const schemes = [
  ["#e2e1e6", "#777689"],
  ["#ebeed2", "#779556"],
  ["#f5dfbc", "#b88963"],
  ["#eee", "#888"],
  ["#ecc398", "#97613d"],
  ["#edeff5", "#363f51"],
  ["#eddfc6", "#987555"],
];
const defaults = {
  live: true,
  depth: 25,
  arrows: true,
  threat: true,
  animate: true,
  sound: true,
  pieces: "tempo",
  palette: 6,
  preset: "Common",
  custom: labels,
  opening: true,
};
const gradeOrder = [0, 1, 2, 3, 4, 5, 10, 6, 7, 8, 9];
const displayGrade = (r) => (r?.forced ? 10 : r?.grade);
// Only search a hypothetical capture when the player asks to see it.
function Acceptance({ move, offer, solution, explore, notify }) {
  const [busy, wait] = state(false);
  const active = useRef(null);
  effect(
    () => () => {
      const pending = active.current;
      active.current = null;
      pending?.stop();
    },
    [],
  );
  async function show() {
    if (active.current) return;
    const capture = line(move.after, [offer.lan])[0];
    if (!capture) return;
    let pv = solution[0] === offer.lan ? solution.slice(1, 6) : [];
    if (!pv.length && !new Chess(capture.after).isGameOver()) {
      let search;
      try {
        search = worker();
        active.current = search;
        wait(true);
        const rows = await search.run(capture.after, 1, "movetime 600");
        if (active.current !== search) return;
        pv = rows[0]?.pv?.slice(0, 5) || [];
      } catch {
        if (active.current !== search && search) return;
      } finally {
        if (search && active.current === search) {
          active.current = null;
          search.stop();
          wait(false);
        }
      }
      if (!pv.length)
        notify("Only the capture is available. Try again to check the reply.");
    }
    explore(move.after, [offer.lan, ...pv], 1, "If taken");
  }
  return (
    <button className="gold" disabled={busy} onClick={show}>
      <Play />
      {busy ? "Checking…" : "If taken"}
    </button>
  );
}

function Btn({ icon: I, children, onClick, ...props }) {
  return (
    <button
      aria-label={!children ? props.title : undefined}
      onClick={onClick}
      {...props}
    >
      {I && <I aria-hidden="true" />}
      {children}
    </button>
  );
}
function Modal({ title, close, children }) {
  const dialog = useRef(null);
  effect(() => {
    const previous = document.activeElement;
    const root = dialog.current;
    root.focus();
    return () => previous?.focus?.({ preventScroll: true });
  }, []);
  function contain(event) {
    if (event.key !== "Tab") return;
    const fields = Array.from(
      dialog.current.querySelectorAll(
        "button:enabled, input:enabled, select:enabled, textarea:enabled, a[href]",
      ),
    ).filter((el) => el.getClientRects().length);
    const first = fields[0],
      last = fields.at(-1);
    if (!first) return event.preventDefault();
    if (
      event.shiftKey &&
      (event.target === first || event.target === dialog.current)
    ) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && event.target === last) {
      event.preventDefault();
      first.focus();
    }
  }
  return (
    <div
      className="shade"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <section
        ref={dialog}
        onKeyDown={contain}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="modal"
        data-title={title}
      >
        <header>
          <strong>{title}</strong>
          <Btn title={"Close " + title} icon={X} onClick={close} />
        </header>
        {children}
      </section>
    </div>
  );
}
function Board({ fen, flip, opt, move, n, arrows = [], play, small = false }) {
  const c = new Chess(fen),
    [sel, S] = state(""),
    [promotion, P] = state(null);
  effect(() => {
    S("");
    P(null);
  }, [fen]);
  const [marks, Marks] = state([]),
    origin = useRef(null);
  effect(() => {
    Marks([]);
    origin.current = null;
  }, [fen, flip]);
  function mark(e, s) {
    if (e.button !== 2 || !play || !origin.current) return;
    let id = origin.current + s;
    origin.current = null;
    let color = e.shiftKey ? "#df4c48" : e.ctrlKey ? "#409bff" : "#f69821";
    Marks((old) =>
      old.some((a) => a[0] === id)
        ? old.filter((a) => a[0] !== id)
        : [...old, [id, color]],
    );
  }
  const legal = sel ? c.moves({ square: sel, verbose: true }) : [];
  const checked = c.inCheck() ? c.turn() : null;
  const squares = c
    .board()
    .flat()
    .map((p, i) => ({ p, s: "abcdefgh"[i % 8] + (8 - Math.floor(i / 8)) }));
  if (flip) squares.reverse();
  const drag = useRef(null),
    suppressClick = useRef(false),
    dropped = useRef(null);
  function clearDrag() {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    d.over?.removeAttribute("data-hover");
    d.node.removeAttribute("data-dragging");
    d.node.style.removeProperty("--dx");
    d.node.style.removeProperty("--dy");
    if (d.node.hasPointerCapture(d.id)) d.node.releasePointerCapture(d.id);
  }
  effect(() => {
    function cancel() {
      if (drag.current?.moving) S("");
      clearDrag();
    }
    window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("blur", cancel);
      clearDrag();
    };
  }, [fen, flip, !!play]);
  function pressPiece(e, s) {
    if (!e.isPrimary || e.button !== 0 || drag.current) return;
    suppressClick.current = false;
    dropped.current = null;
    if (!play || promotion || c.get(s)?.color !== c.turn()) return;
    const node = e.currentTarget;
    node.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, node, s, x: e.clientX, y: e.clientY };
  }
  function slidePiece(e) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moving) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
      d.moving = true;
      suppressClick.current = true;
      S(d.s);
      Marks([]);
      d.node.setAttribute("data-dragging", "");
    }
    const box = d.node.getBoundingClientRect();
    d.node.style.setProperty(
      "--dx",
      e.clientX - box.left - box.width / 2 + "px",
    );
    d.node.style.setProperty(
      "--dy",
      e.clientY - box.top - box.height / 2 + "px",
    );
    const over = dropSquare(e, d);
    if (over !== d.over) {
      d.over?.removeAttribute("data-hover");
      d.over = over;
      over?.setAttribute("data-hover", "");
    }
  }
  function dropSquare(e, d) {
    const target = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest("[data-square]");
    return target?.parentElement === d.node.parentElement ? target : null;
  }
  function releasePiece(e) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const square =
      d.moving && e.type === "pointerup" && dropSquare(e, d)?.dataset.square;
    clearDrag();
    if (!d.moving) {
      // Handle a tap on release, even if the browser delays the synthetic click.
      if (e.type === "pointerup") {
        click(d.s);
        suppressClick.current = true;
      }
      return;
    }
    S("");
    if (square && play) {
      const m = c
        .moves({ square: d.s, verbose: true })
        .find((m) => m.to === square);
      if (m) {
        dropped.current = m.after;
        commit(m);
      }
    }
  }
  function submitMove(uci) {
    if (opt.sound) moveSound();
    play(uci);
  }
  function commit(m) {
    if (m.promotion) P(m);
    else submitMove(m.lan);
    S("");
  }
  function click(s) {
    if (!play || suppressClick.current) return;
    Marks([]);
    let m = legal.find((x) => x.to === s);
    if (m) commit(m);
    else S(sel !== s && c.get(s)?.color === c.turn() ? s : "");
  }
  function xy(s) {
    let i = squares.findIndex((x) => x.s === s);
    return [(i % 8) * 100 + 50, Math.floor(i / 8) * 100 + 50];
  }
  return (
    <div
      className="board"
      data-animate={opt.animate}
      onContextMenu={(e) => play && e.preventDefault()}
      data-theme={opt.pieces}
      style={{
        "--light": schemes[opt.palette][0],
        "--dark": schemes[opt.palette][1],
      }}
    >
      {squares.map(({ p, s }, i) => {
        let active = move && (move.to === s || move.from === s),
          dest = move?.to === s,
          [x, y] = dest ? xy(move.from) : [0, 0],
          [a, b] = xy(s);
        return (
          <div
            key={s}
            className={"sq " + ((i + Math.floor(i / 8)) % 2 ? "dark" : "")}
            data-square={s}
            role={play ? "button" : undefined}
            tabIndex={play ? (s === (flip ? "h8" : "a1") ? 0 : -1) : undefined}
            aria-label={
              play
                ? s +
                  (p
                    ? " " +
                      (p.color === "w" ? "White " : "Black ") +
                      {
                        k: "king",
                        q: "queen",
                        p: "pawn",
                        r: "rook",
                        b: "bishop",
                        n: "knight",
                      }[p.type]
                    : " empty")
                : undefined
            }
            aria-pressed={play ? sel === s : undefined}
            onKeyDown={(e) => {
              if (!play) return;
              const d = {
                ArrowUp: -8,
                ArrowDown: 8,
                ArrowLeft: -1,
                ArrowRight: 1,
              }[e.key];
              if (d || e.key === "Enter" || e.key === " ") {
                e.stopPropagation();
                e.preventDefault();
                if (
                  d &&
                  Math.abs(d) === 1 &&
                  Math.floor(i / 8) !== Math.floor((i + d) / 8)
                )
                  return;
                if (d)
                  e.currentTarget.parentElement
                    .querySelectorAll("[data-square]")
                    [i + d]?.focus();
                else click(s);
              }
            }}
            data-check={(p?.type === "k" && p.color === checked) || undefined}
            data-target={
              (arrows[0]?.[0]?.slice(2, 4) === s &&
                arrows[0]?.[1] === "#ed4650") ||
              undefined
            }
            onMouseDown={(e) => {
              if (e.button === 2 && play) origin.current = s;
            }}
            onMouseUp={(e) => mark(e, s)}
            onClick={() => click(s)}
            data-movable={(play && p?.color === c.turn()) || undefined}
            onPointerDown={(e) => pressPiece(e, s)}
            onPointerMove={slidePiece}
            onPointerUp={releasePiece}
            onPointerCancel={releasePiece}
            onLostPointerCapture={releasePiece}
          >
            {active && (
              <span
                className="tint"
                style={{ background: badgeColors[n] || "#f9cd35" }}
              />
            )}
            {sel === s && <span className="tint" />}
            {legal.some((x) => x.to === s) && (
              <span className={p ? "capture" : "dot"} />
            )}
            {!small && (
              <>
                {i % 8 === 0 && <b>{s[1]}</b>}
                {i >= 56 && <em>{s[0]}</em>}
              </>
            )}
            {p && (
              <img
                key={dest ? fen : s}
                draggable={false}
                alt={p.color + p.type}
                src={imageSrc(
                  "/" +
                    opt.pieces +
                    "/" +
                    p.color +
                    p.type.toUpperCase() +
                    ".svg",
                )}
                style={
                  dest && opt.animate && !small && dropped.current !== fen
                    ? {
                        "--x": x - a + "%",
                        "--y": y - b + "%",
                        animation: "slide .19s ease-out",
                      }
                    : {}
                }
              />
            )}
            {dest && (
              <Badge key={opt.animate ? "grade-" + fen : "still"} n={n} />
            )}
          </div>
        );
      })}
      <svg viewBox="0 0 800 800">
        {[...arrows, ...marks].map(([u, color], i) => {
          if (!u) return null;
          let [x, y] = xy(u.slice(0, 2)),
            [a, b] = xy(u.slice(2, 4)),
            l = Math.hypot(a - x, b - y);
          if (l === 0)
            return (
              <circle
                key={i}
                cx={x}
                cy={y}
                r="43"
                stroke={color}
                strokeWidth="9"
                opacity=".86"
                fill="none"
              />
            );
          return (
            <g
              key={i}
              transform={
                "translate(" +
                x +
                " " +
                y +
                ") rotate(" +
                (Math.atan2(b - y, a - x) * 180) / Math.PI +
                ")"
              }
              fill={color}
              opacity={i >= arrows.length ? 0.88 : i ? 0.48 : 0.9}
            >
              <path
                stroke={
                  ["#ff832c", "#ed4650"].includes(color) ? "#71331c" : "none"
                }
                strokeWidth="1.6"
                d={
                  "M0 -8 H" +
                  (l - 36) +
                  " v-13 L" +
                  (l - 1) +
                  " 0 l-35 21 v-13 H0Z"
                }
              />
              {["#ff832c", "#ed4650"].includes(color) && (
                <g
                  transform={
                    "translate(" +
                    l / 2 +
                    " 0) rotate(" +
                    (-Math.atan2(b - y, a - x) * 180) / Math.PI +
                    ")"
                  }
                >
                  <circle r="21" stroke="#59321a" strokeWidth="2" />
                  <path
                    d={
                      color === "#ed4650"
                        ? "M-12 -7L-6 -2L0 -11L6 -2L12 -7L8 7H-8Z M-8 9H8V12H-8Z"
                        : "M0 -14L5 -7V4H10V8H3V14H-3V8H-10V4H-5V-7Z"
                    }
                    fill={color === "#ed4650" ? "#fff2dc" : "#253d61"}
                  />
                </g>
              )}
            </g>
          );
        })}
      </svg>
      {promotion && (
        <div className="promote">
          {["q", "r", "b", "n"].map((t) => (
            <button
              key={t}
              onClick={() => {
                submitMove(promotion.from + promotion.to + t);
                P(null);
              }}
            >
              <img
                src={imageSrc(
                  "/" +
                    opt.pieces +
                    "/" +
                    promotion.color +
                    t.toUpperCase() +
                    ".svg",
                )}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
const fmt = standing;
function Graph({ moves, data, result, pos, go }) {
  let [hover, H] = state(null),
    x = (i) => (100 * i) / result.length,
    y = (r) => 89 - 0.78 * win(r.score),
    pts = data.map((r, i) => x(i) + "," + y(r)).join(" ");
  return (
    <div
      className="graph"
      role="slider"
      aria-label="Game evaluation by move"
      tabIndex={0}
      aria-valuemin={0}
      aria-valuemax={result.length}
      aria-valuenow={pos}
      aria-valuetext={(moves[pos - 1]?.san || "Start") + " " + fmt(data[pos])}
      onKeyDown={(e) => {
        const next = {
          ArrowRight: pos + 1,
          ArrowLeft: pos - 1,
          Home: 0,
          End: result.length,
        }[e.key];
        if (next != null) {
          e.preventDefault();
          e.stopPropagation();
          go(next);
        }
      }}
      onMouseMove={(e) =>
        H(
          Math.round(
            ((e.clientX - e.currentTarget.getBoundingClientRect().left) /
              e.currentTarget.clientWidth) *
              result.length,
          ),
        )
      }
      onMouseLeave={() => H(null)}
      onClick={(e) =>
        go(
          Math.round(
            ((e.clientX - e.currentTarget.getBoundingClientRect().left) /
              e.currentTarget.clientWidth) *
              result.length,
          ),
        )
      }
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <polygon
          points={"0,100 " + pts + " " + x(data.length - 1) + ",100"}
          fill="#f6f5ef"
        />
        <polyline
          points={pts}
          fill="none"
          stroke="white"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {data.map((r, i) => {
        let n = result[i - 1]?.grade;
        return (
          (n === 0 || n === 1 || n >= 6) && (
            <span
              key={i}
              style={{
                left: x(i) + "%",
                top: y(r) + "%",
                background: "transparent",
              }}
            >
              <Badge n={n} />
            </span>
          )
        );
      })}
      <div style={{ width: x(pos) + "%" }} />
      {hover != null && (
        <em className="crosshair" style={{ left: x(hover) + "%" }} />
      )}
      {hover != null && data[hover] && (
        <b
          style={{ left: "clamp(0px, " + x(hover) + "% - 95px, 100% - 190px)" }}
        >
          {moves[hover - 1]?.san || "Start"} · {fmt(data[hover])}
        </b>
      )}
    </div>
  );
}
const partial = new WeakMap();
function AccountDialog({ close }) {
  const [step, go] = state(profile ? "profile" : "login"),
    [purpose, mode] = state("login"),
    [email, address] = state(""),
    [error, show] = state(""),
    [busy, wait] = state(false),
    [ticket, grant] = state(""),
    [until, sent] = state(0),
    [now, tick] = state(Date.now);
  const seconds = Math.max(0, Math.ceil((until - now) / 1000));
  effect(() => {
    if (step !== "code") return;
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [step]);
  function switchTo(next, flow = purpose) {
    go(next);
    mode(flow);
    show("");
    grant("");
  }
  async function send() {
    await account.sendCode(email, purpose);
    const n = Date.now();
    sent(n + 60000);
    tick(n);
    go("code");
  }
  async function run(action) {
    if (busy) return;
    wait(true);
    show("");
    try {
      await action();
    } catch (e) {
      show(e.message);
    } finally {
      wait(false);
    }
  }
  function submit(e) {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    run(async () => {
      if (step === "profile") return account.logout();
      if (step === "login")
        return account.login(values.get("name").trim(), values.get("password"));
      if (step === "email") return send();
      if (step === "code") {
        const result = await account.verify(email, purpose, values.get("code"));
        if (result?.ticket) {
          grant(result.ticket);
          go("password");
        }
        return;
      }
      await account.register(email, ticket, values.get("password"));
    });
  }
  const title =
    step === "profile"
      ? "My account"
      : step === "login"
        ? "Sign in to ChessLab"
        : step === "code"
          ? "Check your email"
          : step === "password"
            ? "Create your password"
            : purpose === "signup"
              ? "Create a ChessLab account"
              : purpose === "link"
                ? "Link your email"
                : "Sign in by email";
  const unavailable = step === "email" && account.mail === false;
  const button = {
    profile: "Sign out",
    login: "Sign in",
    email: "Send verification code",
    code: "Verify code",
    password: "Create account",
  }[step];
  return (
    <Modal title={title} close={close}>
      <form key={step} className="tempoAuth" onSubmit={submit}>
        {step === "profile" && (
          <>
            <h2>{profile.displayName}</h2>
            {profile.email ? (
              <p>Verified email · {profile.email}</p>
            ) : (
              <button type="button" onClick={() => switchTo("email", "link")}>
                Link an email for code sign-in
              </button>
            )}
            <small>
              Your games, report and training plan sync to this account. A local
              copy stays on this device.
            </small>
          </>
        )}
        {step === "login" && (
          <label>
            Email or existing username
            <input
              name="name"
              autoComplete="username"
              required
              maxLength={254}
              autoCapitalize="none"
            />
          </label>
        )}
        {step === "email" && (
          <>
            <small>
              {purpose === "signup"
                ? "Verify your email first. You’ll choose a password next."
                : purpose === "login"
                  ? "Enter your account email. We’ll send a one-time code if it matches an account."
                  : "Verify an email to keep your existing progress and add another way to sign in."}
            </small>
            <label>
              Email address
              <input
                name="email"
                disabled={busy || unavailable}
                value={email}
                onChange={(e) => address(e.target.value)}
                type="email"
                required
                autoComplete="email"
                maxLength={254}
              />
            </label>
          </>
        )}
        {step === "code" && (
          <>
            <small>
              {purpose === "login" ? "If an account matches, check " : "Check "}{" "}
              <b>{email}</b> for a six-digit code. It expires in 10 minutes.
              {purpose === "signup"
                ? " Already registered? Sign in instead."
                : ""}
            </small>
            <label>
              Verification code
              <input
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                required
                maxLength={6}
                placeholder="000000"
              />
            </label>
            <button
              type="button"
              className="plain"
              disabled={busy || seconds > 0}
              onClick={() => run(send)}
            >
              {seconds ? "Resend in " + seconds + "s" : "Resend code"}
            </button>
          </>
        )}
        {step === "password" && <small>✓ Verified · {email}</small>}
        {["login", "password"].includes(step) && (
          <label>
            Password
            <input
              name="password"
              required
              type="password"
              autoComplete={
                step === "login" ? "current-password" : "new-password"
              }
              minLength={12}
              maxLength={128}
              placeholder="At least 12 characters"
            />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        {unavailable && (
          <small role="status">
            Email codes are temporarily unavailable. You can still practice as a
            guest or sign in with an existing password.
          </small>
        )}
        <button className="gold" disabled={busy || unavailable}>
          {busy ? "Please wait…" : button}
        </button>
        {step === "login" ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => switchTo("email", "login")}
            >
              Send me a code instead
            </button>
            <button
              type="button"
              disabled={busy}
              className="plain"
              onClick={() => switchTo("email", "signup")}
            >
              Create a ChessLab account
            </button>
          </>
        ) : (
          step !== "profile" && (
            <>
              {step === "code" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => switchTo("email")}
                >
                  Change email
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                className="plain"
                onClick={() => switchTo(profile ? "profile" : "login")}
              >
                {profile ? "Back to account" : "Back to sign in"}
              </button>
            </>
          )
        )}
      </form>
    </Modal>
  );
}
const routes = {
  Home: ["", "Home"],
  Progress: ["#report", "Player report"],
  "Super Coach": ["#supercoach", "Super Coach"],
  Games: ["#library", "Game library"],
  History: ["#history", "Review history"],
  Puzzles: ["#puzzles", "Puzzles"],
  Basics: ["#basics", "Mate basics"],
  BoardLab: ["#board", "Analysis board"],
  Openings: ["#openings", "Opening trainer"],
  Lesson: ["#lesson", "Daily lesson"],
  ReviewStart: ["#review", "Game review"],
  Report: ["#review", "Game review"],
  Analysis: ["#analysis", "Analysis"],
  Insights: ["#insights", "Insights"],
};
function destination(hash, hasGame) {
  if (["#review", "#analysis", "#insights"].includes(hash))
    return hasGame
      ? {
          "#review": "Report",
          "#analysis": "Analysis",
          "#insights": "Insights",
        }[hash]
      : "ReviewStart";
  return Object.keys(routes).find((name) => routes[name][0] === hash) || "Home";
}
const initialPage = shared
  ? "Analysis"
  : destination(location.hash, saved.length > 0);
function lastReview() {
  if (!shared)
    try {
      const { id, pos } = JSON.parse(sessionStorage[scoped("reviewCursor")]);
      const game = saved.find((x) => keyOf(x) === id);
      if (game && Number.isInteger(pos) && pos >= 0 && pos <= game.moves.length)
        return { game, pos };
    } catch {}
  return { game: shared || saved[0] || emptyGame, pos: shared?.start ?? 0 };
}
const previousReview = lastReview();
function App() {
  const [syncIssue, showIssue] = state(syncFailed);
  effect(() => {
    flagFailure = () => showIssue(true);
    if (syncFailed) showIssue(true);
  }, []);
  const [requestReport, RequestReport] = state(null);
  const reportReturn = useRef(null);
  const [hubVisit, refreshHub] = state(0);
  const [studioEntry, enterStudio] = state("Today");
  const [importSource, chooseImport] = state(null);
  function beginImport(provider = null) {
    chooseImport(provider);
    M("Import games");
    Drawer(false);
  }
  let [games, G] = state([...(shared ? [shared] : []), ...saved]),
    [g, Game] = state(previousReview.game),
    [page, Page] = state(initialPage),
    [pos, I] = state(previousReview.pos),
    [opt, O] = state({
      ...defaults,
      ...(() => {
        try {
          return JSON.parse(localStorage[scoped("options")] || "{}");
        } catch {
          return {};
        }
      })(),
    }),
    [modal, M] = state(location.hash === "#import" ? "Import games" : ""),
    [flip, F] = state(
      !!g.user && g.user.toLowerCase() === g.h.Black?.toLowerCase(),
    ),
    [branch, B] = state(shared?.branch ?? null),
    [data, D] = state(g.data || []),
    [lines, L] = state([]),
    [liveFailed, setLiveFailed] = state(false),
    [liveRetry, retryLive] = state(0),
    [depth, Depth] = state(0),
    [mini, Mini] = state(""),
    [version, V] = state(0),
    [practice, T] = state(null),
    [feedback, Msg] = state(""),
    [compact, C] = state(() => {
      try {
        return localStorage[scoped("compact")] === "1";
      } catch {
        return false;
      }
    }),
    [toast, Toast] = state(""),
    [preview, Preview] = state(""),
    [drawer, Drawer] = state(false);
  effect(() => {
    if (page !== "Super Coach") enterStudio("Today");
  }, [page]);
  effect(() => {
    try {
      localStorage[scoped("compact")] = compact ? "1" : "0";
    } catch {}
  }, [compact]);
  const [reportVersion, refreshReport] = state(0);
  const ready = useMemo(
    () => hasReport(scoped("playerReport2"), cloud, games),
    [games, reportVersion],
  );
  effect(() => {
    if (
      !shared &&
      g?.moves?.length &&
      ["Report", "Analysis", "Insights"].includes(page)
    )
      try {
        sessionStorage[scoped("reviewCursor")] = JSON.stringify({
          id: keyOf(g),
          pos,
        });
      } catch {}
  }, [g, pos, page]);
  effect(() => {
    if (!drawer) return;
    const prev = document.activeElement;
    document.querySelector(".academyRail header button")?.focus();
    const resize = () => {
      if (innerWidth > 890) Drawer(false);
    };
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      prev?.focus({ preventScroll: true });
    };
  }, [drawer]);
  const [seed, seedBoard] = state([]);
  const [returnPage, returnTo] = state(null);

  const [initialQuery, setQuery] = state("");
  function analyzeBoard(path = null) {
    returnTo(path ? page : null);
    M("");
    Auto(false);
    Drawer(false);

    seedBoard(path || []);
    Page("BoardLab");
  }
  const [openingTarget, setOpeningTarget] = state(null);
  function trainOpening(target = null, query = "") {
    setQuery(query);
    setOpeningTarget(target);
    M("");
    Auto(false);
    T(null);
    B(null);
    Drawer(false);

    Page("Openings");
  }
  const studyGames = useMemo(() => {
    if (page !== "Openings" || !ready) return [];
    const pool = reportGames(scoped("playerReport2"), cloud, games);
    const player = openingTarget || pool[0];
    if (!player) return [];
    const unique = new Map();
    for (const x of [player, ...pool, ...games]) {
      if (
        x.source !== player.source ||
        x.user?.toLowerCase() !== player.user.toLowerCase() ||
        x.data?.length !== x.fen.length
      )
        continue;
      const id = keyOf(x);
      if (!unique.has(id)) unique.set(id, x);
      if (unique.size >= 60) break;
    }
    return [...unique.values()];
  }, [page, openingTarget, ready, games, reportVersion]);
  const needsReport = !ready && page === "Openings";
  effect(() => {
    if (needsReport) {
      RequestReport(null);
      Page("Progress");
    }
  }, [page, needsReport]);
  const [failure, Failure] = state(false);
  const [deep, Deep] = state(false),
    [autoplay, Auto] = state(false),
    [edit, Edit] = state(null),
    [days, Days] = state(() => {
      try {
        return JSON.parse(localStorage[scoped("tempoDays")] || "[]");
      } catch {
        return [];
      }
    });
  effect(() => {
    const [hash, label] = routes[page] || routes.Home;
    const importing = modal === "Import games";
    document.title = "ChessLab · " + (importing ? "Import games" : label);
    if (!shared && window.history) {
      const path = importing ? "#import" : hash;
      if (location.hash !== path)
        window.history.pushState(
          null,
          "",
          location.pathname + location.search + path,
        );
    }
    if (!importing) chooseImport(null);
  }, [page, modal]);
  effect(() => {
    if (shared) return;
    const change = () => {
      if (location.hash.startsWith("#game=")) return location.reload();
      M(location.hash === "#import" ? "Import games" : "");
      Drawer(false);
      Auto(false);
      T(null);
      B(null);
      if (location.hash !== "#import")
        Page(destination(location.hash, !!g.moves.length));
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, [g]);
  effect(() => {
    window.scrollTo(0, 0);
  }, [page]);

  const { moves, h, fen } = g,
    end = moves.length,
    analysis = page === "Analysis",
    review = ["Report", "Analysis", "Insights"].includes(page),
    done = data.length === fen.length;
  function markTrainingDay() {
    let today = new Date().toDateString();
    if (!days.includes(today)) {
      let values = [...days, today];
      Days(values);
      try {
        localStorage[scoped("tempoDays")] = JSON.stringify(values);
      } catch {}
    }
  }
  effect(() => {
    if (review) markTrainingDay();
  }, [review]);
  effect(() => {
    if (
      !autoplay ||
      !branch ||
      modal ||
      !analysis ||
      branch.at >= branch.moves.length
    ) {
      Auto(false);
      return;
    }
    const id = setTimeout(() => step(1, false), 1350);
    return () => clearTimeout(id);
  }, [branch, autoplay, modal, analysis]);
  effect(() => {
    Edit(null);
  }, [modal]);
  const { result, opening } = useMemo(() => grades(g, data, book), [g, data]);
  const pending = useRef(null);
  function cancelCheck() {
    pending.current?.stop();
    pending.current = null;
  }
  effect(() => cancelCheck, [g, pos, practice, branch, page]);
  const [attempts, Attempts] = state({});
  function markAttempt(status) {
    const marks = { ...attempts, [pos]: attempts[pos] === "✓" ? "✓" : status };
    Attempts(marks);
  }
  const ownColor =
    g.user.toLowerCase() === h.White?.toLowerCase()
      ? "w"
      : g.user.toLowerCase() === h.Black?.toLowerCase()
        ? "b"
        : null;
  const [scope, Scope] = state(ownColor || "Both");
  const errors = result.flatMap((r, i) =>
      r.grade >= 6 &&
      (scope === "Both" || moves[i].color === scope) &&
      data[i]?.pv?.length
        ? [i]
        : [],
    ),
    move = branch ? branch.moves[branch.at - 1] : moves[pos - 1],
    current = branch ? move?.after || branch.base : fen[pos],
    r = data[pos],
    n = branch ? null : displayGrade(result[pos - 1]),
    live = lines[0],
    score = branch
      ? live ||
        (new Chess(current).isCheckmate()
          ? { score: new Chess(current).turn() === "w" ? -2000 : 2000 }
          : null)
      : r || live;
  const variationFeedback = useMoveFeedback(
    practice == null && branch?.title === "Variation" ? move : null,
  );
  let quality = ["Common", "Classic"].includes(opt.preset)
    ? badgeNames
    : opt.preset === "Custom"
      ? opt.custom
      : opt.preset === "Tushi’s way"
        ? [
            "Genius",
            "Awesome",
            "Perfect",
            "Nice",
            "Fine",
            "Book",
            "Odd",
            "Oops",
            "Miss",
            "Blunder",
          ]
        : labels;
  quality = [...quality.slice(0, 10), "Forced"];
  const setOpt = (k, v) => {
    let next = { ...opt, [k]: v };
    O(next);
    try {
      localStorage[scoped("options")] = JSON.stringify(next);
    } catch {
      notify("Settings will last for this session.");
    }
  };
  let timer = useRef(),
    card = useRef();
  function notify(t) {
    Toast(t);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => Toast(""), 2700);
  }
  function store(all) {
    G(all);
    if (!end && all.length) {
      Game(all[0]);
      D(all[0].data || []);
      F(all[0].h.Black?.toLowerCase() === all[0].user.toLowerCase());
    }
    set(
      scoped("games"),
      all.filter((x) => x.source !== "Shared"),
    ).catch(() => notify("Storage full. Changes are temporary."));
  }
  function open(x, practiceAt = null, intent = "practice") {
    Attempts({});
    const user = x.user.toLowerCase();
    Scope(
      user === x.h.White?.toLowerCase()
        ? "w"
        : user === x.h.Black?.toLowerCase()
          ? "b"
          : "Both",
    );
    if (x.data?.length !== x.fen.length) x.data = undefined;
    Failure(false);
    Deep(partial.get(x)?.deep || false);

    Game(x);
    D(partial.get(x)?.rows || x.data || []);
    I(0);
    Page(practiceAt == null ? "Report" : "Analysis");
    F(x.h.Black?.toLowerCase() === x.user.toLowerCase());
    B(null);
    T(null);
    if (practiceAt != null) {
      I(intent === "review" ? practiceAt + 1 : practiceAt);
      if (intent !== "review") T(0);
      F(x.moves[practiceAt].color === "b");
      Msg("");
    }
    M("");
    Drawer(false);
  }
  function go(i, tab = "Analysis") {
    if (!end) return M("Import games");
    if (practice != null) F(g.h.Black?.toLowerCase() === g.user.toLowerCase());
    I(Math.max(0, Math.min(end, i)));
    B(null);
    T(null);
    Page(tab);
  }
  function step(delta, manual = true) {
    if (manual) Auto(false);
    if (branch) {
      B({
        ...branch,
        at: Math.max(0, Math.min(branch.moves.length, branch.at + delta)),
      });
    } else go(pos + delta);
  }
  function explore(base, pv, at = 1, title = "Variation") {
    let ms = line(base, pv);
    if (ms.length) {
      Auto(title === "Show moves");
      B({
        base,
        moves: ms,
        at: Math.min(at, ms.length),
        title,
        previous:
          branch && branch.at < branch.moves.length ? branch : branch?.previous,
      });
      Preview("");
    }
  }
  function train(i) {
    if (i >= errors.length) {
      go(0, "Report");
      notify(
        "Session ended · " +
          errors.filter((id) => attempts[id] === "✓").length +
          " of " +
          errors.length +
          " solved",
      );
      return;
    }
    go(errors[i]);
    T(i);
    F(moves[errors[i]].color === "b");
    Msg("");
  }
  async function play(u) {
    if (practice != null) {
      if (branch) return;
      cancelCheck();
      let verdict = "Correct!";
      if (u !== r.pv[0]) {
        const candidate = line(current, [u])[0];
        if (!candidate) return;
        let check;
        try {
          check = worker();
        } catch {
          return Msg("Stockfish is unavailable. Try again.");
        }
        pending.current = check;
        Msg("Checking " + candidate.san + "…");
        const result = await checkMove(candidate, check);
        if (pending.current !== check) return;
        pending.current = null;
        if (result.ok === null) return Msg(result.message);
        if (!result.ok) return Msg(result.message + " Try another move.");
        verdict = result.message;
      }
      markAttempt("✓");
      Msg(verdict);
    }
    if (!branch && moves[pos]?.lan === u && practice == null)
      return go(pos + 1);
    if (branch)
      explore(
        branch.base,
        [...branch.moves.slice(0, branch.at).map((m) => m.lan), u],
        branch.at + 1,
      );
    else explore(current, [u]);
    Page("Analysis");
  }
  effect(() => {
    function key(e) {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "k" &&
        !modal &&
        page === "Openings" &&
        document.querySelector(".lineSearch input")
      ) {
        e.preventDefault();
        document.querySelector(".lineSearch input").select();
        return;
      }
      if (e.key === "Escape") {
        if (!modal && !drawer && practice == null) {
          B(null);
          Auto(false);
        }
        M("");
        Drawer(false);
        return;
      }
      if (
        modal ||
        !review ||
        practice != null ||
        /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)
      )
        return;
      if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
        Auto(false);
        e.preventDefault();
      }
      if (e.key === "f" && !e.ctrlKey && !e.metaKey) F(!flip);
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "ArrowRight") step(1);
      if (e.key === "Home") step(-Infinity);
      if (e.key === "End") step(Infinity);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  effect(() => {
    const selected = document.querySelector(".strip .moves .selected");
    if (!selected) return;
    const strip = selected.parentElement;
    function center() {
      const item = selected.getBoundingClientRect();
      const viewport = strip.getBoundingClientRect();
      strip.scrollLeft +=
        item.left - viewport.left + (item.width - viewport.width) / 2;
    }
    center();
    const observer = new ResizeObserver(center);
    observer.observe(strip);
    observer.observe(selected);
    return () => observer.disconnect();
  }, [pos, page]);
  effect(() => {
    if (!review || done) return;
    Failure(false);
    let w;
    try {
      w = worker();
    } catch {
      Failure(true);
      return;
    }
    let cancel = false;
    async function scan() {
      let out = [...data];
      for (const f of fen.slice(out.length)) {
        const row = ranked(
          await w.run(
            f,
            3,
            deep ? "depth 20 movetime 1800" : "depth 15 movetime 320",
          ),
        );
        if (cancel) return;
        if (!row) {
          w.stop();
          Failure(true);
          return;
        }
        out.push(row);
        partial.set(g, { deep, rows: out });
        D([...out]);
      }
      partial.delete(g);
      g.data = out;
      g.deep = deep;
      g.reviewedAt = Date.now();
      if (g.source !== "Shared")
        cloud
          ?.saveGame(g)
          .catch(() => notify("Review sync failed. Reload to retry."));
      store([...games]);
      w.stop();
    }
    scan();
    return () => {
      cancel = true;
      w.stop();
    };
  }, [g, version, review, deep]);
  effect(() => {
    L([]);
    Depth(0);
    Preview("");
  }, [current]);
  effect(() => {
    setLiveFailed(false);
    if (!analysis || !opt.live || practice != null) {
      L([]);
      return;
    }
    if (new Chess(current).isGameOver()) {
      L([]);
      return;
    }
    let w,
      active = true;
    try {
      w = worker();
    } catch {
      setLiveFailed(true);
      notify("Live engine unavailable. Toggle it to retry.");
      return;
    }
    w.run(current, 3, "depth " + (depth || opt.depth), L).then((rows) => {
      if (active && !rows.length) setLiveFailed(true);
    });
    return () => {
      active = false;
      w.stop();
    };
  }, [current, analysis, opt.live, depth, opt.depth, practice, liveRetry]);
  const average = (color, from, to) => accuracy(moves, result, color, from, to);
  const stages = useMemo(() => phases(moves, book), [moves]);
  const ratings =
    done && estimatePerformance(h, average("w"), average("b"), end);
  const progress = failure ? (
    <div className="scanError" role="alert">
      Stockfish stopped.{" "}
      <button className="gold" onClick={() => V((v) => v + 1)}>
        Retry analysis
      </button>
    </div>
  ) : (
    <div className="reviewLoad">
      <header>
        <strong>{deep ? "Deep review" : "Analyzing positions"}</strong>
        <b>{Math.floor((100 * data.length) / fen.length)}%</b>
      </header>
      <progress
        aria-label="Positions analyzed"
        value={data.length}
        max={fen.length}
      />
      <small>
        Stockfish 19 · {data.length} / {fen.length} positions
      </small>
      {deep && (
        <button onClick={() => rescan(false)}>Use normal analysis</button>
      )}
    </div>
  );
  const clockAt = (color, ply) => {
    let index = moves.slice(0, ply).findLastIndex((m) => m.color === color);
    if (index >= 0) return g.clocks[index];
    let seconds = parseInt(h.TimeControl, 10);
    return seconds
      ? Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0")
      : "";
  };
  const player = (color) => {
    let key = color === "w" ? "White" : "Black",
      name = h[key] || key,
      clock = clockAt(color, pos);
    return (
      <button
        className={"player " + color}
        title={name}
        onClick={() => Page("Games")}
      >
        <span>{name[0]}</span>
        <span className="playerName">{name}</span>{" "}
        <small>{h[key + "Elo"] || "–"}</small>
        {clock && <strong>{clock}</strong>}
        {h.Result === (color === "w" ? "1-0" : "0-1") && <Crown />}
      </button>
    );
  };
  const graph = <Graph {...{ moves, data, result, pos, go }} />;
  const prev = branch ? branch.at : pos,
    next = branch ? branch.moves.length - branch.at : end - pos;
  const navigation = (
    <footer>
      <Btn
        icon={ChevronsLeft}
        title="First position"
        disabled={!prev}
        onClick={() => step(-Infinity)}
      />
      <Btn
        icon={ChevronLeft}
        title="Previous"
        disabled={!prev}
        onClick={() => step(-1)}
      />
      <button
        className="gold"
        title={branch && !next ? "Back to game" : "Next move"}
        disabled={!next && !branch}
        onClick={() => (branch && !next ? B(null) : step(1))}
      >
        {branch && !next ? "Back to game" : "Next"} <ArrowRight />
      </button>
      <Btn
        icon={ChevronsRight}
        title="Last move"
        disabled={!next}
        onClick={() => step(Infinity)}
      />
    </footer>
  );
  const best = pos && data[pos - 1]?.pv,
    alt = best && best[0] !== move?.lan,
    solution = r?.pv || [],
    mate = move?.san.endsWith("#");
  const response = line(current, solution.slice(0, 2)),
    alternative =
      alt && !branch ? line(fen[pos - 1], best.slice(0, 1))[0] : null,
    better = alternative?.san;
  const missed =
    alternative && n >= 6 && n < 10
      ? coachingPoint(move, alternative, response[0])
      : "";
  const detail = response[0]?.san?.endsWith("#")
    ? "Checkmate follows with " + response[0].san + "."
    : response[0]?.captured
      ? "This allows " +
        response[0].san +
        ", picking up the " +
        { p: "pawn", r: "rook", n: "knight", q: "queen", b: "bishop" }[
          response[0].captured
        ] +
        " on " +
        response[0].to +
        "."
      : response[0]
        ? "Your opponent can respond with " + response[0].san + "."
        : "";
  const tactical = move && !branch ? explain(move) : "";
  const offer = n === 0 ? result[pos - 1]?.sacrifice : null;
  const offeredPiece =
    offer && { n: "knight", b: "bishop", r: "rook", q: "queen" }[offer.piece];
  const message = offer
    ? "The " +
      offeredPiece +
      " on " +
      offer.square +
      " can be taken with " +
      offer.san +
      ". " +
      (r?.mate * (move.color === "w" ? 1 : -1) > 0
        ? "Even the best defense can’t stop mate."
        : solution[0] === offer.lan && response[1]
          ? "After that, " + response[1].san + " is the follow-up."
          : response[0] && response[0].lan !== offer.lan
            ? "The strongest reply is " + response[0].san + "."
            : "Look for the follow-up after the capture.")
    : n === 10
      ? "This was the only legal move, so it doesn’t affect accuracy."
      : (move && describeLine(move)) ||
        (mate
          ? "Checkmate. The king has no legal escape."
          : n === 5
            ? "This is a known opening move. " +
              (book.get(
                moves
                  .slice(0, pos)
                  .map((m) => m.san)
                  .join(" "),
              ) || "")
            : n >= 6
              ? detail +
                (better
                  ? missed.startsWith(better + " ")
                    ? " " + missed
                    : " Instead, try " + better + ". " + missed
                  : "")
              : tactical
                ? tactical
                : move?.san.includes("+")
                  ? "Check! Your opponent must respond to the threat."
                  : move?.captured
                    ? "This capture removes the " +
                      {
                        p: "pawn",
                        r: "rook",
                        n: "knight",
                        q: "queen",
                        b: "bishop",
                      }[move.captured] +
                      " on " +
                      move.to +
                      "."
                    : n === 2
                      ? "This is Stockfish’s top choice."
                      : pos
                        ? "This keeps the position close to the engine’s preferred line."
                        : "Use the arrows to step through moves or jump directly to a mistake.");
  const arrows =
    practice != null
      ? []
      : branch && branch.moves[branch.at]
        ? [[branch.moves[branch.at].lan, "#89c63f"]]
        : analysis && opt.live && opt.arrows
          ? lines
              .slice(0, 1)
              .map((l) => [
                l.pv[0],
                opt.threat && l.mate && Math.abs(l.mate) === 1
                  ? "#ed4650"
                  : opt.threat &&
                      (n === 0 ||
                        l.mate ||
                        new Chess(current).get(l.pv[0]?.slice(2, 4)))
                    ? "#ff832c"
                    : "#8ec636",
              ])
          : [];

  const board = (
    <Board {...{ fen: current, flip, opt, move, n, arrows, play }} />
  );
  const highlights = result.flatMap((r, i) =>
      r.grade === 0 && (scope === "Both" || moves[i].color === scope)
        ? [i]
        : [],
    ),
    share = () => M("Share this move");
  const soundToggle = (
    <button
      className="audioSetting"
      role="switch"
      aria-checked={opt.sound}
      onClick={() => setOpt("sound", !opt.sound)}
    >
      {opt.sound ? <Volume2 /> : <VolumeX />} Piece sounds{" "}
      <i aria-hidden="true" />
    </button>
  );
  const labels = {
    Report: "Report",
    "Game library": "Games",
    "Opening trainer": "Openings",
    "Daily lesson": "Daily training",
  };
  function visit(name) {
    Drawer(false);
    Auto(false);
    T(null);
    M("");
    if (name !== "Analysis") B(null);
    Page(name);
  }
  function coach(entry) {
    if (page === "Super Coach") refreshHub((n) => n + 1);
    enterStudio(entry);
    visit("Super Coach");
  }
  function showReport() {
    RequestReport(null);
    visit("Progress");
  }
  const railButton = (title, action, active = false) => {
    const Icon = {
      Home: House,
      Train: Dumbbell,
      Help: CircleHelp,
      "Import games": Import,
      "Mistake practice": ListRestart,
      Report: ChartColumn,
      "Game review": ScanSearch,
      "Analysis board": PanelsTopLeft,
      "Daily lesson": BookOpen,
      "Opening trainer": ChessKnight,
      Puzzles: Puzzle,
      "Super Coach": MessagesSquare,
      "Game library": LibraryBig,
      Settings,
      Tools: Wrench,
    }[title];
    return (
      <button
        title={title}
        aria-label={labels[title] || title}
        aria-current={active ? "page" : undefined}
        className={active ? "selected" : ""}
        onClick={() => {
          Drawer(false);

          action();
        }}
      >
        <Icon aria-hidden="true" />
        <span>{labels[title] || title}</span>
      </button>
    );
  };
  const control = (title, icon, action, active = false) => (
    <Btn
      key={title}
      icon={icon}
      className={active ? "selected" : ""}
      title={title}
      onClick={() => {
        Drawer(false);
        action();
      }}
    >
      <span>{title}</span>
    </Btn>
  );
  const table = gradeOrder.map((j) => {
    let count = (color) => {
      let ids = result.flatMap((r, i) =>
        displayGrade(r) === j && moves[i].color === color ? [i + 1] : [],
      );
      return (
        <button
          aria-label={
            (color === "w" ? "White" : "Black") +
            " · " +
            quality[j] +
            " · " +
            ids.length
          }
          disabled={!ids.length}
          onClick={() => go(ids.find((id) => id > pos) ?? ids[0])}
          style={{ color: ids.length ? (opt.light ? "" : badgeColors[j]) : "" }}
        >
          {ids.length}
        </button>
      );
    };
    return (
      <div className="triple" key={j}>
        {count("w")}
        <span>
          <Badge n={j} />
          {quality[j]}
        </span>
        {count("b")}
      </div>
    );
  });
  function rescan(isDeep) {
    partial.delete(g);
    Attempts({});
    Failure(false);
    Deep(isDeep);
    D([]);
    V((v) => v + 1);
    go(0, "Report");
    M("");
  }
  const reviewPath = review
    ? branch
      ? [
          ...moves.slice(0, Math.max(0, fen.indexOf(branch.base))),
          ...branch.moves.slice(0, branch.at),
        ]
      : moves.slice(0, pos)
    : [];
  const lineName = review
    ? page === "Report"
      ? opening
      : openingName(reviewPath, book)
    : "";
  const openingReview = useMemo(
    () => (ready && review && done ? openingGame({ ...g, data }, book) : null),
    [ready, review, done, g, data],
  );
  const errorPly = openingReview?.errors
    .slice()
    .sort(
      (a, b) => openingReview.result[b].loss - openingReview.result[a].loss,
    )[0];
  const openingLink = errorPly != null && (
    <button className="opLink" onClick={() => trainOpening({ ...g, data })}>
      <BookOpen />
      <span>
        Learn this line
        <small>
          {openingReview.family} · Revisit {notation(moves[errorPly])}
        </small>
      </span>
      <ArrowRight />
    </button>
  );
  const moments = done ? critical(moves, result, scope) : [];
  const report = (
    <>
      <div className="scroll report">
        <div className="reviewScope">
          <b>Game summary</b>
          <button
            onClick={() => {
              RequestReport(null);
              Page("Progress");
            }}
          >
            <ChartColumn />
            Player report <ArrowRight />
          </button>
        </div>
        <section className="scoreSheet" aria-label="Move breakdown">
          {" "}
          <div className="triple">
            <b title={h.White}>{h.White}</b>
            <small></small>
            <b title={h.Black}>{h.Black}</b>
          </div>
          <div className="triple avatars">
            {["White", "Black"].map((team, i) => (
              <button
                key={team}
                title={h[team]}
                aria-label={team + " moves"}
                onClick={() => go(team === "White" ? 1 : 2)}
                className={h.Result === (i ? "0-1" : "1-0") ? "winner" : ""}
              >
                {h[team]?.slice(0, 1)}
              </button>
            ))}
          </div>
          <div className="triple big">
            <b>{average("w")}</b>Accuracy<b>{average("b")}</b>
          </div>
          {table}
          <button
            className="plain full gradeLink"
            onClick={() => M("Move guide")}
          >
            <BookOpen />
            Move guide
          </button>
        </section>{" "}
        <div className="coach">
          {highlights.length ? (
            <div className="brilliantReview">
              <b>
                {highlights.length} brilliant{" "}
                {highlights.length === 1 ? "move" : "moves"}
              </b>
              <div>
                {highlights.map((i) => (
                  <button key={i} onClick={() => go(i + 1)}>
                    <Badge n={0} />
                    {Math.floor(i / 2) + 1}
                    {moves[i].color === "w" ? ". " : "… "}
                    {moves[i].san}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {" "}
              {errors.length
                ? "Review " +
                  errors.length +
                  (errors.length === 1 ? " moment" : " moments") +
                  (scope === "Both"
                    ? " where either side could improve."
                    : " where " +
                      (scope === "w" ? "White" : "Black") +
                      " could improve.")
                : "No major mistakes found."}
            </>
          )}
        </div>
        {openingLink}
        {graph}
        {moments.length > 0 && (
          <section className="turning">
            <header>
              <b>Critical decisions</b>
              <small>Select a move</small>
            </header>
            {moments.map((i) => (
              <button key={i} onClick={() => go(i + 1)}>
                <Badge n={result[i].grade} />
                <span>
                  <strong>
                    {Math.floor(i / 2) + 1}
                    {moves[i].color === "w" ? "." : "…"} {moves[i].san}
                  </strong>{" "}
                  · {badgeNames[result[i].grade]}
                  <small>
                    {result[i].missedMate
                      ? "Missed a forced mate. "
                      : structure(moves[i])
                        ? structure(moves[i]) + ". "
                        : ""}
                    {evidence(moves[i], data[i + 1])}
                  </small>
                </span>

                <ChevronRight />
              </button>
            ))}
            <p>Play an alternative on the board to explore the reply.</p>
            <button className="gold" onClick={() => go(moments[0])}>
              Review the biggest mistake <ArrowRight />
            </button>
          </section>
        )}
        {ratings && (
          <div
            className="triple big"
            title="Single-game estimate based on the players’ ratings and accuracy difference"
          >
            <b>{ratings[0]}</b>Est. game rating<b>{ratings[1]}</b>
          </div>
        )}
        <h4>Coach Review</h4>
        {stages
          .filter(([, a, b]) => a < b)
          .map(([name, a, b]) => {
            const critical = result
              .slice(a, b)
              .reduce(
                (best, r, j) => (r.loss > result[best].loss ? a + j : best),
                a,
              );
            return (
              <button
                className="triple phaseRow"
                key={name}
                title={"Review " + moves[critical].san}
                onClick={() => go(critical + 1)}
              >
                <b>{average("w", a, b)}</b>
                <span>
                  {name}
                  <small>
                    {result[critical].loss > 2.9
                      ? "Revisit " + moves[critical].san
                      : "View phase"}
                  </small>
                </span>
                <b>{average("b", a, b)}</b>
              </button>
            );
          })}
        <details>
          <summary>How scores work</summary>
          <p>
            Accuracy measures how well each move preserves winning chances.
            Costly errors weigh more, and forced replies are excluded. Select a
            phase to review its biggest swing.
          </p>
          {ratings && (
            <p>
              Estimated game ratings start at the average available player
              rating and shift by 12 points per percentage point of accuracy
              difference, rounded to 25. This is a rough comparison for this
              game only.
            </p>
          )}
        </details>
        <details>
          <summary>Show Blunders and Clock</summary>
          {table[9]}
          <div className="triple">
            {clockAt("w", end) || "–"}
            <span>Clock</span>
            {clockAt("b", end) || "–"}
          </div>
        </details>
        <Principles {...{ moves, result, go, side: ownColor || "w" }} />
        {ready && (
          <label>
            Practice moves
            <select value={scope} onChange={(e) => Scope(e.target.value)}>
              <option>Both</option>
              <option value="w">White {ownColor === "w" ? "(you)" : ""}</option>
              <option value="b">Black {ownColor === "b" ? "(you)" : ""}</option>
            </select>
          </label>
        )}
        <button className="full" onClick={() => M("Deep review")}>
          <Zap />
          {g.deep ? "Repeat deep review" : "Deep review"}
        </button>
      </div>
      <button className="gold full" onClick={() => go(0)}>
        Start review <ArrowRight />
      </button>
      {ready && errors.length > 0 && (
        <button className="full" onClick={() => train(0)}>
          Learn from your mistakes
        </button>
      )}
    </>
  );
  const insights = (
    <Insights {...{ moves, result, h, average, go, stages, ownColor }} />
  );
  const coaching = (
    <div className="coach analysisCoach" aria-live="polite">
      {branch ? (
        <>
          <header>
            <span>
              {branch.title === "Best alternative" && <Badge n={2} />}{" "}
              <b>{move?.san || branch.title}</b>{" "}
              <small>{move ? branch.title : ""}</small>
            </span>
            <code>{fmt(score)}</code>
          </header>
          <div>
            {branch.title === "If taken" && branch.at === 1 && branch.moves[1]
              ? "After " +
                move.san +
                ", play " +
                branch.moves[1].san +
                ". " +
                (describeLine(branch.moves[1]) ||
                  explain(branch.moves[1]) ||
                  "Step forward to see the continuation.")
              : variationFeedback ||
                describeLine(move) ||
                explain(move) ||
                (move
                  ? "Follow the continuation below."
                  : "Watch the engine’s recommended continuation.")}
          </div>
          <p className="variation">
            {branch.previous && (
              <button
                title="Restore previous variation"
                onClick={() => {
                  Auto(false);
                  B(branch.previous);
                  Preview("");
                }}
              >
                ↶ Previous line
              </button>
            )}
            {branch.moves.map((m, i) => (
              <button
                className={"plain " + (i + 1 === branch.at ? "selected" : "")}
                key={i}
                onClick={() => {
                  Auto(false);
                  B({ ...branch, at: i + 1 });
                }}
              >
                {m.san}
              </button>
            ))}
          </p>
          <footer>
            <Btn
              title="Previous demonstration move"
              icon={ChevronLeft}
              disabled={!branch.at}
              onClick={() => {
                Auto(false);
                step(-1);
              }}
            />
            <button onClick={() => B(null)}>Back to game</button>
            <Btn
              title="Play or pause"
              icon={autoplay ? Pause : Play}
              onClick={() => {
                if (branch.at === branch.moves.length) step(-Infinity);
                Auto(!autoplay);
              }}
            />
            <Btn
              title="Next demonstration move"
              icon={ChevronRight}
              disabled={branch.at === branch.moves.length}
              onClick={() => {
                Auto(false);
                step(1);
              }}
            />
          </footer>
        </>
      ) : (
        <>
          <header>
            <span>
              <Badge key={pos} n={n} /> <b>{move?.san || "Game review"}</b>{" "}
              {n != null && " · " + quality[n]}
            </span>
            <code>{fmt(r)}</code>
          </header>
          <div>
            {n === 1 &&
              result[pos - 1]?.gap >= 12 &&
              "The next engine choice gives up " +
                result[pos - 1].gap.toFixed(1) +
                " points of winning chances. "}
            {n === 8 &&
              result[pos - 1]?.missedMate &&
              "A forced mate was available. "}
            {n < 6 && message.includes(" forks the ") ? (
              <>
                {message.split(" forks the ")[0]}{" "}
                <u onClick={() => M("Fork")}>forks</u> the{" "}
                {message.split(" forks the ")[1]}
              </>
            ) : (
              message
            )}
            {better &&
              (n === 3 || n === 4) &&
              " Stockfish prefers " + better + ". " + explain(alternative)}
          </div>
          <footer>
            {!pos ? null : (
              <>
                {offer && (
                  <Acceptance
                    key={current}
                    {...{ move, offer, solution, explore, notify }}
                  />
                )}
                {!mate && solution.length > 0 && solution[0] !== offer?.lan && (
                  <button
                    onClick={() => explore(current, solution, 0, "Show moves")}
                  >
                    <Play />
                    <span>
                      Show
                      <br />
                      moves
                    </span>
                  </button>
                )}
                {alt && (
                  <button
                    className="gold"
                    onClick={() =>
                      explore(fen[pos - 1], best, 1, "Best alternative")
                    }
                  >
                    <Target />
                    Best move
                  </button>
                )}
                <button className="plain" onClick={share}>
                  <Share2 />
                  Share
                </button>
              </>
            )}
          </footer>
        </>
      )}
    </div>
  );
  const terminal = new Chess(current).isGameOver();
  const engine = terminal ? null : (
    <>
      <header className="depth">
        <button
          title={liveFailed ? "Retry live analysis" : "Go deeper"}
          disabled={!opt.live || (!liveFailed && (depth || opt.depth) >= 35)}
          onClick={() =>
            liveFailed
              ? retryLive((v) => v + 1)
              : Depth(Math.min(35, (depth || opt.depth) + 5))
          }
          style={{
            "--pct": (100 * (live?.d || 0)) / (depth || opt.depth) + "%",
          }}
        >
          <code>
            {!opt.live
              ? "Live analysis off"
              : liveFailed
                ? "Retry live analysis"
                : !live?.d
                  ? "Analyzing…"
                  : "Depth " +
                    live.d +
                    ((depth || opt.depth) < 35 ? " · Go deeper" : "")}
          </code>
        </button>
        <Btn
          title="Live engine"
          aria-pressed={opt.live}
          icon={Zap}
          className={opt.live ? "gold" : ""}
          onClick={() => setOpt("live", !opt.live)}
        />
      </header>
      <div className="lines" onMouseLeave={() => Preview("")}>
        {lines.map((l, j) => (
          <div key={j}>
            <code>{fmt(l)}</code>
            {line(current, l.pv).map((m, i) => (
              <button
                key={i}
                onMouseEnter={() => Preview(m.after)}
                onClick={() =>
                  branch
                    ? explore(
                        branch.base,
                        [
                          ...branch.moves.slice(0, branch.at).map((m) => m.lan),
                          ...l.pv,
                        ],
                        branch.at + i + 1,
                      )
                    : explore(current, l.pv, i + 1)
                }
              >
                {m.color === "w"
                  ? m.before.split(" ")[5] + ". "
                  : !i
                    ? m.before.split(" ")[5] + "... "
                    : ""}
                {m.san}
              </button>
            ))}
          </div>
        ))}
        {preview && (
          <section>
            <Board fen={preview} opt={opt} flip={flip} small />
          </section>
        )}
      </div>
    </>
  );
  return (
    <div
      data-page={page}
      data-motion={opt.animate}
      className={
        "app academy " +
        (opt.light ? "light " : "") +
        (compact ? "compact " : "") +
        (drawer ? "drawer " : "") +
        (practice != null ? "training" : "")
      }
    >
      <Btn
        title="Menu"
        icon={Menu}
        className="menu"
        onClick={() => Drawer(!drawer)}
      />
      {drawer && (
        <div
          className="railShade"
          onClick={() => Drawer(false)}
          aria-hidden="true"
        />
      )}
      <aside
        className="academyRail"
        onKeyDown={(e) => {
          if (e.key === "Tab" && drawer) {
            const buttons = Array.from(
              e.currentTarget.querySelectorAll("button:enabled"),
            ).filter((b) => b.getClientRects().length);
            if (e.target === (e.shiftKey ? buttons[0] : buttons.at(-1))) {
              e.preventDefault();
              (e.shiftKey ? buttons.at(-1) : buttons[0])?.focus();
            }
          }
          if (e.key === "Escape") Drawer(false);
        }}
      >
        <header>
          <strong title="Powered by Stockfish 19">
            <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
              <path
                fill="currentColor"
                d="M5 26l2-5 10-5-3-3-7 5-4-5L14 3l1 4 5-5 6 10 2 14h-6l-2-9-2 4-6 5z"
              />
              <path d="M9 12l4-2-2 4z" fill="var(--bg)" />
              <path fill="var(--ice)" d="M4 28h24v3H4zM19 7l5 7 2 10-4-10z" />
            </svg>
            <span>ChessLab</span>
          </strong>
          <Btn
            title="Toggle sidebar"
            icon={drawer ? X : compact ? ChevronsRight : ChevronsLeft}
            onClick={() => {
              if (!drawer) C(!compact);
              Drawer(false);
            }}
          />
        </header>
        <nav className="academyNav" aria-label="Workspace">
          {railButton("Home", () => visit("Home"), page === "Home")}
          {railButton("Report", showReport, page === "Progress")}
          {railButton(
            "Train",
            () => coach("Today"),
            ["Super Coach", "Lesson", "Puzzles", "Basics"].includes(page),
          )}
          {railButton(
            "Game library",
            () => visit("Games"),
            review || ["Games", "History", "ReviewStart"].includes(page),
          )}
          <small>Study</small>
          {railButton(
            "Analysis board",
            () => analyzeBoard(),
            page === "BoardLab",
          )}
          {ready &&
            railButton(
              "Opening trainer",
              () => trainOpening(),
              page === "Openings",
            )}
          {end > 0 &&
            !review &&
            railButton("Game review", () => go(pos, "Report"))}
        </nav>
        <div className="spacer" />
        {ready && <Daily days={days} />}
        <nav className="academyNav utilities" aria-label="Utilities">
          {railButton("Tools", () => M("Tools"))}
          {railButton("Help", () => M("Help"))}
          {railButton("Settings", () => M("Settings"))}
        </nav>
        <footer className="quick">
          <Btn
            title={opt.sound ? "Mute piece sounds" : "Unmute piece sounds"}
            icon={opt.sound ? Volume2 : VolumeX}
            onClick={() => setOpt("sound", !opt.sound)}
          />
          {!window.packed && (
            <Btn
              title="Download offline copy"
              icon={MonitorDown}
              onClick={() => download("Chesslab.html")}
            />
          )}
          <Btn
            icon={opt.light ? Moon : Sun}
            title="Switch theme"
            onClick={() => M("Theme")}
          />
        </footer>
        {accountsEnabled && account && !window.packed && (
          <button className="profileAccess" onClick={() => M("Account")}>
            <UserRound />
            {profile?.displayName || profile?.email || "Sign in"}
          </button>
        )}
      </aside>
      <nav className="mobileDock" aria-label="Main">
        {[
          ["Home", House, () => visit("Home"), page === "Home"],
          ["Report", ChartColumn, showReport, page === "Progress"],
          [
            "Train",
            Dumbbell,
            () => coach("Today"),
            ["Lesson", "Puzzles", "Super Coach", "Basics"].includes(page),
          ],
          [
            "Games",
            LibraryBig,
            () => visit("Games"),
            review || ["Games", "History", "ReviewStart"].includes(page),
          ],
          ["More", Menu, () => Drawer(!drawer), drawer],
        ].map(([name, Icon, fn, active]) => (
          <button
            key={name}
            aria-current={active ? "page" : undefined}
            onClick={fn}
          >
            <Icon />
            {name}
          </button>
        ))}
      </nav>
      {modal === "Help" && (
        <Modal title="ChessLab help" close={() => M("")}>
          <p>
            Start with a player report to unlock training. Choose a username or
            upload a PGN containing your games.
          </p>
          <button onClick={showReport}>Player report</button>
          <p>
            In review, use ← and → to step through moves, Home and End to jump,
            F to flip, and Escape to leave a variation. Tap two squares or drag
            a piece to try a move.
          </p>
          <button onClick={() => analyzeBoard()}>Analysis board</button>
          <p>
            Your local progress stays in this browser. Export your games in My
            games → Filters before clearing site data.
          </p>
        </Modal>
      )}
      {page === "Super Coach" && !ready ? (
        <main className="rp studio">
          <h1>Train</h1>
          <section className="guestTrain">
            <h2>Practice your own mistakes</h2>
            <p>
              Analyze your games to unlock positions you played and a daily plan
              built around them.
            </p>
            <button className="gold" onClick={showReport}>
              Analyze my games <ArrowRight />
            </button>
          </section>
          <LibraryModes visit={visit} />
        </main>
      ) : needsReport ? null : page === "BoardLab" ? (
        <StudyBoard
          storageKey={scoped("studyBoard")}
          {...{ Board, opt, book, seed }}
          blocked={!!modal || drawer}
          fromReview={!!returnPage}
          trainer={ready ? (name) => trainOpening(null, name) : null}
          back={() => Page(returnPage || "Home")}
        />
      ) : page === "Openings" ? (
        <OpeningTrainer
          initialQuery={initialQuery}
          key={openingTarget?.id || "openings" + initialQuery}
          games={studyGames}
          target={openingTarget}
          {...{ book, scoped, Board, opt, markTrainingDay, notify }}
          back={() => (openingTarget ? open(openingTarget) : Page("Home"))}
        />
      ) : page === "Progress" ||
        page === "Super Coach" ||
        (page === "Home" && !ready) ? (
        <PlayerReport
          markTrainingDay={markTrainingDay}
          trainOpening={trainOpening}
          onReportReady={() => refreshReport((v) => v + 1)}
          key={page + studioEntry + hubVisit}
          studio={page === "Super Coach"}
          reportReturn={page === "Progress" ? reportReturn : null}
          studioEntry={studioEntry}
          libraryModes={<LibraryModes visit={visit} />}
          showRepertoire={() => {
            enterStudio("Repertoire");
            Page("Super Coach");
          }}
          puzzles={() => Page("Puzzles")}
          showReport={() => {
            RequestReport(null);
            Page("Progress");
          }}
          showCoach={() => Page("Super Coach")}
          {...{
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
            requestReport: page === "Progress" ? requestReport : null,
          }}
        />
      ) : page === "Lesson" || page === "Puzzles" ? (
        <PuzzleLab
          key={page}
          {...{ Board, opt, scoped, notify }}
          daily={page === "Lesson"}
          markTrainingDay={markTrainingDay}
          home={() => Page("Home")}
          basics={() => Page("Basics")}
        />
      ) : page === "Basics" ? (
        <main className="library home">
          <Welcome
            daily
            {...{ Board, opt, scoped }}
            leave={() => Page("Home")}
            report={() => Page("Progress")}
          />
        </main>
      ) : !review ? (
        <main className={page === "Home" ? "library home" : "library"}>
          {page === "Home" ? (
            <>
              {syncIssue && (
                <p role="alert">
                  Some account data could not sync.{" "}
                  <button onClick={() => location.reload()}>Retry</button>
                </p>
              )}
              <PlayerReport
                markTrainingDay={markTrainingDay}
                dashboard
                showReport={() => {
                  RequestReport(null);
                  Page("Progress");
                }}
                showCoach={() => Page("Super Coach")}
                {...{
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
                }}
              >
                <TrainingHome
                  report={() => {
                    RequestReport(null);
                    Page("Progress");
                  }}
                />
              </PlayerReport>
              {ready && <Recent games={games} open={open} Page={Page} />}
            </>
          ) : games.length ? (
            <Library
              ready={ready}
              reviewedOnly={page === "History"}
              key={page + games[0].id}
              {...{ games, open, M }}
            />
          ) : (
            <section className="emptyShelf">
              <small>
                {page === "ReviewStart" ? "GAME REVIEW" : "GAME LIBRARY"}
              </small>
              <h1>
                {page === "ReviewStart" ? (
                  <>
                    Review your <em>first game.</em>
                  </>
                ) : (
                  <>
                    Your games, <em>in one place.</em>
                  </>
                )}
              </h1>
              <p>
                Choose a source to import a game. Stockfish will find the
                turning points and show you what to try next.
              </p>
              <div className="sources">
                {[
                  ["Chess.com", ChessPawn],
                  ["Lichess.org", ChessKnight],
                  ["PGN", FileText],
                ].map(([provider, Icon]) => (
                  <button key={provider} onClick={() => beginImport(provider)}>
                    <Icon />
                    {provider === "PGN" ? "Upload PGN" : provider}
                    <ArrowRight />
                  </button>
                ))}
              </div>
              <div className="exampleGame">
                <Board
                  opt={opt}
                  small
                  fen="r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3"
                />
                <div>
                  <small>EXAMPLE REVIEW</small>
                  <h2>Italian Game</h2>
                  <span>White vs Black · 28 moves</span>
                </div>
                <div>
                  <b>86%</b> Accuracy
                </div>
              </div>
            </section>
          )}
        </main>
      ) : (
        <>
          <main className="stage">
            <div className="surface">
              <header>
                {player(flip ? "b" : "w")}
                {player(flip ? "w" : "b")}
              </header>
              <div className="wrap">
                <div
                  role="img"
                  aria-label={
                    practice == null ? fmt(score) : "Evaluation hidden"
                  }
                  className={"evaluation" + (flip ? " reversed" : "")}
                  title={
                    practice == null ? "Position · " + fmt(score) : undefined
                  }
                >
                  <div
                    style={{
                      height:
                        (practice != null ? 50 : win(score?.score || 0)) + "%",
                    }}
                  />
                </div>
                {board}
              </div>
              <div
                className={
                  analysis && practice == null ? "strip analysisStrip" : "strip"
                }
              >
                <Btn
                  title="Previous game move"
                  icon={ChevronLeft}
                  disabled={!pos}
                  className="gold"
                  onClick={() => go(pos - 1)}
                />
                <div className="moves">
                  {moves.map((m, i) => (
                    <button
                      key={i}
                      aria-current={pos === i + 1 ? "step" : undefined}
                      className={pos === i + 1 ? "selected" : ""}
                      onClick={() => go(i + 1)}
                    >
                      {m.color === "w" && (
                        <span className="plyNumber">
                          {m.before.split(" ")[5]}.
                        </span>
                      )}
                      {m.san}
                      <Badge n={displayGrade(result[i])} />
                    </button>
                  ))}
                </div>
                <Btn
                  title="Next game move"
                  icon={ChevronRight}
                  disabled={pos === end}
                  className="gold"
                  onClick={() => go(pos + 1)}
                />
              </div>
            </div>
          </main>
          <article>
            <nav>
              {[
                ["Report", ChartColumn],
                ["Analysis", Grid],
                ["Insights", Lightbulb],
              ].map(([p, Icon]) => (
                <Btn
                  key={p}
                  icon={Icon}
                  className={page === p ? "selected" : ""}
                  onClick={() => go(pos, p)}
                >
                  {p === "Report" ? "Summary" : p}
                </Btn>
              ))}
              <Btn
                title="Review settings"
                icon={Settings}
                onClick={() => M("Game")}
              />
            </nav>
            {practice == null && opt.opening && (
              <div className="reviewLine">
                <button
                  className="plain"
                  title={lineName || "Starting position"}
                  disabled={!lineName}
                  onClick={() =>
                    branch ? analyzeBoard(reviewPath) : M("Opening course")
                  }
                >
                  <BookOpen />
                  <span>
                    {lineName || (pos ? "Open play" : "Starting position")}
                  </span>
                </button>
                <button
                  className="plain"
                  title="Explore on analysis board"
                  onClick={() => analyzeBoard(reviewPath)}
                >
                  <PanelsTopLeft /> Explore
                </button>
              </div>
            )}
            <section className="panel">
              {!done && analysis && progress}
              {practice != null ? (
                <>
                  <div className="coach">
                    <header>
                      <span>
                        <Badge
                          n={
                            branch
                              ? move?.lan !== r?.pv[0] &&
                                branch.title === "Variation" &&
                                !move?.san.endsWith("#")
                                ? 4
                                : 2
                              : result[pos].grade
                          }
                        />{" "}
                        <b>{branch ? move?.san : moves[pos].san}</b>{" "}
                        {branch
                          ? "is a solution"
                          : "is " + quality[result[pos].grade].toLowerCase()}
                      </span>
                      <small>
                        {practice + 1} / {errors.length}
                      </small>
                    </header>
                    <p role="status">
                      {feedback ||
                        "Find the best move for " +
                          (moves[pos].color === "w" ? "White" : "Black") +
                          "."}
                    </p>
                  </div>
                  <div className="spacer" />
                  <div className="picker">
                    {errors.map((id, i) => (
                      <button
                        className={practice === i ? "selected" : ""}
                        key={id}
                        data-status={attempts[id]}
                        title={
                          {
                            "✓": "Solved",
                            "↷": "Skipped",
                            "◉": "Solution shown",
                          }[attempts[id]]
                        }
                        onClick={() => train(i)}
                      >
                        {attempts[id] || i + 1}
                      </button>
                    ))}
                  </div>
                  {branch && (
                    <button onClick={() => train(practice)}>Try again</button>
                  )}
                  {!branch && (
                    <button
                      onClick={() => {
                        cancelCheck();
                        Msg(
                          "Hint · Look at the piece on " +
                            solution[0].slice(0, 2) +
                            ".",
                        );
                      }}
                    >
                      Hint
                    </button>
                  )}
                  {!branch && (
                    <button
                      onClick={() => {
                        cancelCheck();
                        explore(current, solution);
                        markAttempt("◉");
                        const first = line(current, solution)[0];
                        Msg(
                          "Best move · " +
                            first.san +
                            ". " +
                            (describeLine(first) || explain(first)),
                        );
                      }}
                    >
                      Show solution
                    </button>
                  )}
                  <button
                    className="gold"
                    onClick={() => {
                      if (!branch) markAttempt("↷");
                      train(practice + 1);
                    }}
                  >
                    {practice === errors.length - 1
                      ? "Finish practice"
                      : branch
                        ? "Next mistake"
                        : "Skip this one"}
                  </button>
                  <button
                    aria-label="Back to game"
                    onClick={() => go(pos, "Report")}
                  >
                    Back to game
                  </button>
                </>
              ) : analysis ? (
                <>
                  <div className="reviewTools">
                    {branch ? (
                      <button
                        onClick={() => {
                          Auto(false);
                          B(null);
                        }}
                      >
                        Variation · Back to game
                      </button>
                    ) : (
                      <>
                        <button
                          disabled={!errors.some((e) => e + 1 < pos)}
                          onClick={() =>
                            go(errors.findLast((e) => e + 1 < pos) + 1)
                          }
                        >
                          Previous mistake
                        </button>
                        <button
                          disabled={!errors.some((e) => e + 1 > pos)}
                          onClick={() =>
                            go(errors.find((e) => e + 1 > pos) + 1)
                          }
                        >
                          Next mistake
                        </button>
                        {ready && errors.includes(pos - 1) && (
                          <button
                            onClick={() => train(errors.indexOf(pos - 1))}
                          >
                            Retry
                          </button>
                        )}
                      </>
                    )}
                    <button
                      aria-label="Flip board"
                      title="Flip board"
                      onClick={() => F(!flip)}
                    >
                      <FlipVertical2 />
                    </button>
                  </div>
                  {coaching}
                  {pos === end && !branch && openingLink}
                  {engine}
                  <div className="spacer" />
                  {graph}
                  {navigation}
                </>
              ) : done ? (
                page === "Report" ? (
                  report
                ) : (
                  insights
                )
              ) : (
                <div className="skeleton">
                  <div className="scan">
                    <ChartColumn />
                    {progress}
                  </div>
                </div>
              )}
            </section>
          </article>
        </>
      )}
      {modal === "Opening course" && (
        <Modal title="Opening course" close={() => M("")}>
          <strong>{opening}</strong>
          {openingReview && (
            <button
              className="gold"
              onClick={() => trainOpening({ ...g, data })}
            >
              Open in trainer
            </button>
          )}
          <p>
            Follow the opening from the game. Select any move to revisit the
            position.
          </p>
          <div className="picker">
            {moves
              .slice(
                0,
                Math.max(
                  1,
                  moves.findLastIndex((m, i) =>
                    book.has(
                      moves
                        .slice(0, i + 1)
                        .map((v) => v.san)
                        .join(" "),
                    ),
                  ) + 1,
                ),
              )
              .map((m, i) => (
                <button
                  key={i}
                  onClick={() => {
                    go(i + 1);
                    M("");
                  }}
                >
                  {m.san}
                </button>
              ))}
          </div>
          <button
            className="gold"
            onClick={() => {
              M("");
              go(0);
            }}
          >
            Review opening <ArrowRight />
          </button>
        </Modal>
      )}
      {modal === "Theme" && (
        <Modal title="Theme" close={() => M("")}>
          {["Dark", "Light"].map((t, i) => (
            <Btn
              className={!!opt.light === !!i ? "selected" : ""}
              key={t}
              icon={i ? Sun : Moon}
              onClick={() => {
                setOpt("light", !!i);
                M("");
              }}
            >
              {t}
            </Btn>
          ))}
        </Modal>
      )}
      {modal === "Train" && (
        <Modal title="Train" close={() => M("")}>
          <p>
            {errors.length
              ? errors.length + " positions to revisit in this game."
              : "No mistakes available in this selection."}
          </p>
          <button
            className="gold"
            disabled={!done || !errors.length}
            onClick={() => {
              M("");
              train(0);
            }}
          >
            Learn from your mistakes <ArrowRight />
          </button>
          <button
            onClick={() => {
              M("");
              go(0, "Report");
            }}
          >
            Game review
          </button>
        </Modal>
      )}
      {modal === "Move guide" && (
        <Modal title="Move guide" close={() => M("")}>
          <div className="gradeGuide">
            {gradeOrder.map((j) => (
              <div key={j}>
                <Badge n={j} />
                <div>
                  <strong>
                    {quality[j]}
                    {quality[j] !== badgeNames[j] ? " · " + badgeNames[j] : ""}
                  </strong>
                  <p>{descriptions[j]}</p>
                </div>
              </div>
            ))}
          </div>
        </Modal>
      )}
      {modal === "Settings" && (
        <Modal title="Settings" close={() => M("")}>
          {accountsEnabled &&
            account &&
            !window.packed &&
            control("Account settings", UserRound, () => M("Account"))}
          {!account && (
            <p>
              Games, reports, and training progress are saved in this browser.
              Clearing site data removes them.
            </p>
          )}
          {control("Board and game settings", Settings, () => M("Game"))}
          {control("Move guide", BookOpen, () => M("Move guide"))}
          {control("Appearance", Sun, () => M("Theme"))}
          {soundToggle}
        </Modal>
      )}
      {accountsEnabled && account && modal === "Account" && (
        <AccountDialog close={() => M("")} />
      )}
      {modal === "Tools" && (
        <Modal title="Tools" close={() => M("")}>
          {control("Analysis board", PanelsTopLeft, () => analyzeBoard())}
          {accountsEnabled &&
            account &&
            !window.packed &&
            control(
              profile ? "My account" : "ChessLab account",
              UserRound,
              () => M("Account"),
            )}
          {ready &&
            control("Mate basics", ChessPawn, () => {
              M("");
              Page("Basics");
            })}
          {ready &&
            !!end &&
            control("Practice missed moves", Target, () => M("Train"))}
          {!!end &&
            control("Export PGN", FileText, () =>
              download("ChessLab-game.pgn", g.raw),
            )}
          {!!end && control("Deep review", Zap, () => M("Deep review"))}
          {control("Board themes", Palette, () => M("Style"))}
        </Modal>
      )}
      {modal === "Deep review" && (
        <Modal title="Deep review" close={() => M("")}>
          <p>
            Review all {end} moves with Stockfish 19. A deeper search can change
            grades, accuracy and suggested lines.
          </p>
          <div className="compare">
            <b>Analysis</b>
            <b>Normal</b>
            <b>Deep</b>
            <span>Depth limit</span>
            <span>15</span>
            <span>20</span>
            <span>Time per position</span>
            <span>0.22 s</span>
            <span>1.8 s</span>
            <span>Runs locally</span>
            <span>✓</span>
            <span>✓</span>
          </div>
          <button className="gold" onClick={() => rescan(true)}>
            <Zap />
            Start deep review
          </button>
          <button onClick={() => rescan(false)}>Use normal analysis</button>
        </Modal>
      )}
      {["Game", "Style", "Review"].includes(modal) && (
        <Modal title="Review settings" close={() => M("")}>
          <nav>
            {["Game", "Review", "Style"].map((t) => (
              <button
                key={t}
                className={modal === t ? "selected" : ""}
                onClick={() => M(t)}
              >
                {t === "Game" ? (
                  <Flag />
                ) : t === "Review" ? (
                  <Search />
                ) : (
                  <Pencil />
                )}
                {t}
              </button>
            ))}
          </nav>
          {modal === "Game" ? (
            <>
              {control("Flip board", FlipVertical2, () => F(!flip))}
              {soundToggle}
              {!!end &&
                control("Recompute analysis", RotateCw, () => rescan(false))}
              {!!end && control("Share game", Share2, share)}
            </>
          ) : modal === "Review" ? (
            <>
              {Object.entries({
                live: "Live engine",
                arrows: "Show best moves",
                depth: "Engine depth",
                opening: "Opening course",
                animate: "Animations",
                threat: "Threat arrows",
              }).map(([k, title], i) => {
                const Icon = [Zap, ArrowRight, Zap, BookOpen, Play, ArrowRight][
                  i
                ];
                return (
                  <div className="option" key={k}>
                    <Icon />
                    {title}
                    {k === "depth" ? (
                      <div className="picker">
                        {[20, 25, 30].map((d) => (
                          <button
                            key={d}
                            className={opt.depth === d ? "selected" : ""}
                            onClick={() => {
                              Depth(0);
                              setOpt("depth", d);
                            }}
                          >
                            {d}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <input
                        type="checkbox"
                        aria-label={title}
                        checked={opt[k]}
                        onChange={() => {
                          setOpt(k, !opt[k]);
                        }}
                      />
                    )}
                  </div>
                );
              })}
            </>
          ) : (
            <>
              <label>
                Board theme
                <div className="picker">
                  {[6, 1, 3, 0, 2, 4, 5].map((i) => {
                    let [a, b] = schemes[i];
                    return (
                      <button
                        key={i}
                        className={opt.palette === i ? "selected" : ""}
                        style={{
                          background:
                            "conic-gradient(" +
                            a +
                            " 25%," +
                            b +
                            " 0 50%," +
                            a +
                            " 0 75%," +
                            b +
                            " 0)",
                        }}
                        title={
                          [
                            "Forest",
                            "Green",
                            "Sand",
                            "Gray",
                            "Wood",
                            "Midnight",
                            "Walnut",
                          ][i]
                        }
                        onClick={() => setOpt("palette", i)}
                      />
                    );
                  })}
                </div>
              </label>
              <section className="choices">
                ♟　Piece theme
                <div className="pieces">
                  {sets.map((set) => (
                    <button
                      key={set}
                      title={set === "tempo" ? "ChessLab" : set}
                      className={opt.pieces === set ? "selected" : ""}
                      onClick={() => setOpt("pieces", set)}
                    >
                      <img
                        alt={set === "tempo" ? "ChessLab" : set}
                        src={imageSrc("/" + set + "/wN.svg")}
                      />
                    </button>
                  ))}
                </div>
              </section>
              <section className="choices">
                ◆　Quality names
                <div className="presets">
                  {["Common", "Tushi’s way", "Custom"].map((t) => (
                    <button
                      className={
                        (opt.preset === "Classic" ? "Common" : opt.preset) === t
                          ? "selected"
                          : ""
                      }
                      key={t}
                      onClick={() => {
                        Edit(null);
                        setOpt("preset", t);
                      }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <div className="grades">
                  {quality.map((q, j) => (
                    <div
                      key={j}
                      style={{ color: opt.light ? "inherit" : badgeColors[j] }}
                    >
                      <Badge n={j} />
                      {j === 10 ? (
                        "Forced"
                      ) : edit === j ? (
                        <input
                          autoFocus
                          defaultValue={q}
                          maxLength={26}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") e.target.blur();
                          }}
                          onBlur={(e) => {
                            setOpt(
                              "custom",
                              quality.with(j, e.target.value.trim() || q),
                            );
                            Edit(null);
                          }}
                        />
                      ) : (
                        <button
                          className="plain"
                          onClick={() => {
                            O({ ...opt, preset: "Custom", custom: quality });
                            Edit(j);
                          }}
                        >
                          {q}
                          <Pencil />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}
        </Modal>
      )}
      {modal === "Import games" && (
        <Modal title={modal} close={() => M("")}>
          <Importer
            initialSource={importSource}
            reviewNow={page === "ReviewStart"}
            {...{ games, store, Page, M, notify, open }}
          />
        </Modal>
      )}
      {modal === "Fork" && (
        <Modal title="Fork" close={() => M("")}>
          <Board fen={current} flip={flip} opt={opt} small />
          <p>
            A fork attacks two or more pieces with one move. Check which target
            can move away and whether the attacker can be captured.
          </p>
        </Modal>
      )}
      {modal === "Checkmate finish" && (
        <Modal title={modal} close={() => M("")}>
          <Board
            fen={line(current, solution).at(-1)?.after || current}
            opt={opt}
            small
          />
          <p>
            The king is in check and cannot escape, block the attack or capture
            the attacking piece.
          </p>
        </Modal>
      )}
      {modal === "Share this move" && (
        <Modal title={modal} close={() => M("")}>
          <div className="share" ref={card}>
            <header>
              {h.White} vs {h.Black}
              <Badge n={n} />
              {move?.san}
            </header>
            <Board fen={current} flip={flip} opt={opt} move={move} small />
          </div>
          <footer>
            <button
              onClick={async () => {
                let url =
                  (window.packed
                    ? "https://trychesslab.vercel.app/"
                    : location.href.split("#")[0]) +
                  "#game=" +
                  encodeURIComponent(
                    JSON.stringify([
                      g.raw,
                      pos,
                      branch
                        ? {
                            previous: branch.base === fen[pos - 1],
                            moves: branch.moves
                              .slice(0, branch.at)
                              .map((m) => m.lan),
                          }
                        : null,
                    ]),
                  );
                try {
                  await navigator.clipboard.writeText(url);
                  notify("Link copied");
                } catch {
                  prompt("Copy link", url);
                }
              }}
            >
              <Copy />
              Copy
            </button>
            <button
              className="gold"
              onClick={async () => {
                let a = document.createElement("a");
                a.download = "review.png";
                a.href = await toPng(card.current);
                a.click();
              }}
            >
              <Download />
              Save image
            </button>
          </footer>
        </Modal>
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
function Grid() {
  return <span className="analysisGlyph" />;
}
function LibraryModes({ visit }) {
  const { daily } = readBook(scoped("puzzleBook1"));
  const active =
    daily?.date === dayKey() &&
    daily.index > 0 &&
    daily.index < daily.ids?.length;

  return (
    <section className="generalStudy">
      <h2>Training library</h2>
      <div className="studioGrid">
        {[
          [
            "Lesson",
            BookOpen,
            "Daily training",
            active
              ? "Resume · " +
                daily.index +
                " of " +
                daily.ids.length +
                " complete"
              : "Five puzzles from the general collection",
          ],
          ["Puzzles", Puzzle, "Puzzles", "Choose a skill or resume a set"],
          [
            "Basics",
            ChessKnight,
            "Checkmate basics",
            "Learn how to close the king’s escape routes",
          ],
        ].map(([key, Icon, title, desc]) => (
          <button key={key} aria-label={title} onClick={() => visit(key)}>
            <Icon />
            <ArrowRight />
            <b>{title}</b>
            <span>{desc}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
function Recent({ games, open, Page }) {
  const rows = recent(games).slice(0, 3);
  if (!rows.length) return null;
  return (
    <section className="recentGames">
      <div>
        <h2>Recent reviews</h2>
        <button onClick={() => Page("History")}>
          All reviews <ArrowRight />
        </button>
      </div>
      <div>
        {rows.map((g) => (
          <button key={g.id} onClick={() => open(g)}>
            <small>
              {g.source} · {g.h.Result || "*"}
            </small>
            <strong>
              {g.h.White || "White"} vs {g.h.Black || "Black"}
            </strong>
            <small>
              {g.reviewedAt
                ? new Date(g.reviewedAt).toLocaleDateString()
                : "Reviewed"}{" "}
              <ArrowRight />
            </small>
          </button>
        ))}
      </div>
    </section>
  );
}
function Importer({
  initialSource,
  reviewNow,
  home = false,
  launch,
  open,
  games,
  store,
  Page,
  M,
  notify,
}) {
  const preferred =
    initialSource ||
    ((handles["Lichess.org"]?.at ?? -1) > (handles["Chess.com"]?.at ?? -1)
      ? "Lichess.org"
      : "Chess.com");
  const drafts = useRef({});
  const [source, S] = state(preferred),
    [user, U] = state(handles[preferred]?.name || ""),
    [raw, R] = state(""),
    [error, E] = state(""),
    [busy, A] = state(false),
    [month, Month] = state(new Date().toISOString().slice(0, 7));
  const pgn = source === "PGN";
  const request = useRef(null);
  effect(() => () => request.current?.abort(), []);
  const [batch, Choose] = state([]),
    [selected, Select] = state([]);
  function shift(delta) {
    let d = new Date(month + "-01T00:00Z");
    d.setUTCMonth(d.getUTCMonth() + delta);
    Month(d.toISOString().slice(0, 7));
    Choose([]);
    E("");
  }
  function reset() {
    Choose([]);
    Select([]);
    E("");
  }
  const existing = new Set(games.map((x) => x.id));
  async function submit(e) {
    e.preventDefault();
    E("");
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const report = e.nativeEvent?.submitter?.value === "report";
    if (home && report && !pgn) return launch(source, user.trim());
    A(true);
    try {
      let records;
      if (pgn) records = parse(raw, source, user.trim() || "Guest");
      else if (batch.length)
        records = batch.filter((x) => selected.includes(x.id));
      else {
        const date = new Date(month + "-01T00:00Z"),
          since = date.getTime(),
          until = date.setUTCMonth(date.getUTCMonth() + 1) - 1;
        const chess = source === "Chess.com";
        const player = encodeURIComponent(user.trim());
        const base =
          "https://api.chess.com/pub/player/" +
          player.toLowerCase() +
          "/games/";
        let archive = month.replace("-", "/");
        if (home && chess) {
          const index = await fetch(base + "archives", {
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(15000),
            ]),
          });
          if (!index.ok)
            throw Error(
              index.status === 404
                ? "Check your Chess.com username."
                : "Chess.com archives unavailable (" +
                    index.status +
                    "). Try a PGN file.",
            );
          archive = (await index.json()).archives
            ?.at(-1)
            ?.match(/\d{4}\/\d{2}$/)?.[0];
          if (!archive) throw Error("No public games found for this account.");
        }
        let res = await fetch(
          chess
            ? base + archive
            : "https://lichess.org/api/games/user/" +
                player +
                "?clocks=true&max=100" +
                (home ? "" : "&since=" + since + "&until=" + until),
          {
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(25000),
            ]),
            headers: {
              Accept: chess ? "application/json" : "application/x-chess-pgn",
            },
          },
        );
        if (res.status === 429)
          throw Error(
            "Too many archive requests. Wait one minute before retrying.",
          );
        if (res.status === 404)
          throw Error(
            home
              ? "No games found. Check the username and provider."
              : "No archive for this username and month. Check the provider or try the previous month.",
          );
        if (!res.ok)
          throw Error(
            "Could not load this account (" +
              res.status +
              "). Check the username or try PGN.",
          );
        let batch = chess
          ? (await res.json()).games
              .filter((g) => g.rules === "chess")
              .reverse()
              .map((g) => g.pgn)
          : (await res.text()).replace(/\r\n?/g, "\n").split(/\n(?=\[Event ")/);
        records = [];
        for (let i = 0; i < batch.length; i++) {
          if (controller.signal.aborted) return;
          try {
            records.push(...parse(batch[i], source, user));
          } catch {
            continue;
          }

          if (i % 8 === 7)
            await new Promise((resolve) => setTimeout(resolve, 0));
        }
      }
      if (controller.signal.aborted) return;
      if (!home && !pgn && !batch.length && records.length) {
        Choose(records);
        Select(records.filter((x) => !existing.has(x.id)).map((x) => x.id));
        return;
      }
      if (!records.length)
        throw Error("No standard games found. Check your game source.");
      if (!pgn) remember(source, user, notify);
      const all = new Map(games.map((x) => [x.id, x]));
      const imported = [
        ...new Map(records.map((x) => [x.id, all.get(x.id) || x])).values(),
      ];
      store([
        ...imported,
        ...games.filter((x) => !records.some((y) => y.id === x.id)),
      ]);
      M("");
      if (reviewNow || (home && (report || (pgn && imported.length === 1))))
        open(imported[0]);
      else {
        Page("Games");
        notify(
          imported.length +
            (imported.length === 1 ? " game loaded" : " games loaded"),
        );
      }
    } catch (e) {
      if (controller.signal.aborted) return;
      E(
        e.name === "TimeoutError"
          ? "The provider timed out. Retry or import a PGN file."
          : e.message === "Failed to fetch"
            ? "Provider unavailable. Try again or import a PGN file."
            : e.message,
      );
    } finally {
      if (request.current === controller) A(false);
    }
  }
  return (
    <form onSubmit={submit}>
      <strong className="gameTag">Game review</strong>
      {busy && (
        <button
          type="button"
          onClick={() => {
            request.current?.abort();
            A(false);
          }}
        >
          Cancel import
        </button>
      )}
      <fieldset disabled={busy}>
        <nav>
          {["Chess.com", "Lichess.org", "PGN"].map((x) => (
            <button
              type="button"
              key={x}
              className={source === x ? "selected" : ""}
              onClick={() => {
                drafts.current[source] = user;
                U(drafts.current[x] ?? handles[x]?.name ?? "");
                S(x);
                reset();
              }}
            >
              {x === "PGN" ? (
                <FileText />
              ) : x === "Lichess.org" ? (
                <ChessKnight />
              ) : (
                <ChessPawn />
              )}
              {x}
            </button>
          ))}
        </nav>
        <label htmlFor={home ? "homeUser" : "importUser"}>
          {pgn ? "Username (optional)" : source + " username"}
        </label>
        <input
          id={home ? "homeUser" : "importUser"}
          required={!pgn}
          pattern={pgn ? undefined : "[A-Za-z0-9_\\-]+"}
          title={
            pgn ? undefined : "Letters, numbers, underscores and dashes only"
          }
          value={user}
          onChange={(e) => {
            U(e.target.value);
            reset();
          }}
          placeholder={pgn ? "Your name in the PGN" : "Enter username"}
        />
        {pgn ? (
          <>
            <header>
              PGN content
              <label className="fileButton">
                <Import />
                Import PGN file
                <input
                  type="file"
                  accept=".pgn,.txt"
                  onChange={async (e) => {
                    if (e.target.files[0]) R(await e.target.files[0].text());
                  }}
                />
              </label>
            </header>
            <textarea
              required
              rows="7"
              placeholder="Paste one or more PGN games"
              value={raw}
              onChange={(e) => R(e.target.value)}
            />
          </>
        ) : (
          !home && (
            <label>
              <Btn
                type="button"
                title="Previous month"
                icon={ChevronLeft}
                disabled={!month || busy}
                onClick={() => shift(-1)}
              />
              Archive month
              <input
                required
                type="month"
                value={month}
                onChange={(e) => {
                  Month(e.target.value);
                  reset();
                }}
              />
              <Btn
                type="button"
                title="Next month"
                disabled={!month || busy}
                icon={ChevronRight}
                onClick={() => shift(1)}
              />
            </label>
          )
        )}
        {!!batch.length && (
          <>
            <header>
              {selected.length} selected
              <button
                type="button"
                onClick={() =>
                  Select(
                    selected.length
                      ? []
                      : batch
                          .filter((x) => !existing.has(x.id))
                          .map((x) => x.id),
                  )
                }
              >
                {selected.length ? "Clear" : "Select all"}
              </button>
            </header>
            <div className="archive">
              {batch.map((x) => (
                <label key={x.id}>
                  <input
                    type="checkbox"
                    checked={selected.includes(x.id) || existing.has(x.id)}
                    disabled={existing.has(x.id)}
                    onChange={() =>
                      Select(
                        selected.includes(x.id)
                          ? selected.filter((id) => id !== x.id)
                          : [...selected, x.id],
                      )
                    }
                  />
                  <span>
                    {x.h.White} vs {x.h.Black}
                    <br />
                    <small>
                      {x.h.Date} · {x.h.TimeControl}
                    </small>
                  </span>
                  {existing.has(x.id) ? "Imported" : x.h.Result}
                </label>
              ))}
            </div>
          </>
        )}
        {error && <strong style={{ color: "#ed755e" }}>{error}</strong>}
        <div className="importActions">
          {home && !pgn && user.trim() && (
            <button
              className="gold"
              value="report"
              title="Analyze up to 20 recent games"
            >
              <ChartColumn />
              Get free report
            </button>
          )}
          <button
            disabled={busy || (!!batch.length && !selected.length)}
            className={home && !pgn && user.trim() ? "" : "gold"}
          >
            {busy
              ? "Loading games…"
              : pgn
                ? "Import PGN games"
                : batch.length
                  ? "Import selected games"
                  : "Review games"}{" "}
            <ArrowRight />
          </button>
        </div>
        {pgn && (
          <small>
            You can paste one or multiple PGN games here to import them.
          </small>
        )}
        {!pgn && (
          <div className="shortcuts">
            <small>Try a sample player</small>
            {[
              ["Magnus Carlsen", "MagnusCarlsen", "DrNykterstein"],
              ["GothamChess", "GothamChess", "GothamChess"],
              ["Hikaru", "Hikaru", "Hikaru"],
            ].map(([name, chess, lichess]) => (
              <button
                key={name}
                type="button"
                onClick={() => {
                  U(source === "Lichess.org" ? lichess : chess);
                  reset();
                }}
              >
                <ChessKnight />
                {name}
              </button>
            ))}
          </div>
        )}
      </fieldset>
    </form>
  );
}
function Library({ ready, games, open, M, reviewedOnly }) {
  const libraryKey = scoped("filters" + reviewedOnly);
  const cached = useMemo(() => {
    try {
      return JSON.parse(sessionStorage[libraryKey]) || {};
    } catch {
      return {};
    }
  }, []);
  let [source, S] = state(
      games.some((x) => x.user + " · " + x.source === cached.source) ||
        cached.source === "All accounts"
        ? cached.source
        : reviewedOnly
          ? "All accounts"
          : games[0].user + " · " + games[0].source,
    ),
    [color, chooseColor] = state(cached.color || "Both"),
    [filter, F] = state(cached.filter || "Results"),
    [sort, A] = state(!!cached.sort),
    [pro, P] = state(cached.pro ?? true),
    [query, Q] = state(cached.query || ""),
    [filters, Filters] = state(!!cached.filters);
  const key = (x) => x.user + " · " + x.source;
  const [status, Status] = state(
    cached.status || (reviewedOnly ? "Reviewed" : "All reviews"),
  );
  effect(() => {
    try {
      sessionStorage[libraryKey] = JSON.stringify({
        color,
        pro,
        source,
        filter,
        sort,
        query,
        filters,
        status,
      });
    } catch {}
  }, [source, filter, sort, query, filters, status, color, pro]);
  const [expanded, Expand] = state(false);
  let list = games
    .filter(
      (x) =>
        status === "All reviews" || Boolean(x.data) === (status === "Reviewed"),
    )
    .filter((x) => source === "All accounts" || key(x) === source)
    .map((x) => {
      let { h, user } = x,
        black = h.Black?.toLowerCase() === user.toLowerCase();
      let outcome =
        h.Result === "1/2-1/2"
          ? "Draws"
          : h.Result === "*"
            ? "Unknown"
            : h.Result === (black ? "0-1" : "1-0")
              ? "Wins"
              : "Losses";
      const side = black
        ? "b"
        : h.White?.toLowerCase() === user.toLowerCase()
          ? "w"
          : null;
      const opponent = side ? (black ? "White" : "Black") : null;
      const date = h.UTCDate || h.Date;
      const day = /^\d{4}\.\d{2}\.\d{2}$/.test(date) ? date : "Undated";
      let summary = "",
        score = "",
        brilliant = 0,
        errors = [];
      if (x.data?.length === x.fen.length) {
        const { result, opening } = grades(x, x.data, book);
        summary = opening || h.Opening || "";
        score = side
          ? accuracy(x.moves, result, side)
          : ["w", "b"].map((c) => accuracy(x.moves, result, c)).join(" / ");
        result.forEach((r, i) => {
          if (side && x.moves[i].color !== side) return;
          if (r.grade === 0) brilliant++;
          if (r.grade >= 6 && x.data[i]?.pv?.length) errors.push(i);
        });
      }
      return {
        x,
        h,
        outcome,
        day,
        opponent,
        summary,
        score,
        brilliant,
        errors,
      };
    })
    .filter(
      ({ x, h, outcome, summary, opponent }) =>
        (color === "Both" ||
          opponent === (color === "White" ? "Black" : "White")) &&
        (filter === "Results" || filter === outcome) &&
        [
          h.White,
          h.Black,
          h.Event,
          h.Opening,
          h.ECO,
          h.Date,
          h.TimeControl,
          x.source,
          summary,
        ]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort(
      (a, b) =>
        (sort ? 1 : -1) *
        [a.h.UTCDate || a.h.Date, a.h.UTCTime || a.h.Time]
          .join(" ")
          .localeCompare(
            [b.h.UTCDate || b.h.Date, b.h.UTCTime || b.h.Time].join(" "),
          ),
    );
  const byDate = new Map();
  for (const row of list) {
    if (!byDate.has(row.day)) byDate.set(row.day, []);
    byDate.get(row.day).push(row);
  }
  const reviewed = list.filter((row) => row.score);
  const brilliant = reviewed.reduce((n, row) => n + row.brilliant, 0);
  const practice = reviewed.filter((row) => row.errors.length);
  const totals = (rows) =>
    ["Wins", "Draws", "Losses"]
      .map(
        (s, i) =>
          rows.filter((r) => r.outcome === s).length + ["W", "D", "L"][i],
      )
      .join("  ");
  const dateLabel = (d) =>
    d === "Undated"
      ? "Imported games"
      : new Date(d.replaceAll(".", "-") + "T00:00:00Z").toLocaleDateString(
          "en-US",
          { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" },
        );
  return (
    <>
      <h1>{reviewedOnly ? "Review history" : "My games"}</h1>
      {ready && (
        <div className="coach libraryCoach">
          {practice.length ? (
            <>
              <span>
                Revisit {practice[0].errors.length}{" "}
                {practice[0].errors.length === 1 ? "move" : "moves"} from{" "}
                {practice[0].h.White} vs {practice[0].h.Black}.
              </span>
              <button
                className="gold"
                onClick={() => open(practice[0].x, practice[0].errors[0])}
              >
                <Target />
                Learn from your mistakes
              </button>
            </>
          ) : reviewed.length ? (
            "No mistakes to practice in the selected reviews."
          ) : (
            "Select Analyze on a game to see its accuracy, tactics and key moments."
          )}
        </div>
      )}
      <section className="account">
        <span className="profileIcon">
          {source.endsWith("PGN") ? (
            <FileText />
          ) : source.endsWith("Lichess.org") ? (
            <ChessKnight />
          ) : (
            <ChessPawn />
          )}
        </span>
        <select
          aria-label="Account options"
          value={source}
          onChange={(e) => S(e.target.value)}
        >
          {["All accounts", ...new Set(games.map(key))].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <small>
          {list.length} games ·{" "}
          {list.filter((x) => x.outcome === "Wins").length}W　
          {list.filter((x) => x.outcome === "Losses").length}L
        </small>
      </section>
      <div className="recent">
        {Array.from({ length: Math.max(0, 10 - list.length) }, (_, i) => (
          <span key={i} />
        ))}
        {list
          .slice(0, 10)
          .reverse()
          .map(({ x, h, outcome }) => (
            <button
              title={h.White + " vs " + h.Black}
              className={outcome}
              key={x.id}
              onClick={() => open(x)}
            />
          ))}
      </div>
      <input
        className="gameSearch"
        aria-label="Search games"
        placeholder="Search by player, opening, date or event"
        value={query}
        onChange={(e) => Q(e.target.value)}
      />
      <footer>
        <Btn
          icon={RotateCw}
          onClick={() => {
            chooseColor("Both");
            F("Results");
            Q("");
            Status("All reviews");
            A(false);
          }}
        >
          Reset
        </Btn>
        <Btn className="gold" icon={Import} onClick={() => M("Import games")}>
          Import more games
        </Btn>
        <Btn
          icon={SlidersHorizontal}
          className={filters ? "selected" : ""}
          onClick={() => Filters(!filters)}
        >
          Filters
        </Btn>
      </footer>
      {filters && (
        <div className="filters">
          <button
            disabled={!list.length}
            onClick={() =>
              download(
                "ChessLab-games.pgn",
                list.map(({ x }) => x.raw.trim()).join("\n\n"),
              )
            }
          >
            <Download />
            Export {list.length} games
          </button>
          <select
            aria-label="Playing as"
            value={color}
            onChange={(e) => chooseColor(e.target.value)}
          >
            <option value="Both">Both colors</option>
            <option>White</option>
            <option>Black</option>
          </select>
          <select
            aria-label="Review status"
            value={status}
            onChange={(e) => Status(e.target.value)}
          >
            <option>All reviews</option>
            <option>Reviewed</option>
            <option>Unreviewed</option>
          </select>
          <select
            aria-label="Game result"
            value={filter}
            onChange={(e) => F(e.target.value)}
          >
            {["Results", "Wins", "Losses", "Draws"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <button onClick={() => A(!sort)}>{sort ? "Oldest" : "Newest"}</button>
        </div>
      )}
      {!!reviewed.length && (
        <section className="historyReport">
          <button
            className="plain"
            aria-expanded={expanded}
            onClick={() => Expand(!expanded)}
          >
            <ChartColumn />
            <span>
              Game report
              <small>
                <b>{brilliant}</b> brilliant{" "}
                {brilliant === 1 ? "move" : "moves"} · {reviewed.length}{" "}
                reviewed
              </small>
            </span>
            <span>
              {expanded ? "Hide" : "See report"} <ChevronRight />
            </span>
          </button>
          {expanded && (
            <div className="historyDetail">
              <b>{totals(reviewed)}</b>
              {ready && practice.length > 0 && (
                <p>
                  {practice.reduce((n, r) => n + r.errors.length, 0)} moves to
                  practice across {practice.length}{" "}
                  {practice.length === 1 ? "game" : "games"}
                </p>
              )}
              {reviewed
                .filter((row) => row.brilliant)
                .slice(0, 5)
                .map((row) => (
                  <button key={row.x.id} onClick={() => open(row.x)}>
                    <Badge n={0} />
                    {row.h.White} vs {row.h.Black} · {row.brilliant}
                  </button>
                ))}
            </div>
          )}
        </section>
      )}
      {list.length > 0 && list.length < 10 && (
        <div className="formNote">
          Only {list.length} {list.length === 1 ? "game" : "games"} so far.{" "}
          <button className="plain" onClick={() => M("Import games")}>
            Import more
          </button>{" "}
          to see your last ten results.
        </div>
      )}
      {[...byDate].map(([day, rows], i) => (
        <section className="gameDay" key={day}>
          <header>
            <b>{dateLabel(day)}</b>
            {i === 0 && (
              <button
                className="plain proSwitch"
                role="switch"
                aria-checked={pro}
                onClick={() => P(!pro)}
              >
                Pro View
              </button>
            )}
            <small>{totals(rows)}</small>
          </header>
          {rows.map(
            ({
              x,
              h,
              outcome,
              summary,
              opponent,
              errors,
              score,
              brilliant,
            }) => (
              <div className={"historyRow " + outcome} key={x.id}>
                <div className="game">
                  <span className="profileIcon">
                    {(h[opponent || "White"] || "?")[0]}
                  </span>
                  <div className="gameInfo">
                    <strong>
                      {opponent ? h[opponent] : h.White + " vs " + h.Black}
                    </strong>{" "}
                    {opponent && <small>{h[opponent + "Elo"]}</small>}
                    <small
                      className="lineInfo"
                      title={summary || h.Opening || h.Event}
                    >
                      <Zap />
                      {/^\d+(\+\d+)?$/.test(h.TimeControl)
                        ? (Number(h.TimeControl.split("+")[0]) % 60 === 0
                            ? Number(h.TimeControl.split("+")[0]) / 60 + " min"
                            : h.TimeControl.split("+")[0] + " sec") +
                          (h.TimeControl.includes("+")
                            ? " + " + h.TimeControl.split("+")[1] + "s"
                            : "")
                        : h.TimeControl === "-"
                          ? "Unlimited"
                          : h.TimeControl || "Unknown time"}{" "}
                      · {summary || h.Opening || h.Event} ·{" "}
                      {Math.ceil(x.moves.length / 2)} moves · {h.Result}
                    </small>
                  </div>
                  <span className="resultText">
                    {opponent === "White"
                      ? "Black"
                      : opponent === "Black"
                        ? "White"
                        : "Both"}{" "}
                    ·{" "}
                    {{ Wins: "Win", Losses: "Loss", Draws: "Draw" }[outcome] ||
                      "Unfinished"}
                  </span>
                  {score !== "" && pro && (
                    <b className="accuracyChip" title="Accuracy">
                      {score}
                    </b>
                  )}
                  <button onClick={() => open(x)}>
                    {x.data ? "Review" : "Analyze"}
                  </button>
                </div>
                {pro && score && (
                  <div className="reviewDetail">
                    <ScanSearch />
                    <span>
                      {x.deep ? "Deep game review" : "Game review"}
                      <small>
                        {brilliant} brilliant
                        {ready && errors.length > 0
                          ? " · " + errors.length + " to practice"
                          : ""}
                      </small>
                    </span>
                    {ready && errors.length > 0 && (
                      <button onClick={() => open(x, errors[0])}>
                        <BookOpen />
                        Train {errors.length}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ),
          )}
        </section>
      ))}
      {!!list.length && (
        <button className="moreImport" onClick={() => M("Import games")}>
          <Import />
          Import more games
        </button>
      )}
      {!list.length && <p>No games match these filters.</p>}
    </>
  );
}
createRoot(document.querySelector("#root")).render(<App />);
