import { themes, todayTopic, readBook } from "./puzzles.js";
import { starter } from "./daily.js";
import { dayNumber } from "./coaching.js";
import { dayKey } from "./report.js";
import React, { useState, useEffect } from "react";
import { Chess } from "chess.js";
import {
  ArrowRight,
  ArrowUpRight,
  ChessRook,
  ChessKnight,
  BookOpen,
  ChevronLeft,
} from "lucide-react";
import { celebrate } from "./feedback.js";

const forest = Array.from({ length: 76 }, (_, i) => {
  const x = i * 12,
    y = 309 + 51 * Math.sin(i * 0.061 - 1.4) + 21 * Math.cos(i * 0.17);
  return (
    <use
      key={i}
      href="#pine"
      transform={`translate(${x} ${y}) scale(${0.35 + ((i * 17) % 29) / 40})`}
    />
  );
});
export function Landscape() {
  return (
    <svg
      aria-hidden="true"
      className="landscape"
      viewBox="0 0 900 460"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <radialGradient id="sky" cx=".68" cy=".47" r=".66">
          <stop stopColor="#ffebad" />
          <stop offset=".27" stopColor="#ddab6a" />
          <stop offset=".62" stopColor="#518178" />
          <stop offset="1" stopColor="#153631" />
        </radialGradient>
        <linearGradient id="ivory" x2=".85" y2=".4">
          <stop stopColor="#ffffeb" />
          <stop offset=".35" stopColor="#ffe7ad" />
          <stop offset=".75" stopColor="#c69354" />
          <stop offset="1" stopColor="#735135" />
        </linearGradient>
        <linearGradient id="shade" x2=".15" y2="1">
          <stop stopColor="#bd8f53" />
          <stop offset="1" stopColor="#483932" />
        </linearGradient>
        <linearGradient id="veil">
          <stop stopColor="#112e2b" />
          <stop offset=".48" stopColor="#112e2b" stopOpacity="0" />
        </linearGradient>
        <path
          id="pine"
          d="M0 0l-2-19h-16l10-13-7 2 10-17-6 3L0-78l10 34-5-3 10 17-7-2 10 13H2L1 0Z"
        />
      </defs>
      <path fill="url(#sky)" d="M0 0H900V460H0z" />
      <circle cx="605" cy="199" r="128" fill="#ffedb0" />
      {[144, 167, 205].map((r) => (
        <circle
          key={r}
          cx="605"
          cy="199"
          r={r}
          stroke="#fff6cb"
          strokeOpacity=".39"
          fill="none"
        />
      ))}
      <g
        className="flight"
        fill="none"
        stroke="#24463d"
        strokeWidth="2.4"
        strokeLinecap="round"
      >
        <path d="M394 113q10-2 17 5 3-9 15-12M448 84q7-2 11 3 2-6 10-8M441 133q6 0 10 4 3-5 9-6" />
      </g>
      <path
        fill="#a2936b"
        d="M0 281L272 185 352 226 431 175 501 205 525 189 632 245 777 159 813 172 900 99V460H0Z"
      />
      <path
        fill="#667d69"
        d="M0 300L230 139 384 233 442 217 515 251 622 260 752 207 824 159 843 165 900 122V460H0Z"
      />
      <path
        fill="#395f56"
        d="M0 330L201 192 338 238 410 278 505 290 630 271 743 254 817 208 900 184V460H0Z"
      />
      <path fill="#edc984" d="M340 286H757L521 366Z" />
      <g fill="#274e47">
        <path d="M0 229Q397 215 542 308L430 410 0 460ZM900 234L898 458H390Q471 322 900 234" />
        {forest}
      </g>
      <path
        fill="#173b38"
        d="M0 244Q400 257 523 343Q597 291 733 311L900 238V460H0Z"
      />
      <g fill="#112d2b">
        {[328, 372, 400, 815, 842, 885].map((x, i) => (
          <use
            key={x}
            href="#pine"
            transform={`translate(${x} ${384 + (i % 3) * 29}) scale(${1.2 + i * 0.36})`}
          />
        ))}
      </g>
      <path
        fill="#102c29"
        d="M0 370L315 310 525 376 585 346 741 323 900 388V460H0Z"
      />
      <path
        fill="#cca35e"
        d="M665 340Q395 395 590 391T673 460H545Q759 398 566 404T665 340"
      />
      <g transform="translate(537 50) scale(1.06)">
        <path
          fill="url(#shade)"
          stroke="#f0cd87"
          strokeWidth="2"
          d="M53 241C40 187 123 174 119 122L60 157Q44 167 33 152L16 135Q11 128 22 116L74 54 73 16 105 40 133 9 135 41Q228 62 214 227L221 242Z"
        />
        <path
          fill="url(#ivory)"
          d="M48 235C48 191 132 158 118 106Q98 133 54 148L38 148 17 130 23 117 76 55 75 21 103 48 131 15 125 57Q195 72 184 234Z"
        />
        <path
          fill="#eec986"
          d="M79 56L92 63 30 123 19 128 23 117ZM57 222Q76 191 121 153L94 200Z"
        />
        <path
          fill="#64452d"
          d="M73 86L96 74 89 87 78 89ZM31 128L42 115 40 127ZM87 53L80 32 98 48Z"
        />
        <path
          fill="#ffefbe"
          d="M50 235C58 190 130 169 120 110Q147 150 74 209L62 235Z"
        />
        <g fill="none" stroke="#644834" strokeWidth="4">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <path
              key={i}
              d={`M${140 + Math.min(i, 3) * 14} ${54 + i * 23}l${32 - i * 1.6} ${13 - i * 4}`}
            />
          ))}
        </g>
        <path
          fill="url(#ivory)"
          d="M49 229H203Q221 229 211 245H46Q35 243 49 229M49 249H210L233 280H25Z"
        />
        <rect
          fill="url(#ivory)"
          x="19"
          y="278"
          width="219"
          height="19"
          rx="7"
        />
        <path stroke="#fff5cd" strokeWidth="3" d="M50 230H166M26 279H185" />
      </g>
      <path
        fill="#101f20"
        d="M900 370L785 356 540 372 521 395 729 391 751 416 714 460H900Z"
      />
      <path
        fill="#36534a"
        d="M540 372L785 356 821 360 668 374 640 389 521 395Z"
      />
      <path fill="url(#veil)" d="M0 0H900V460H0Z" />
    </svg>
  );
}
export function Welcome(props) {
  const [date, day] = useState(dayKey);
  useEffect(() => {
    const id = setInterval(() => day(dayKey()), 15000);
    return () => clearInterval(id);
  }, []);
  return <DailyWelcome {...props} key={date} date={date} />;
}
function DailyWelcome({
  Board,
  opt,
  report,
  coach,
  review,
  scoped,
  date,
  daily = false,
  leave,
  lesson,
  puzzles,
}) {
  const { name, tip, why, positions } = starter(dayNumber(date));
  const key = scoped("dailyLesson");
  const [record, save] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  });
  const [step, set] = useState(daily ? 0 : null),
    [hint, help] = useState(false),
    [message, say] = useState(""),
    [solution, solve] = useState(null),
    [clean, count] = useState(0);
  function open(n) {
    if (n === null && daily) return leave();
    set(n);
    help(false);
    say("");
    solve(null);
    if (n === 0) count(0);
    window.scrollTo(0, 0);
  }
  const progress = readBook(scoped("puzzleBook1")).daily;
  if (step === null)
    return (
      <div className="welcome">
        <section className="summit">
          <Landscape />
          <div className="summitText">
            <small>
              <span className="beacon" /> PERSONAL CHESS TRAINING
            </small>
            <h1>
              Play a little
              <br />
              <em>smarter.</em>
            </h1>
            <p>
              Find the moments that cost you games. Turn them into short lessons
              on your own board.
            </p>
            <button className="gold" onClick={report}>
              Build my report <ArrowRight />
            </button>
            <button className="homeMix" onClick={puzzles}>
              Explore puzzles <ArrowUpRight />
            </button>
          </div>
        </section>
        <div className="pathTitle">
          <h2>Today’s practice</h2>
          <span>12,000 puzzles · 6 skills</span>
        </div>
        <div className="paths">
          {[
            [
              ChessRook,
              themes[todayTopic(date)][0],
              "Daily lesson · " +
                (progress?.date === date ? progress.results.length : 0) +
                "/5",
              lesson,
            ],
            [BookOpen, "Review a game", "Chess.com, Lichess or PGN", review],
            [
              ChessKnight,
              "Training studio",
              "Practice with Super Coach",
              coach,
            ],
          ].map(([Icon, title, desc, action]) => (
            <button onClick={action} key={title}>
              <i>
                <Icon />
              </i>
              <span>
                <b>{title}</b>
                <small>{desc}</small>
              </span>
              <ArrowUpRight />
            </button>
          ))}
        </div>
      </div>
    );
  if (step === 2)
    return (
      <div className="lessonRoom">
        <section className="summit">
          <Landscape />
          <div className="summitText">
            <small>LESSON COMPLETE　 ·　 {clean}/2 FIRST TRY</small>
            <h1>
              Lesson <br />
              <em>unlocked.</em>
            </h1>
            <p>{why} Now find a pattern in your own games.</p>
            <button className="gold" onClick={report}>
              Build my report <ArrowRight />
            </button>
            <button className="plain" onClick={() => open(null)}>
              Back home
            </button>
          </div>
        </section>
      </div>
    );
  const [fen, side, from, to] = positions[step];
  function play(u) {
    const c = new Chess(fen),
      m = c.move(u);
    if (!c.isCheckmate()) {
      help(true);
      say(m.san + " gives the king another turn. " + tip);
      return;
    }
    const score = clean + Number(!hint);
    count(score);
    solve(m);
    celebrate(document.querySelector(".lessonRoom .board"), opt);
    if (step === 1) {
      save({ score, date });
      try {
        localStorage.setItem(key, JSON.stringify({ score, date }));
      } catch {}
    }
  }
  return (
    <div className="lessonRoom">
      <button className="plain" onClick={() => open(null)}>
        <ChevronLeft /> Home
      </button>
      <section className="lessonGrid">
        <Board
          key={step}
          opt={opt}
          fen={solution?.after || fen}
          flip={step === 1}
          move={solution}
          play={solution ? undefined : play}
        />
        <div>
          <small>
            {name.toUpperCase()}　 /　 {step + 1} OF 2
          </small>
          <h2>{solution ? "That’s mate." : side + " to move."}</h2>
          <p role="status">
            {solution
              ? solution.san + " finishes the game. " + why
              : message ||
                (step
                  ? "Same idea, other side. Can you deliver checkmate in one move?"
                  : tip + " Find mate in one.")}
          </p>
          {solution ? (
            <button className="gold" onClick={() => open(step + 1)}>
              {step ? "Finish lesson" : "Try as Black"}
              <ArrowRight />
            </button>
          ) : (
            <button
              className="plain"
              onClick={() => {
                help(true);
                say(
                  hint
                    ? "Play " + from + " to " + to + "."
                    : "Start with the piece on " + from + ". " + tip,
                );
              }}
            >
              {hint ? "Show move" : "Hint"}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
