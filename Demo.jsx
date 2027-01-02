import React, { useState, useMemo } from "react";
import { Chess } from "chess.js";
import { parse, accuracy, grades } from "./engine.js";
import { Badge, badgeNames } from "./art.jsx";
import raw from "./fixtures/examples.pgn?raw";
import data from "./examples.json";
export function Demo({ Board, opt, book }) {
  const [open, toggle] = useState(false),
    [index, pick] = useState(0),
    [attempt, play] = useState("");
  const games = useMemo(() => parse(raw, "Examples", ""), []);
  const g = games[index],
    i = index ? 2 : 30;
  const { result } = grades(g, data[index], book);
  const fen = g.fen[i],
    best = new Chess(fen).move(data[index][i].pv[0]);
  const solved = attempt === best.lan;
  return (
    <section className="sampleLab">
      <header>
        <span>Demo report</span>
        <small>{index ? "Fool’s mate" : "The Opera Game · 1858"}</small>
      </header>
      <div className="sampleLine">
        <Board
          key={index}
          fen={solved ? best.after : fen}
          opt={opt}
          move={solved ? best : null}
          play={solved ? undefined : play}
        />
        <div>
          <h2>{index ? "Stop the threat" : "Find the finish"}</h2>
          <p aria-live="polite">
            {solved
              ? index
                ? "The king now has an escape square on e2."
                : "After the knight takes the queen, Rd8 is mate."
              : attempt
                ? index
                  ? "Try the e-pawn to make room for your king."
                  : "Look for a queen check that pulls the knight off d7."
                : index
                  ? "White to move. Make room for your king before Black checks on h4."
                  : "White to move. Can you force mate in two?"}
          </p>
          {solved ? (
            <button onClick={() => play("")}>Try again</button>
          ) : (
            <button onClick={() => play(best.lan)}>Show move</button>
          )}
        </div>
      </div>
      <button
        className="demoToggle"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        {open ? "Close demo report" : "Explore demo report"}
      </button>
      {open && (
        <div className="sampleMore">
          <b>White · {accuracy(g.moves, result, "w")}% accuracy</b>
          <p>
            <Badge n={result[i].grade} /> {g.moves[i].san} ·{" "}
            {badgeNames[result[i].grade]}
          </p>
          <p>
            {index
              ? "Playing g4 exposes the diagonal to the king. Black can play Qh4 mate."
              : "Morphy’s queen sacrifice wins by removing the knight guarding d8."}
          </p>
          <button
            onClick={() => {
              pick(1 - index);
              play("");
            }}
          >
            Next example →
          </button>
        </div>
      )}
    </section>
  );
}
