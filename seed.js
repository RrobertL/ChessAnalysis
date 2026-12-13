import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { readFileSync, writeFileSync } from "node:fs";
import { parse, engine } from "./engine.js";
let p = spawn(
  "node",
  ["node_modules/stockfish/bin/stockfish-19-lite-single.js"],
  { stdio: ["pipe", "pipe", "inherit"] },
);
let run = engine(
  (s) => p.stdin.write(s + "\n"),
  (f) => createInterface({ input: p.stdout }).on("line", f),
);
let results = [];
for (let g of parse(readFileSync("fixtures/examples.pgn", "utf8"))) {
  let data = [];
  for (let fen of g.fen)
    data.push((await run(fen, 1, "depth 15 movetime 550"))[0]);
  results.push(data);
}
writeFileSync("examples.json", JSON.stringify(results));
p.kill();
