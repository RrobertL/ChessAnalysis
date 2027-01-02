import React, { useState } from "react";
import { ArrowRight, Clock3, Flag } from "lucide-react";
import { lessons } from "./report.js";

export function Session({
  activeTask: task,
  remaining,
  evidenceGroup: group,
  done,
  completed,
  total,
  Board,
  opt,
  start,
  lesson,
  mark,
  full,
  finish,
  finishLabel,
}) {
  const [reading, read] = useState(false);
  const t = remaining[0],
    complete = completed === total,
    unread = !done.includes("lesson");
  const [title, tip] = task ? lessons[task.subject] : lesson;
  const minutes = task
    ? Math.ceil((task.seconds * remaining.length) / task.drills.length / 60)
    : 2;
  const play = () =>
    t ? start(remaining, task.subject) : complete ? finish() : read(true);
  return (
    <>
      <section className="growthHero sessionLead">
        <div>
          <small>
            Today’s session ·{" "}
            {group?.subject ||
              task?.subject ||
              (complete ? "Complete" : "Lesson")}
          </small>
          <h2>
            {complete
              ? "Today’s plan is complete"
              : group?.title === "Checkmate allowed"
                ? "Stop the mate"
                : group?.title || title}
          </h2>
          {t && (
            <div className="proof">
              {group ? (
                <>
                  {new Set(group.items.map((x) => x.g)).size} of {full.length}{" "}
                  games ·{" "}
                </>
              ) : null}
              {t.m.color === "w" ? "White" : "Black"} to move · Move{" "}
              {Math.floor(t.i / 2) + 1}
            </div>
          )}
          <p>
            {complete
              ? "Check your progress in games and see what to work on next."
              : group?.title === "Checkmate allowed"
                ? "After " +
                  t.m.san +
                  ", your opponent could give mate. Find a move that keeps your king safe."
                : group?.tip || tip}
          </p>
          {!complete && (
            <div className="sessionMeta">
              <Clock3 />
              About {minutes} min{" "}
              {t &&
                " · " +
                  remaining.length +
                  (remaining.length === 1 ? " position" : " positions")}
              <span>
                {completed}/{total} today
              </span>
            </div>
          )}
          <div className="sessionActions">
            <button className="gold" onClick={play}>
              {t
                ? completed
                  ? "Continue training"
                  : "Start training"
                : complete
                  ? finishLabel
                  : "Start lesson"}{" "}
              <ArrowRight />
            </button>
            {t && unread && (
              <button aria-expanded={reading} onClick={() => read(!reading)}>
                {reading ? "Close lesson" : "View lesson"}
              </button>
            )}
          </div>
        </div>
        {t ? (
          <button
            className="studyBoard"
            aria-label="Practice today's position"
            onClick={play}
          >
            <Board small opt={opt} fen={t.m.before} flip={t.m.color === "b"} />
          </button>
        ) : (
          <Flag className="finishFlag" />
        )}
      </section>
      {reading && unread && (
        <section className="growthPanel homeLesson">
          <h2>{lesson[0]}</h2>
          <p>{lesson[1]}</p>
          <button
            onClick={() => {
              mark();
              read(false);
            }}
          >
            Mark lesson read
          </button>
        </section>
      )}
    </>
  );
}
