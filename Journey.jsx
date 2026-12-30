import { starter } from "./daily.js";
import { dayNumber } from "./coaching.js";
import { dayKey } from "./report.js";
import React, { useState, useEffect } from "react";
import { Chess } from "chess.js";
import { ArrowRight, ChevronLeft } from "lucide-react";
import { celebrate } from "./feedback.js";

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
  scoped,
  date,

  leave,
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
  const [step, set] = useState(0),
    [hint, help] = useState(false),
    [message, say] = useState(""),
    [solution, solve] = useState(null),
    [clean, count] = useState(0);
  function open(n) {
    if (n === null) return leave();
    set(n);
    help(false);
    say("");
    solve(null);
    if (n === 0) count(0);
    window.scrollTo(0, 0);
  }
  if (step === 2)
    return (
      <div className="lessonRoom">
        <section className="summit">
          <div className="summitText">
            <small>LESSON COMPLETE　 ·　 {clean}/2 FIRST TRY</small>
            <h1>Lesson complete</h1>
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
