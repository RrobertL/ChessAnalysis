import React, { useState } from "react";
import { Chess } from "chess.js";
import {
  Gauge,
  Target,
  BookOpen,
  ChessKnight,
  ChessPawn,
  ChartSpline,
  Shield,
  ChevronRight,
  TriangleAlert,
  Flame,
  Flag,
  Lightbulb,
} from "lucide-react";
export const sets = [
  "tempo",
  "walnut",
  "merida",
  "cburnett",
  "honey",
  "fantasy",
  "chessnut",
  "spatial",
  "slate",
  "celtic",
  "shapes",
];
export function Principles({ moves, result, side, go }) {
  let ids = moves.flatMap((m, i) => (m.color === side ? [i] : []));
  let early = ids.slice(0, 10),
    last = early.at(-1);
  if (last == null) return null;
  const castle = early.find((i) => moves[i].san.startsWith("O-"));
  const center = early.find((i) =>
    ["e4", "d4", "e5", "d5"].includes(moves[i].to),
  );
  const develop = early.filter(
    (i) =>
      "nb".includes(moves[i].piece) &&
      moves[i].from.endsWith(side === "w" ? "1" : "8"),
  );
  const losses = ids.filter((i) => result[i].grade >= 6);
  const check = losses.find((i) => result[i].grade === 9);
  const trade = losses.find((i) => moves[i].captured);
  const rows = [
    [
      ChessKnight,
      "Develop pieces",
      develop[0] ?? last,
      develop.length >= 2,
      develop.length +
        " minor-piece moves from the back rank in your first " +
        early.length +
        " turns.",
    ],
    [
      Target,
      "Control the center",
      center ?? last,
      center != null,
      center != null
        ? "You occupied a central square."
        : "Look for ways to occupy or attack the four central squares.",
    ],
    [
      Shield,
      "Castle early",
      castle ?? last,
      castle != null,
      castle != null
        ? "You castled within your first ten turns."
        : "Check whether castling would put your king on a safer square.",
    ],
    [
      Lightbulb,
      "Check threats",
      check ?? ids.at(-1),
      check == null,
      check != null
        ? "Review this blunder and look for your opponent’s best reply."
        : "No blunders detected for this side.",
    ],
    [
      ChessPawn,
      "Trade wisely",
      trade ?? ids.at(-1),
      trade == null,
      trade != null
        ? "This capture gave up winning chances. Check the recapture before trading."
        : "No captures were flagged as errors.",
    ],
  ];
  return (
    <div className="principles">
      <header>
        Principles
        <small>
          {side === "w" ? "White" : "Black"} · {rows.filter((a) => a[3]).length}{" "}
          / 5
        </small>
      </header>
      <div>
        {rows.map(([Icon, title, id, ok, reason]) => (
          <button key={title} title={reason} onClick={() => go(id + 1)}>
            <Icon />
            {title}
            <b style={{ color: ok ? "#19bd95" : "#ed855e" }}>
              {ok ? "✓" : "!"}
            </b>
            <ChevronRight />
          </button>
        ))}
      </div>
    </div>
  );
}
function spark(points) {
  if (!points.length) return "";
  let path = "M" + points[0];
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i],
      [a, b] = points[i - 1],
      mid = (x + a) / 2;
    path += " C" + mid + "," + b + " " + mid + "," + y + " " + x + "," + y;
  }
  return path;
}
export function Insights({ moves, result, h, average, go, stages, ownColor }) {
  const [side, S] = useState(ownColor || "w");
  const [hover, H] = useState(null);
  const series = ["w", "b"].map((c) =>
    result.flatMap((r, i) => (moves[i].color === c ? [{ ...r, i }] : [])),
  );
  const metrics = [
    [Target, "Accuracy", average(side)],
    ...stages.map(([name, a, b], i) => [
      [BookOpen, ChessKnight, ChessPawn][i],
      name,
      average(side, a, b),
    ]),
    [
      TriangleAlert,
      "Blunders",
      series[side === "w" ? 0 : 1].filter((r) => r.grade === 9).length,
    ],
  ];
  let best = metrics
    .slice(1, 4)
    .filter((m) => isFinite(+m[2]))
    .sort((a, b) => b[2] - a[2])[0];
  return (
    <div className="scroll insights">
      <div className="coach">
        {best
          ? "Your strongest phase was the " +
            best[1].toLowerCase() +
            " at " +
            best[2] +
            "% accuracy. Select a point on the chart to revisit the position."
          : "No moves for this side."}
      </div>
      <h3>
        <Gauge />
        Where you stand this game
      </h3>
      <div className="sides">
        {[h.White, h.Black].map((name, j) => (
          <button
            key={j}
            className={(side === "w" ? 0 : 1) === j ? "selected" : ""}
            onClick={() => S(j ? "b" : "w")}
          >
            {name}
          </button>
        ))}
      </div>
      {metrics.map(([Icon, label, v], i) => (
        <div key={label} className="metric">
          <Icon />
          {label}
          <div>
            <span
              style={{
                width:
                  (i === 4
                    ? Math.min(
                        100,
                        (v * 100) /
                          Math.max(1, series[side === "w" ? 0 : 1].length),
                      )
                    : +v || 0) + "%",
              }}
            />
          </div>
          <b>
            {v}
            {i !== 4 && v !== "–" ? "%" : ""}
          </b>
        </div>
      ))}
      <h3>
        <ChartSpline />
        Accuracy per move
      </h3>
      <header>
        {[h.White, h.Black].map((name, i) => (
          <span key={i}>
            <small>{name}</small> {average(i ? "b" : "w")}
          </span>
        ))}
      </header>
      <svg viewBox="0 0 320 118" onMouseLeave={() => H(null)}>
        {series.map((rows, j) => {
          const dots = rows.map((r, k) => [
            6 +
              (308 * k) /
                Math.max(1, series[0].length - 1, series[1].length - 1),
            106 - r.acc,
          ]);
          return (
            <g key={j}>
              <path
                d={spark(dots)}
                fill="none"
                stroke={j ? "#999" : "#ffc027"}
                strokeWidth="2"
              />
              {dots.map(([x, y], k) => (
                <circle
                  key={k}
                  cx={x}
                  cy={y}
                  r="5"
                  fill={hover?.i === rows[k].i ? "#17c49b" : "transparent"}
                  onMouseEnter={() => H(rows[k])}
                  onClick={() => go(rows[k].i + 1)}
                />
              ))}
            </g>
          );
        })}
      </svg>
      {hover && (
        <center>
          {moves[hover.i].san} · {hover.acc.toFixed(1)}%
        </center>
      )}
      <Principles {...{ moves, result, side, go }} />
    </div>
  );
}
const day = (d) => d.toDateString();
export function reviewStreak(days) {
  let streak = 0;
  for (let d = new Date(); days.includes(day(d)); d.setDate(d.getDate() - 1))
    streak++;
  return streak;
}
export function Daily({ days }) {
  const today = new Date(),
    streak = reviewStreak(days);
  return (
    <section className="stats">
      <header>
        <b>
          <Flame aria-hidden="true" /> {streak}
        </b>
        <small>DAY STREAK</small>
      </header>
      <div>
        {"MTWTFSS".split("").map((s, i) => {
          const d = new Date();
          d.setDate(today.getDate() - ((today.getDay() + 6) % 7) + i);
          return (
            <div
              key={i}
              aria-current={day(d) === day(today) ? "date" : undefined}
              title={day(d)}
            >
              <span className={days.includes(day(d)) ? "lit" : ""} />
              {s}
            </div>
          );
        })}
      </div>
    </section>
  );
}
