import { names } from "./engine.js";
import React, { useId } from "react";
const tones = {
  gold: ["#ffdb55", "#ffad00", "#d27600"],
  tile: ["#fff6dd", "#e6dcc9", "#b6a999"],
  blue: ["#849be5", "#4059aa", "#243e85"],
  wood: ["#ecd6b2", "#caad8a", "#836049"],
  red: ["#ff8855", "#eb552b", "#a82a12"],
  teal: ["#5ad8c4", "#12998e", "#08675e"],
  mint: ["#73d7be", "#3da792", "#276f68"],
  iron: ["#faf6e9", "#b6ad9e", "#6e6157"],
};
export function Art({ name }) {
  const id = "t" + useId().replace(/[^\w]/g, "");
  const f = (n) => "url(#" + id + n + ")";
  const rect = (x, y, w, h, t, r = 2) => (
    <rect x={x} y={y} width={w} height={h} rx={r} fill={f(t)} />
  );
  let shape;
  switch (name) {
    case "Home":
      shape = (
        <>
          {rect(6, 15, 20, 15, "tile", 3)}
          <path fill={f("wood")} d="M13 30V23a3 3 0 016 0v7" />
          <path
            d="M3 16L14 4Q16 2 18 4L29 16C32 20 28 23 25 20L16 11 7 20C4 23 0 20 3 16Z"
            fill={f("blue")}
          />
        </>
      );
      break;
    case "Report":
      shape = (
        <>
          {rect(1, 15, 9, 15, "teal")}
          {rect(11, 8, 9, 22, "teal")}
          {rect(21, 1, 9, 29, "gold")}
        </>
      );
      break;
    case "Super Coach":
      shape = (
        <>
          <path d="M3 8l7 7 6-11 6 11 7-7-3 16H6Z" fill={f("gold")} />
          {rect(5, 25, 22, 4, "gold")}
          {[3, 16, 29].map((x) => (
            <circle
              key={x}
              cx={x}
              cy={x === 16 ? 4 : 8}
              r="2.5"
              fill={f("gold")}
            />
          ))}
          <path d="M16 15l3 4-3 3-3-3Z" fill={f("red")} />
        </>
      );
      break;
    case "Puzzles":
      shape = (
        <path
          d="M5 8h7a4.5 4.5 0 1 1 8 0h6v8a4.5 4.5 0 1 0 0 8v5H4V9Z"
          fill={f("gold")}
        />
      );
      break;
    case "Game library":
      shape = (
        <>
          {rect(2, 5, 8, 24, "blue")}
          {rect(11, 3, 8, 26, "teal")}
          <g transform="rotate(-11 25 18)">
            {rect(21, 7, 8, 22, "red")}
            {rect(21, 11, 8, 2, "tile")}
          </g>
          {rect(2, 10, 8, 2, "tile")}
          {rect(11, 8, 8, 2, "tile")}
        </>
      );
      break;
    case "Daily lesson":
    case "Train":
      shape = (
        <>
          {rect(5, 13, 22, 6, "iron")}
          {rect(1, 7, 9, 18, "red", 3)}
          {rect(22, 7, 9, 18, "red", 3)}
        </>
      );
      break;
    case "Tools":
      shape = (
        <>
          <path
            d="M11 2Q3 6 8 16L11 20V28Q16 34 21 28V20L24 15Q29 7 21 2L20 10Q16 13 12 10Z"
            fill={f("mint")}
          />
          {rect(10, 20, 12, 4, "iron")}
          <path d="M8 5Q4 11 10 16" stroke="white" opacity=".28" fill="none" />
        </>
      );
      break;
    case "Game review":
    case "Game Review":
      shape = (
        <>
          {rect(6, 21, 20, 9, "tile", 4)}
          {rect(10, 18, 12, 5, "wood")}
          {rect(14, 9, 4, 12, "iron")}
          <circle cx="16" cy="9" r="7" fill={f("red")} />
        </>
      );
      break;
    case "Import games":
      shape = (
        <>
          {rect(3, 14, 26, 16, "red")}
          {rect(2, 10, 28, 7, "red")}
          <path
            d="M16 10Q1 9 7 3Q11 0 16 10Q21 0 25 3Q31 9 16 10"
            fill="none"
            stroke={f("gold")}
            strokeWidth="3"
          />
          {rect(14, 10, 4, 20, "gold")}
          {rect(2, 15, 28, 3, "gold")}
        </>
      );
      break;
    case "Analysis":
      shape = (
        <g transform="translate(2 4)">
          <path
            d="M2 4Q2 0 6 0H22Q26 0 26 4L28 22Q28 26 24 26H4Q0 26 0 22Z"
            fill={f("teal")}
          />
          <path
            d="M14 1H23Q25 1 25 4L26 11H14ZM2 11H14V21H4Q1 21 1 19Z"
            fill={f("tile")}
          />
          <path d="M1 20H27" stroke="#252525" opacity=".25" />
        </g>
      );
      break;
    case "Insights":
      shape = (
        <>
          {rect(10, 20, 12, 11, "iron", 5)}
          <path
            d="M10 23C10 19 5 18 5 11A11 11 0 0127 11C27 18 22 19 22 23Z"
            fill={f("gold")}
          />
          <path
            d="M9 10Q10 5 15 5"
            stroke="#fff7ba"
            opacity=".5"
            strokeWidth="2"
            fill="none"
          />
          {rect(10, 24, 12, 3, "iron")}
        </>
      );
      break;
    case "Settings":
      shape = (
        <g transform="rotate(1 16 16)">
          {[0, 60, 120].map((a) => (
            <g key={a} transform={"rotate(" + a + " 16 16)"}>
              {rect(12, 1, 8, 30, "blue")}
            </g>
          ))}
          <circle cx="16" cy="16" r="12" fill={f("blue")} />
          <circle cx="16" cy="16" r="6.6" fill={f("tile")} />
          <circle cx="16" cy="16" r="4.4" fill="#252525" />
        </g>
      );
      break;
    case "Share":
      shape = (
        <>
          <path
            d="M24 6L6 16L24 26"
            stroke={f("iron")}
            strokeWidth="4"
            fill="none"
          />
          {[
            [24, 6],
            [6, 16],
            [24, 26],
          ].map(([x, y]) => (
            <circle key={y} cx={x} cy={y} r="5.6" fill={f("tile")} />
          ))}
        </>
      );
      break;
    case "Best":
      shape = (
        <path
          d="M2 8L10 13L16 4L22 13L30 8L26 25Q16 28 6 25Z"
          fill={f("tile")}
        />
      );
      break;
    case "Show":
      shape = (
        <>
          <path
            d="M7 28L10 21L12 13L6 9Q5 2 15 3Q23 2 24 9L20 15L23 22L25 28Z"
            fill={f("teal")}
          />
          <path d="M5 2Q20 0 22 6L22 16L16 13L15 8L11 10Z" fill={f("tile")} />
          {rect(6, 25, 20, 4, "mint")}
        </>
      );
      break;
    case "Audio":
      shape = (
        <g transform="rotate(-26 16 16)">
          {rect(9, 17, 6, 13, "iron")}
          <path d="M3 12L24 4V25L3 19Z" fill={f("gold")} />
          <ellipse cx="24" cy="14.5" rx="5" ry="11" fill={f("tile")} />
          <ellipse cx="25" cy="14.5" rx="3" ry="8" fill={f("gold")} />
        </g>
      );
      break;
    case "Download":
      shape = (
        <>
          {rect(12, 21, 8, 8, "iron")}
          {rect(7, 28, 18, 3, "iron")}
          {rect(1, 3, 30, 22, "tile", 4)}
          {rect(4, 5, 24, 17, "iron")}
          <path d="M13 7H19V14H23L16 21L9 14H13Z" fill={f("gold")} />
        </>
      );
      break;
    default:
      return null;
  }
  return (
    <svg className="art" viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        {Object.entries(tones).map(([k, c]) => (
          <linearGradient id={id + k} key={k} x1="0" y1="0" x2=".4" y2="1">
            {c.map((v, i) => (
              <stop
                key={i}
                offset={i === 0 ? 0 : i === 1 ? 0.55 : 1}
                stopColor={v}
              />
            ))}
          </linearGradient>
        ))}
      </defs>
      {shape}
    </svg>
  );
}

// Lathed graphite study for the training room. Highlights follow each bevel.
export function RookStudy() {
  const id = "rook" + useId().replace(/\W/g, "");
  const metal = "url(#" + id + ")";
  return (
    <svg className="rookStudy" viewBox="0 0 220 230" aria-hidden="true">
      <defs>
        <linearGradient id={id}>
          {[
            "#25252b",
            "#a2a2ac",
            "#333438",
            "#18191c",
            "#101013",
            "#09090c",
            "#17171b",
            "#33343b",
            "#111115",
            "#080809",
            "#34343e",
            "#888495",
          ].map((color, i) => (
            <stop key={i} offset={i / 11} stopColor={color} />
          ))}
        </linearGradient>
        <linearGradient id={id + "t"} x2="0" y2="1">
          <stop stopColor="#aaaab3" />
          <stop offset=".22" stopColor="#44454c" />
          <stop offset="1" stopColor="#121216" />
        </linearGradient>
      </defs>
      <g
        transform="rotate(12 110 115)"
        stroke="#53535d"
        strokeWidth=".7"
        fill={metal}
      >
        <path d="M42 187q0-14 68-14t68 14v11c0 23-136 23-136 0Z" />
        <ellipse cx="110" cy="187" rx="68" ry="15" fill={"url(#" + id + "t)"} />
        <path d="M48 184q2-14 20-22c8-4 76-4 84 0q18 8 20 22c-1 17-123 17-124 0Z" />
        <path d="M61 165q-1-6 6-9c17-6 69-6 86 0q7 3 6 9c0 13-98 13-98 0Z" />
        <path d="M69 156q12-36 10-85h62q-2 49 10 85c0 12-82 12-82 0Z" />
        <path
          d="M78 91q32 8 64 0"
          fill="none"
          stroke="#b099ee"
          strokeOpacity=".74"
          strokeWidth="1.4"
        />
        <path d="M64 67h92l-10 14c-4 10-68 10-72 0Z" />
        <path d="M58 59h104v9c-1 15-103 15-104 0Z" />
        <ellipse cx="110" cy="34" rx="51" ry="11" fill={"url(#" + id + "t)"} />
        <ellipse cx="110" cy="34" rx="37" ry="6" fill="#141419" />
        <path d="M59 34l15 5v12l14 2V41l30 1v12l15-1V41l18-3v11l10-4v15c0 15-102 15-102 0Z" />
        <path
          fill="#696a72"
          d="M59 34l10-5 15 4-10 6ZM88 41l6-6 24 1v6ZM133 41l-4-6 16-3 6 6Z"
        />
        <path
          fill="#101014"
          d="M74 39l10-6v14l-10 4ZM118 42v-6l-5 5v12l5 1ZM151 38l-6-6v12l6 5Z"
        />
      </g>
    </svg>
  );
}

// The numeric engine grades stay stable for saved reviews. Forced is a
// display category only, never an error or a scored decision.
export const badgeNames = [
  ...names.map((name, i) => (i === 5 ? "Book" : name)),
  "Forced",
];
export const badgeColors = [
  "#51e1cd",
  "#87bcff",
  "#aee676",
  "#74d6a0",
  "#b1cfb9",
  "#dfbb90",
  "#ffda73",
  "#ffa15c",
  "#ff91ac",
  "#ff706a",
  "#bbc1dc",
];
export const descriptions = [
  "The top move offers a piece or an exchange that can legally be taken for a material gain.",
  "A standout move that changes the game or beats the alternatives.",
  "The engine’s first choice at the reviewed depth.",
  "Almost as strong as the engine’s first choice.",
  "A sound move with a little room to improve.",
  "A move found in Chesslab’s opening book.",
  "A small drop in your chances.",
  "A costly decision that gives your opponent an opportunity.",
  "A missed chance to press an advantage or finish a mating line.",
  "A large drop in winning chances.",
  "The only legal move. It does not count toward accuracy.",
];
// White symbols on circular fields. Keep the text palette separate for contrast.
const fields = [
  "#00d3c1",
  "#0098f7",
  "#00ba5b",
  "#00c741",
  "#77ca0b",
  "#df8000",
  "#ffa600",
  "#ff7900",
  "#ff433a",
  "#eb0909",
  "#537687",
];
const bang =
  "M45 22H55Q57 22 57 25L54 58H46L43 25Q43 22 45 22ZM50 65a7 7 0 1 0 .01 0Z";
const question =
  "M32 39C32 16 68 15 68 36C68 48 55 48 55 59H44C43 46 56 44 56 36C56 29 44 29 44 39ZM50 65a7 7 0 1 0 .01 0Z";
const star =
  "M48 20Q50 16 52 20L60 37L79 39Q84 40 80 44L66 57L70 76Q71 81 66 79L50 70L34 79Q29 81 30 76L34 57L20 44Q16 40 21 39L40 37Z";
const spark = "M0 -8Q1 -2 8 0Q2 1 0 8Q-1 2 -8 0Q-2 -1 0 -8Z";
const marks = [
  <>
    <path d={bang} transform="translate(-14)" />
    <path d={bang} transform="translate(7)" />
    <path d={spark} transform="translate(80 30)" />
    <path d={spark} transform="translate(87 45) scale(.65)" />
  </>,
  <>
    <path d={bang} />
    <path d={star} transform="translate(56 16) scale(.3)" />
  </>,
  <path d={star} />,
  <path
    fill="none"
    stroke="white"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="7"
    d="M21 51L33 63L60 32 M47 58L53 63L80 32"
  />,
  <path
    fill="none"
    stroke="white"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="11"
    d="M23 51L41 69L77 31"
  />,
  <>
    <path d="M48 32Q43 24 24 27V63Q41 62 48 69ZM52 32Q56 27 60 27V46L65 42L70 46V27H76V63Q59 62 52 69Z" />
    <path
      fill="none"
      stroke="white"
      strokeWidth="3"
      d="M19 32V69Q39 67 46 74H54Q61 67 81 69V32"
    />
  </>,
  <>
    <path d={question} transform="translate(-12) scale(.93 1)" />
    <path d={bang} transform="translate(18)" />
  </>,
  <path d={question} />,
  <path d="M27 17L50 40L73 17L83 27L60 50L83 73L73 83L50 60L27 83L17 73L40 50L17 27Z" />,
  <>
    <path d={question} transform="translate(-16) scale(.92 1)" />
    <path d={question} transform="translate(24) scale(.92 1)" />
  </>,
  <path d="M20 41H54V28Q54 25 57 27L81 48Q83 50 81 52L57 73Q54 75 54 72V59H20Z" />,
];
export function Badge({ n, grade }) {
  if (grade) n = names.indexOf(grade);
  if (n == null || n < 0) return null;
  return (
    <i
      data-grade={n}
      className="moveMark"
      role="img"
      aria-label={badgeNames[n]}
      title={badgeNames[n] + " · " + descriptions[n]}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="50" fill={fields[n]} />
        <g fill="white">{marks[n]}</g>
      </svg>
    </i>
  );
}
