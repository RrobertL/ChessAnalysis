import { Art } from "./art";
import { acceptable, describeLine } from "./engine";
import { sets, Daily, Insights, Principles } from "./details";
import {
  ChessPawn,
  Pencil,
  Flag,
  Search,
  ChevronDown,
  Wrench,
  FileText,
  Hourglass,
  MonitorDown,
  Palette,
  AudioLines,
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
  House,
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
  LibraryBig,
  GraduationCap,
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
import { worker, parse, names, colors, line, win, grades } from "./engine";
import seeds from "./examples.json";
import "@fontsource-variable/nunito-sans";
import "./style.css";
import "./finish.css";
import { explain } from "./tactics";
const imageSrc = (path) => window.packed?.[path] || path;
function download(name, content) {
  const a = document.createElement("a");
  a.download = name;
  a.href = content
    ? URL.createObjectURL(new Blob([content], { type: "text/plain" }))
    : "/Tempo.html";
  a.click();
  if (content) setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const load = async (path) =>
  window.packed?.[path] ?? (await fetch(path)).text();
const book = new Map(
  (await load("/openings.tsv")).split("\n").map((s) => {
    let [eco, n, p] = s.split("\t");
    return [p?.replace(/\d+\. /g, "")?.trim(), n];
  }),
);
const samples = parse(await load("/examples.pgn"), "Examples", "Paul Morphy");
samples.forEach((g, i) => (g.data = seeds[i]));
let saved = (await get("games").catch(() => [])) || [],
  shared;
for (const sample of samples) {
  const found = saved.find((x) => x.id === sample.id);
  if (found?.data) sample.data = found.data;
}
saved = saved.filter((x) => x.source !== "Examples");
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
const labels = [
  "Sigma",
  "Awesome",
  "Best",
  "Nice",
  "Ok",
  "Theoretical",
  "Strange",
  "Bad",
  "Miss",
  "Clown",
];
const schemes = [
  ["#e8ecf1", "#4c7398"],
  ["#ebeed2", "#779556"],
  ["#f5dfbc", "#b88963"],
  ["#eee", "#888"],
  ["#ecc398", "#97613d"],
  ["#edeff5", "#363f51"],
];
const defaults = {
  live: true,
  depth: 25,
  arrows: true,
  threat: true,
  animate: true,
  sound: false,
  pieces: "tempo",
  palette: 0,
  preset: "Classic",
  custom: labels,
  opening: true,
};
function Badge({ n }) {
  return n == null ? null : (
    <i data-grade={n} style={{ backgroundColor: colors[n] }} title={names[n]}>
      {["!!", "!", "★", "◆", "✓", "▤", "?!", "?", "×", "??"][n]}
    </i>
  );
}
function Btn({ art, icon: I, children, onClick, ...props }) {
  return (
    <button onClick={onClick} {...props}>
      {art ? <Art name={art} /> : I && <I />}
      {children}
    </button>
  );
}
function Modal({ title, close, children }) {
  return (
    <div
      className="shade"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <section className="modal" data-title={title}>
        <header>
          <strong>{title}</strong>
          <Btn icon={X} onClick={close} />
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
  const squares = c
    .board()
    .flat()
    .map((p, i) => ({ p, s: "abcdefgh"[i % 8] + (8 - Math.floor(i / 8)) }));
  if (flip) squares.reverse();
  function click(s) {
    if (!play) return;
    Marks([]);
    let m = legal.find((x) => x.to === s);
    if (m) {
      if (m.promotion) P(m);
      else play(m.lan);
      S("");
    } else S(sel !== s && c.get(s)?.color === c.turn() ? s : "");
  }
  function xy(s) {
    let i = squares.findIndex((x) => x.s === s);
    return [(i % 8) * 100 + 50, Math.floor(i / 8) * 100 + 50];
  }
  return (
    <div
      className="board"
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
            onMouseDown={(e) => {
              if (e.button === 2 && play) origin.current = s;
            }}
            onMouseUp={(e) => mark(e, s)}
            onClick={() => click(s)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              click(s);
            }}
          >
            {active && (
              <span
                className="tint"
                style={{ background: colors[n] || "#f9cd35" }}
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
                draggable={!!play}
                onDragStart={() => S(s)}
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
                  dest && opt.animate && !small
                    ? {
                        "--x": x - a + "%",
                        "--y": y - b + "%",
                        animation: "slide .19s ease-out",
                      }
                    : {}
                }
              />
            )}
            {dest && <Badge n={n} />}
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
                stroke={color === "#ff832c" ? "#71331c" : "none"}
                strokeWidth="1.6"
                d={
                  "M0 -8 H" +
                  (l - 36) +
                  " v-13 L" +
                  (l - 1) +
                  " 0 l-35 21 v-13 H0Z"
                }
              />
              {color === "#ff832c" && (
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
                    d="M0 -14L5 -7V4H10V8H3V14H-3V8H-10V4H-5V-7Z"
                    fill="#253d61"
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
                play(promotion.from + promotion.to + t);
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
const fmt = (r) =>
  !r
    ? "…"
    : r.mate
      ? (r.mate < 0 ? "−" : "") + "M" + Math.abs(r.mate)
      : (r.score > 0 ? "+" : "") + (r.score / 100).toFixed(1);
function Graph({ data, result, pos, go }) {
  let [hover, H] = state(null),
    x = (i) => (100 * i) / result.length,
    y = (r) => 94 - 0.88 * win(r.score),
    pts = data.map((r, i) => x(i) + "," + y(r)).join(" ");
  return (
    <div
      className="graph"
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
                background: colors[n],
              }}
            >
              {["!!", "!", "★", "◆", "✓", "▤", "?!", "?", "×", "??"][n]}
            </span>
          )
        );
      })}
      <div style={{ width: x(pos) + "%" }} />
      {hover != null && (
        <em className="crosshair" style={{ left: x(hover) + "%" }} />
      )}
      {hover != null && data[hover] && (
        <b style={{ left: Math.min(87, Math.max(0, x(hover) - 6)) + "%" }}>
          {data[hover].mate
            ? (data[hover].score / 100).toFixed(1)
            : fmt(data[hover])}
        </b>
      )}
    </div>
  );
}
function App() {
  let [games, G] = state([...(shared ? [shared] : []), ...saved, ...samples]),
    [g, Game] = state(shared || samples[0]),
    [page, Page] = state("Analysis"),
    [pos, I] = state(shared?.start ?? 31),
    [opt, O] = state({
      ...defaults,
      ...(() => {
        try {
          return JSON.parse(localStorage.options || "{}");
        } catch {
          return {};
        }
      })(),
    }),
    [modal, M] = state(""),
    [flip, F] = state(false),
    [branch, B] = state(shared?.branch ?? null),
    [data, D] = state(g.data || []),
    [lines, L] = state([]),
    [depth, Depth] = state(0),
    [mini, Mini] = state(""),
    [version, V] = state(0),
    [practice, T] = state(null),
    [feedback, Msg] = state(""),
    [wide, W] = state(false),
    [compact, C] = state(false),
    [toast, Toast] = state(""),
    [preview, Preview] = state(""),
    [drawer, Drawer] = state(false);
  const [deep, Deep] = state(false),
    [autoplay, Auto] = state(false),
    [edit, Edit] = state(null),
    [days, Days] = state(() => {
      try {
        return JSON.parse(localStorage.tempoDays || "[]");
      } catch {
        return [];
      }
    });
  const [dismissed, Dismiss] = state(g);
  const { moves, h, fen } = g,
    end = moves.length,
    analysis = page === "Analysis",
    review = ["Report", "Analysis", "Insights"].includes(page),
    done = data.length === fen.length;
  effect(() => {
    if (!review) return;
    let today = new Date().toDateString();
    if (!days.includes(today)) {
      let values = [...days, today];
      Days(values);
      try {
        localStorage.tempoDays = JSON.stringify(values);
      } catch {}
    }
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
    const marks = { ...attempts, [pos]: status };
    Attempts(marks);
  }
  const ownColor =
    g.user.toLowerCase() === h.White?.toLowerCase()
      ? "w"
      : g.user.toLowerCase() === h.Black?.toLowerCase()
        ? "b"
        : null;
  const [scope, Scope] = state("Both");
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
    n = branch ? null : result[pos - 1]?.grade,
    live = lines[0],
    score = branch
      ? live ||
        (new Chess(current).isCheckmate()
          ? { score: new Chess(current).turn() === "w" ? -2000 : 2000 }
          : null)
      : r || live;
  let quality =
    opt.preset === "Common"
      ? names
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
              "Disaster",
            ]
          : labels;
  const setOpt = (k, v) => {
    let next = { ...opt, [k]: v };
    O(next);
    try {
      localStorage.options = JSON.stringify(next);
    } catch {
      notify("Settings will last for this session.");
    }
  };
  let timer = useRef(),
    card = useRef(),
    sound = useRef();
  function notify(t) {
    Toast(t);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => Toast(""), 2700);
  }
  function tick() {
    if (!opt.sound) return;
    let a = (sound.current ??= new AudioContext()),
      o = a.createOscillator(),
      v = a.createGain();
    o.frequency.value = 390;
    o.connect(v);
    v.connect(a.destination);
    v.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.07);
    o.start();
    o.stop(a.currentTime + 0.08);
  }
  function store(all) {
    G(all);
    set(
      "games",
      all.filter((x) => x.source !== "Shared"),
    ).catch(() => notify("Storage full. Changes are temporary."));
  }
  function open(x) {
    Attempts({});
    Scope("Both");
    if (x.data?.length !== x.fen.length) x.data = undefined;
    Deep(false);
    Dismiss(null);
    Game(x);
    D(x.data || []);
    I(0);
    Page("Report");
    F(x.h.Black?.toLowerCase() === x.user.toLowerCase());
    B(null);
    T(null);
    M("");
    Drawer(false);
  }
  function go(i, tab = "Analysis") {
    if (practice != null) F(g.h.Black?.toLowerCase() === g.user.toLowerCase());
    I(Math.max(0, Math.min(end, i)));
    B(null);
    T(null);
    Page(tab);
    tick();
  }
  function step(delta, manual = true) {
    if (manual) Auto(false);
    if (branch) {
      B({
        ...branch,
        at: Math.max(0, Math.min(branch.moves.length, branch.at + delta)),
      });
      tick();
    } else go(pos + delta);
  }
  function explore(base, pv, at = 1, title = "Variation") {
    let ms = line(base, pv);
    if (ms.length) {
      Auto(title === "Show moves");
      B({ base, moves: ms, at: Math.min(at, ms.length), title });
      Preview("");
      tick();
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
      let correct = u === r.pv[0];
      if (!correct) {
        let candidate = line(current, [u])[0];
        if (!candidate) return;
        if (candidate.san.endsWith("#")) correct = true;
        else if (moves[pos]?.lan !== u) {
          const check = worker();
          pending.current = check;
          Msg("Checking " + candidate.san + "…");
          const rows = await check.run(current, 3, "depth 16 movetime 1200");
          if (pending.current !== check) return;
          cancelCheck();
          correct = acceptable(rows, u, moves[pos].color);
        }
        if (!correct)
          return Msg(candidate.san + " isn’t the solution. Try again.");
      }
      markAttempt("✓");
      Msg(
        u === r.pv[0]
          ? "Correct!"
          : "Strong alternative. Stockfish accepts this move.",
      );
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
    document.querySelector(".moves .selected")?.scrollIntoView({
      block: "nearest",
      inline: "center",
      behavior: opt.animate ? "smooth" : "instant",
    });
  }, [pos, page]);
  effect(() => {
    if (!review || done) return;
    const w = worker();
    let cancel = false;
    async function scan() {
      let out = [...data];
      for (const f of fen.slice(out.length)) {
        const [row] = await w.run(
          f,
          1,
          deep ? "depth 20 movetime 1800" : "depth 15 movetime 220",
        );
        if (cancel) return;
        if (!row) {
          w.stop();
          notify("Engine stopped. Recompute to try again.");
          return;
        }
        out.push(row);
        D([...out]);
      }
      g.data = out;
      g.deep = deep;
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
    if (!analysis || !opt.live || practice != null) return;
    if (new Chess(current).isGameOver()) {
      L([]);
      return;
    }
    let w = worker();
    w.run(current, 3, "depth " + (depth || opt.depth), L);
    return w.stop;
  }, [current, analysis, opt.live, depth, opt.depth, practice]);
  const average = (color, from = 0, to = end) => {
    let a = result.filter(
      (r, i) =>
        moves[i].color === color && r.acc != null && i >= from && i < to,
    );
    return a.length
      ? (a.reduce((s, r) => s + r.acc, 0) / a.length).toFixed(1)
      : "–";
  };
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
        <small>{h[key + "Elo"] || 0}</small>
        {clock && <strong>{clock}</strong>}
        {h.Result === (color === "w" ? "1-0" : "0-1") && <Crown />}
      </button>
    );
  };
  const graph = <Graph {...{ data, result, pos, go }} />;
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
        disabled={!next && !branch}
        onClick={() => (branch && !next ? B(null) : step(1))}
      >
        {branch && !next ? "Back to game" : "Next"} <ArrowRight />
      </button>
      <Btn
        icon={ChevronRight}
        title="Next move"
        disabled={!next}
        onClick={() => step(1)}
      />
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
    better = alt ? line(fen[pos - 1], best.slice(0, 1))[0]?.san : null;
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
  const message =
    (move && describeLine(move)) ||
    (mate
      ? "Checkmate. The king has no legal escape."
      : n === 0
        ? "Brilliant idea! You leave a piece hanging for "
        : n === 5
          ? "This is a known opening move. " +
            (book.get(
              moves
                .slice(0, pos)
                .map((m) => m.san)
                .join(" "),
            ) || "")
          : n >= 6
            ? detail + (better ? " Consider " + better + " instead." : "")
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
                      : "Ready to review your game?");
  const arrows =
    practice != null
      ? []
      : branch && branch.moves[branch.at]
        ? [[branch.moves[branch.at].lan, "#89c63f"]]
        : analysis && opt.live && opt.arrows
          ? lines.map((l, i) => [
              l.pv[0],
              opt.threat &&
              i === 0 &&
              (n === 0 ||
                l.mate ||
                new Chess(current).get(l.pv[0]?.slice(2, 4)))
                ? "#ff832c"
                : "#8ec636",
            ])
          : [];
  const promo =
    review && opt.opening && opening && dismissed !== g && practice == null;
  const board = (
    <Board {...{ fen: current, flip, opt, move, n, arrows, play }} />
  );
  const highlight = result.findIndex((r) => r.grade === 0),
    share = () => M("Share this move");
  const control = (title, icon, action, active = false) => (
    <Btn
      key={title}
      art={
        [
          "Home",
          "Report",
          "Game Review",
          "Import games",
          "Train",
          "Tools",
          "Settings",
        ].includes(title)
          ? title
          : null
      }
      icon={icon}
      className={active ? "selected" : ""}
      title={title === "Report" ? "Game library" : title}
      onClick={() => {
        Drawer(false);
        action();
      }}
    >
      <span>{title}</span>
    </Btn>
  );
  const table = names.map((name, j) => {
    let count = (color) => {
      let ids = result.flatMap((r, i) =>
        r.grade === j && moves[i].color === color ? [i + 1] : [],
      );
      return (
        <button
          disabled={!ids.length}
          onClick={() => go(ids.find((id) => id > pos) ?? ids[0])}
          style={{ color: ids.length ? colors[j] : "" }}
        >
          {ids.length}
        </button>
      );
    };
    return !wide && [3, 4, 5].includes(j) ? null : (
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
    Deep(isDeep);
    D([]);
    V((v) => v + 1);
    go(0, "Report");
    M("");
  }
  const report = (
    <>
      <div className="scroll report">
        <div className="coach">
          {highlight >= 0 ? (
            <>
              <span>
                You found{" "}
                <b>
                  {result.filter((r) => r.grade === 0).length} brilliant moves
                </b>{" "}
                here. Go on, show someone.
              </span>
              <button
                className="gold"
                onClick={() => {
                  I(highlight + 1);
                  share();
                }}
              >
                <Share2 />
                Share this move
              </button>
            </>
          ) : (
            <>
              {" "}
              {errors.length
                ? "Review " +
                  errors.length +
                  " moments where you could improve."
                : "No major mistakes found."}
            </>
          )}
        </div>
        {graph}
        <div className="triple">
          <b>{h.White}</b>
          <small></small>
          <b>{h.Black}</b>
        </div>
        <div className="triple avatars">
          {["White", "Black"].map((team, i) => (
            <button
              key={team}
              title={h[team]}
              onClick={() => Page("Games")}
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
          className="plain full"
          aria-label={wide ? "Show fewer" : "Show all classifications"}
          title={wide ? "Show fewer" : "Show all classifications"}
          onClick={() => W(!wide)}
        >
          <ChevronDown style={{ transform: wide ? "rotate(180deg)" : "" }} />
        </button>
        <div className="triple big">
          <b>{h.WhiteElo || "–"}</b>Player rating<b>{h.BlackElo || "–"}</b>
        </div>
        <h4>Coach Review</h4>
        {[
          ["Opening", 0, 16],
          ["Middlegame", 16, 60],
          ["Endgame", 60, end],
        ]
          .filter(([, a]) => a < end)
          .map(([name, a, b]) => (
            <div className="triple" key={name}>
              <b>{average("w", a, b)}</b>
              {name}
              <b>{average("b", a, b)}</b>
            </div>
          ))}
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
        <label>
          Practice moves
          <select value={scope} onChange={(e) => Scope(e.target.value)}>
            <option>Both</option>
            <option value="w">White {ownColor === "w" ? "(you)" : ""}</option>
            <option value="b">Black {ownColor === "b" ? "(you)" : ""}</option>
          </select>
        </label>
        <button className="full" onClick={() => M("Deep review")}>
          <Zap />
          {g.deep ? "Repeat deep review" : "Deep review"}
        </button>
      </div>
      <button className="gold full" onClick={() => go(0)}>
        Start review <ArrowRight />
      </button>
      {errors.length > 0 && (
        <button className="full" onClick={() => train(0)}>
          Learn from your mistakes
        </button>
      )}
    </>
  );
  const insights = <Insights {...{ moves, result, h, average, go }} />;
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
            <code>{fmt(live)}</code>
          </header>
          <div>
            {describeLine(move) ||
              explain(move) ||
              (move
                ? "Follow the continuation below."
                : "Watch the engine’s recommended continuation.")}
          </div>
          <p className="variation">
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
              <Badge n={n} /> <b>{move?.san || "Game review"}</b>{" "}
              {n != null && " is " + quality[n].toLowerCase()}
            </span>
            <code>{fmt(r)}</code>
          </header>
          <div>
            {message.includes(" forks the ") ? (
              <>
                {message.split(" forks the ")[0]}{" "}
                <u onClick={() => M("Fork")}>forks</u> the{" "}
                {message.split(" forks the ")[1]}
              </>
            ) : (
              message
            )}
            {n === 0 &&
              message.endsWith("for ") &&
              (r?.mate ? (
                <u onClick={() => M("Checkmate finish")}>mate.</u>
              ) : (
                "a stronger attack."
              ))}
          </div>
          <footer>
            {!pos ? (
              <button className="gold" onClick={() => go(1)}>
                Let’s go <ArrowRight />
              </button>
            ) : (
              <>
                {!mate && solution.length > 0 && (
                  <button
                    onClick={() => explore(current, solution, 0, "Show moves")}
                  >
                    <Art name="Show" />
                    <span>
                      Show
                      <br />
                      moves
                    </span>
                  </button>
                )}
                {alt && (
                  <button
                    onClick={() =>
                      explore(fen[pos - 1], best, 1, "Best alternative")
                    }
                  >
                    <Art name="Best" />
                    Best
                  </button>
                )}
                <button className="gold" onClick={share}>
                  <Art name="Share" />
                  Share
                </button>
              </>
            )}
          </footer>
        </>
      )}
    </div>
  );
  const engine = (
    <>
      <header className="depth">
        <button
          title="Go deeper"
          disabled={!opt.live || (depth || opt.depth) >= 35}
          onClick={() => Depth((depth || opt.depth) + 5)}
          style={{
            "--pct": (100 * (live?.d || 0)) / (depth || opt.depth) + "%",
          }}
        >
          <code>
            {live?.d || 0}
            {(depth || opt.depth) < 35 ? " +" : ""}
          </code>
        </button>
        <Btn
          title="Live engine"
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
      className={
        "app " +
        (opt.light ? "light " : "") +
        (compact ? "compact " : "") +
        (drawer ? "drawer " : "") +
        (promo ? "withCourse " : "") +
        (practice != null ? "training" : "")
      }
    >
      <Btn icon={Menu} className="menu" onClick={() => Drawer(!drawer)} />
      <aside>
        <header>
          <strong>TEMPO</strong>
          <Btn
            icon={compact ? ChevronsRight : ChevronsLeft}
            onClick={() => {
              C(!compact);
              Drawer(false);
            }}
          />
        </header>
        {control("Home", House, () => Page("Home"), page === "Home")}
        <hr />
        {control("Report", ChartColumn, () => Page("Games"), page === "Games")}
        {control("Train", Target, () => M("Train"), review)}
        {control("Tools", Wrench, () => M("Tools"))}
        <hr />
        {control("Game Review", LibraryBig, () => go(pos, "Report"))}
        {control("Import games", Import, () => M("Import games"))}
        <button className="plain more" onClick={() => M("Tools")}>
          More <ChevronDown />
        </button>
        <div className="spacer" />
        {control("Settings", Settings, () => M("Game"))}
        <footer className="quick">
          <Btn
            title={opt.sound ? "Mute sound" : "Unmute sound"}
            art="Audio"
            onClick={() => setOpt("sound", !opt.sound)}
          />
          {!window.packed && (
            <Btn
              title="Download offline copy"
              art="Download"
              icon={MonitorDown}
              onClick={() => download("Tempo.html")}
            />
          )}
        </footer>
        <Daily days={days} />
        <button className="gold" onClick={() => M("Import games")}>
          <Import />
          <span>New review</span>
        </button>
        <header>
          <small>●　Stockfish 19</small>
          <Btn
            icon={opt.light ? Moon : Sun}
            title="Switch theme"
            onClick={() => M("Theme")}
          />
        </header>
      </aside>
      {!review ? (
        <main className={page === "Home" ? "library home" : "library"}>
          {page === "Home" ? (
            <>
              <section className="hero">
                <div>
                  <h1>
                    Get better in
                    <br />
                    <mark>15 minutes</mark> a day.
                  </h1>
                  <button className="gold" onClick={() => open(samples[0])}>
                    <ChessKnight />
                    Try the Opera Game <ArrowRight />
                  </button>
                </div>
                <div className="deck">
                  <section>
                    <Board fen={samples[0].fen[19]} opt={opt} small />
                  </section>
                  <button onClick={() => open(samples[1])}>
                    <header>
                      <Target />
                      Fool’s Mate <Check />
                    </header>
                    <Board
                      fen={samples[1].fen[3]}
                      opt={opt}
                      move={samples[1].moves[2]}
                      small
                    />
                  </button>
                </div>
              </section>
              <Importer {...{ games, store, Page, M, notify }} />
              <div className="intro">
                <h2>Free Chess Analysis for Every Game</h2>
                <p>
                  Import your games from Chess.com or Lichess, or paste a PGN.
                  Stockfish runs on your device. Saved reviews stay in this
                  browser.
                </p>
              </div>
            </>
          ) : (
            <Library key={games[0].id} {...{ games, open, M }} />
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
                <div className="evaluation">
                  <div
                    style={{
                      height:
                        (practice != null ? 50 : win(score?.score || 0)) + "%",
                    }}
                  />
                  <b>{practice != null ? "" : fmt(score)}</b>
                </div>
                {board}
              </div>
              <div className="strip">
                <Btn
                  icon={ChevronLeft}
                  disabled={!pos}
                  className="gold"
                  onClick={() => go(pos - 1)}
                />
                <div className="moves">
                  {moves.map((m, i) => (
                    <button
                      key={i}
                      className={pos === i + 1 ? "selected" : ""}
                      onClick={() => go(i + 1)}
                    >
                      {m.san}
                      <Badge n={result[i]?.grade} />
                    </button>
                  ))}
                </div>
                <Btn
                  icon={ChevronRight}
                  disabled={pos === end}
                  className="gold"
                  onClick={() => go(pos + 1)}
                />
              </div>
              {opt.opening && opening && (
                <div className="opening">
                  <button className="plain" onClick={() => M("Opening course")}>
                    <BookOpen />
                    {opening}
                  </button>
                </div>
              )}
            </div>
          </main>
          {promo && (
            <div className="courseStrip">
              <button className="dismiss" onClick={() => Dismiss(g)}>
                <X />
                Dismiss
              </button>
              <span>Let’s go! Learn the opening you just played!</span>
              <button className="gold" onClick={() => M("Opening course")}>
                Learn the {opening.split(":")[0]} <ArrowRight />
              </button>
            </div>
          )}
          <article>
            <nav>
              {[
                ["Report", ChartColumn],
                ["Analysis", Grid],
                ["Insights", Lightbulb],
              ].map(([p, Icon]) => (
                <Btn
                  key={p}
                  art={p}
                  icon={Icon}
                  className={page === p ? "selected" : ""}
                  onClick={() => go(pos, p)}
                >
                  {p}
                </Btn>
              ))}
              <Btn
                art="Settings"
                title="Review settings"
                icon={Settings}
                onClick={() => M("Game")}
              />
            </nav>
            <section className="panel">
              {analysis &&
                opt.animate &&
                n === 0 &&
                !branch &&
                practice == null && (
                  <div
                    className="sparkles"
                    key={"spark" + pos}
                    aria-hidden="true"
                  >
                    {Array.from({ length: 22 }, (_, i) => (
                      <span
                        key={i}
                        style={{
                          "--dx": Math.sin(i * 18.3) * 110 + "px",
                          "--dy": -38 - ((i * 73) % 100) + "px",
                          "--r": i * 179 + "deg",
                          animationDelay: (i % 5) * 0.045 + "s",
                        }}
                      />
                    ))}
                  </div>
                )}
              {!done && (
                <div>
                  {deep ? "Deep review" : "Reading moves"} · {data.length} /{" "}
                  {fen.length}
                  {deep && (
                    <button onClick={() => rescan(false)}>
                      Use normal analysis
                    </button>
                  )}
                  <progress value={data.length} max={fen.length} />
                </div>
              )}
              {practice != null ? (
                <>
                  <div className="coach">
                    <header>
                      <span>
                        <Badge n={branch ? 2 : result[pos].grade} />{" "}
                        <b>{branch ? move?.san : moves[pos].san}</b>{" "}
                        {branch
                          ? "is a solution"
                          : "is " + quality[result[pos].grade].toLowerCase()}
                      </span>
                      <small>
                        {practice + 1} / {errors.length}
                      </small>
                    </header>
                    <p>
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
                        explore(current, solution);
                        markAttempt("◉");
                        Msg("Best move · " + line(current, solution)[0].san);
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
                    {branch ? "Next mistake" : "Skip this one"}
                  </button>
                  <button onClick={() => go(pos, "Report")}>
                    Back to game
                  </button>
                </>
              ) : analysis ? (
                <>
                  {coaching}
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
                    Analyzing positions…
                    <progress max={fen.length} value={data.length} />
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
      {modal === "Tools" && (
        <Modal title="Tools" close={() => M("")}>
          {control("Game library", LibraryBig, () => {
            M("");
            Page("Games");
          })}
          {control("Import games", Import, () => M("Import games"))}
          {control("Export PGN", FileText, () => download("game.pgn", g.raw))}
          {!window.packed &&
            control("Download offline copy", MonitorDown, () =>
              download("Tempo.html"),
            )}
          {control("Review settings", Settings, () => M("Game"))}
          {control("Deep review", Zap, () => M("Deep review"))}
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
              {control(
                opt.sound ? "Mute sound" : "Unmute sound",
                opt.sound ? VolumeX : Volume2,
                () => setOpt("sound", !opt.sound),
              )}
              {control("Recompute analysis", RotateCw, () => {
                Deep(false);
                D([]);
                V(version + 1);
                go(0);
                M("");
              })}
              {control("Share game", Share2, share)}
            </>
          ) : modal === "Review" ? (
            <>
              {Object.entries({
                live: "Live engine",
                arrows: "Show best moves",
                depth: "Engine depth",
                opening: "Opening course",
                animate: "Board animations",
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
                          if (k === "opening") Dismiss(null);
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
                  {[1, 3, 0, 2, 4, 5].map((i) => {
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
                          ["Blue", "Green", "Sand", "Gray", "Wood", "Midnight"][
                            i
                          ]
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
                      title={set}
                      className={opt.pieces === set ? "selected" : ""}
                      onClick={() => setOpt("pieces", set)}
                    >
                      <img alt={set} src={imageSrc("/" + set + "/wN.svg")} />
                    </button>
                  ))}
                </div>
              </section>
              <section className="choices">
                ◆　Quality names
                <div className="presets">
                  {["Classic", "Common", "Tushi’s way", "Custom"].map((t) => (
                    <button
                      className={opt.preset === t ? "selected" : ""}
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
                    <div key={j} style={{ color: colors[j] }}>
                      <Badge n={j} />
                      {edit === j ? (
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
          <Importer {...{ games, store, Page, M, notify }} />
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
                    ? "https://tempo-chess-review-2612.easymarch9.chatgpt.site/"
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
  return <span className="grid" />;
}
function Importer({ games, store, Page, M, notify }) {
  const [source, S] = state("Chess.com"),
    [user, U] = state(""),
    [raw, R] = state(""),
    [error, E] = state(""),
    [busy, A] = state(false),
    [month, Month] = state(new Date().toISOString().slice(0, 7));
  const pgn = source === "PGN";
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
    A(true);
    try {
      let records;
      if (pgn) records = parse(raw, source, user);
      else if (batch.length)
        records = batch.filter((x) => selected.includes(x.id));
      else {
        const date = new Date(month + "-01T00:00Z"),
          since = date.getTime(),
          until = date.setUTCMonth(date.getUTCMonth() + 1) - 1;
        const chess = source === "Chess.com";
        let res = await fetch(
          chess
            ? "https://api.chess.com/pub/player/" +
                user.toLowerCase() +
                "/games/" +
                month.replace("-", "/")
            : "https://lichess.org/api/games/user/" +
                user +
                "?clocks=true&max=100&since=" +
                since +
                "&until=" +
                until,
          {
            signal: AbortSignal.timeout(25000),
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
            "No archive for this username and month. Check the provider or try the previous month.",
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
          : (await res.text()).split(/\n(?=\[Event ")/);
        records = batch.flatMap((p) => {
          try {
            return parse(p, source, user);
          } catch {
            return [];
          }
        });
      }
      if (!pgn && !batch.length && records.length) {
        Choose(records);
        Select(records.filter((x) => !existing.has(x.id)).map((x) => x.id));
        return;
      }
      if (!records.length)
        throw Error("No standard games found. Try another month.");
      const all = new Map(games.map((x) => [x.id, x]));
      store([
        ...records.map((x) => all.get(x.id) || x),
        ...games.filter((x) => !records.some((y) => y.id === x.id)),
      ]);
      M("");
      Page("Games");
      notify(records.length + " games loaded");
    } catch (e) {
      E(
        e.message === "Failed to fetch"
          ? "Provider unavailable. Try again or import a PGN file."
          : e.message,
      );
    } finally {
      A(false);
    }
  }
  return (
    <form onSubmit={submit}>
      <strong className="gameTag">Game Review</strong>
      <fieldset disabled={busy}>
        <nav>
          {["Chess.com", "Lichess.org", "PGN"].map((x) => (
            <button
              type="button"
              key={x}
              className={source === x ? "selected" : ""}
              onClick={() => {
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
        Username
        <input
          required
          pattern={"[A-Za-z0-9_\\-]+"}
          title="Letters, numbers, underscores and dashes only"
          value={user}
          onChange={(e) => {
            U(e.target.value);
            reset();
          }}
          placeholder="Enter username"
        />
        {pgn ? (
          <>
            <header>
              PGN Content
              <label className="fileButton">
                <Import />
                Import PGN File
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
        <button
          disabled={busy || (!!batch.length && !selected.length)}
          className="gold"
        >
          {busy
            ? "Loading games…"
            : pgn
              ? "Import PGN Games"
              : batch.length
                ? "Import selected games"
                : "Review Games"}{" "}
          <ArrowRight />
        </button>
        {pgn && (
          <small>
            You can paste one or multiple PGN games here to import them.
          </small>
        )}
        <div className="shortcuts">
          {[
            ["Magnus Carlsen", "MagnusCarlsen", "DrNykterstein"],
            ["GothamChess", "GothamChess", "GothamChess"],
            ["Hikaru", "Hikaru", "Hikaru"],
          ].map(([name, chess, lichess]) => (
            <button
              key={name}
              type="button"
              onClick={() => {
                if (pgn) S("Chess.com");
                U(source === "Lichess.org" ? lichess : chess);
                reset();
              }}
            >
              <ChessKnight />
              {name}
            </button>
          ))}
        </div>
      </fieldset>
    </form>
  );
}
function Library({ games, open, M }) {
  let [source, S] = state(
      games[0].source === "Examples"
        ? "All accounts"
        : games[0].user + " · " + games[0].source,
    ),
    [filter, F] = state("Results"),
    [sort, A] = state(false),
    [pro, P] = state(true),
    [query, Q] = state(""),
    [filters, Filters] = state(false);
  const key = (x) => x.user + " · " + x.source;
  const [status, Status] = state("All reviews");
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
      let summary = "";
      if (pro && x.data) {
        const { result, opening } = grades(x, x.data, book);
        summary = opening ? opening + " · " : "";
        summary += ["w", "b"]
          .map((color) => {
            let rows = result.filter(
              (r, i) => x.moves[i].color === color && r.acc != null,
            );
            return rows.length
              ? (rows.reduce((s, r) => s + r.acc, 0) / rows.length).toFixed(1) +
                  "%"
              : "–";
          })
          .join(" / ");
      }
      return { x, h, outcome, summary };
    })
    .filter(
      ({ x, h, outcome }) =>
        (filter === "Results" || filter === outcome) &&
        [h.White, h.Black, h.Event]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) => (sort ? 1 : -1) * String(a.h.Date).localeCompare(b.h.Date));
  return (
    <>
      <section className="account">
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
        {list.slice(0, 10).map(({ x, h, outcome }) => (
          <button
            title={h.White + " vs " + h.Black}
            className={outcome}
            key={x.id}
            onClick={() => open(x)}
          />
        ))}
      </div>
      <footer>
        <Btn
          icon={RotateCw}
          onClick={() => {
            F("Results");
            Q("");
            Status("All reviews");
            A(false);
          }}
        >
          Reset
        </Btn>
        <Btn icon={Import} onClick={() => M("Import games")}>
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
                "Tempo-games.pgn",
                list.map(({ x }) => x.raw.trim()).join("\n\n"),
              )
            }
          >
            <Download />
            Export {list.length} games
          </button>
          <select value={status} onChange={(e) => Status(e.target.value)}>
            <option>All reviews</option>
            <option>Reviewed</option>
            <option>Unreviewed</option>
          </select>
          <input
            placeholder="Find player or event"
            value={query}
            onChange={(e) => Q(e.target.value)}
          />
          <select value={filter} onChange={(e) => F(e.target.value)}>
            {["Results", "Wins", "Losses", "Draws"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <button onClick={() => A(!sort)}>{sort ? "Oldest" : "Newest"}</button>
        </div>
      )}
      <header>
        <small>Game library</small>
        <button className={pro ? "selected" : ""} onClick={() => P(!pro)}>
          Pro View
        </button>
      </header>
      {list.map(({ x, h, outcome, summary }, i) => (
        <section className={"game " + outcome} key={i}>
          <strong
            style={{
              color:
                outcome === "Wins"
                  ? "#65c589"
                  : outcome === "Losses"
                    ? "#eb745e"
                    : "inherit",
            }}
          >
            {h.Result}
          </strong>
          <div>
            {h.White} {h.WhiteElo} vs {h.Black} {h.BlackElo}
            {pro && (
              <small>
                {h.Date} · {x.source} · {h.Opening || h.Event} ·{" "}
                {Math.ceil(x.moves.length / 2)} moves {h.TimeControl}
                <br />
                {summary}
              </small>
            )}
          </div>
          <button onClick={() => open(x)}>
            {x.data ? "Review" : "Analyze"} <ChevronRight />
          </button>
        </section>
      ))}
      {!list.length && <p>No games match these filters.</p>}
    </>
  );
}
createRoot(document.querySelector("#root")).render(<App />);
