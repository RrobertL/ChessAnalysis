import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
let user = "test" + Date.now();
const pgn = readFileSync("fixtures/examples.pgn", "utf8").split(
  '[Event "Audit',
)[1];
const sample = ('[Event "Audit' + pgn)
  .replace("Paul Morphy", "Tester")
  .replace(
    '[Round "-"]',
    '[WhiteElo "1121"]\n[BlackElo "1230"]\n[TimeControl "600"]',
  )
  .replace("f3", "f3 {[%clk 0:00:40]}");
const base = "https://api.chess.com/pub/player/tester/games/";
let p;
async function visit() {
  p = await browser.newPage({ viewport: { width: 1420, height: 980 } });
  p.setDefaultTimeout(10000);
  p.on("pageerror", (e) => console.log("page error", e.message));
  await p.route(base + "**", (r) =>
    r.fulfill({
      json: r.request().url().endsWith("archives")
        ? { archives: [base + "2026/11", base + "2026/12"] }
        : {
            games: Array.from({ length: 10 }, (_, i) => ({
              rules: "chess",
              pgn: sample.replace(
                "2026.12.11",
                "2026." + r.request().url().slice(-2) + "." + (i + 10),
              ),
            })),
          },
    }),
  );
  await p.goto("http://localhost:3000");
}
const click = (label) =>
  p.getByRole("button", { name: label, exact: true }).first().click();
async function login(create) {
  await p.locator(".profileAccess").click();
  if (create) await click("Create a Tempo account");
  await p.locator("[name=name]").fill(user);
  await p.locator("[name=password]").fill("test-secret-" + user);
  await p.screenshot({ path: "/tmp/auth.png" });
  await p.locator(".tempoAuth .gold").click();
  await p.locator(".profileAccess", { hasText: user }).waitFor();
}
try {
  await visit();
  await login(true);
  await p.locator('aside [title="Report"]').click();
  await p.getByLabel("Chess username").fill("Tester");
  await click("Get my report");
  await p.locator(".rpStats").waitFor({ timeout: 60000 });
  await p.screenshot({ path: "/tmp/report.png", fullPage: true });
  assert.equal(await p.locator(".rpResults button").count(), 20);
  await click("Mark lesson read");
  await p.locator(".rpLesson [data-square=g2]").click();
  await p.locator(".rpLesson [data-square=g4]").click();
  await click("Hint");
  const move = await p.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open("keyval-store");
        req.onsuccess = () => {
          const r = req.result
            .transaction("keyval")
            .objectStore("keyval")
            .getAll();
          r.onsuccess = () => {
            const g = r.result.find(
              (a) => Array.isArray(a) && a.length === 20,
            )[0];
            const fen = document.querySelector(
              '.rpLesson .sq[data-square="f3"] img',
            )
              ? 2
              : 0;
            resolve(g.data[fen].pv[0]);
          };
        };
      }),
  );
  for (const square of [move.slice(0, 2), move.slice(2, 4)])
    await p.locator(".rpLesson [data-square=" + square + "]").click();
  await p.getByText(/Correct!/).waitFor();
  await p.getByLabel("Time control").selectOption("Rapid");
  await p.getByLabel("Period").selectOption("7");
  assert.ok((await p.locator(".rpResults button").count()) <= 10);
  await p.getByLabel("Period").selectOption("0");
  console.log(await p.locator(".rpLesson").innerText());
  await click("Tactics");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: "/tmp/mobile.png", fullPage: true });
  console.log(
    "mobile width",
    await p.evaluate(() => document.body.scrollWidth),
  );
  await visit();
  await login(false);
  await p.locator('aside [title="Report"]').click();
  await p.getByText("Lesson complete").waitFor();
  await p.getByText(/2 \/ 3 complete/).waitFor();
  assert.equal(await p.locator(".rpResults button").count(), 20);
  console.log("cross-browser report sync passed");
  await p.locator(".profileAccess").click();
  await click("Sign out");
  await p.locator(".profileAccess", { hasText: "Sign in" }).waitFor();
  user += "other";
  await login(true);
  await p.locator('aside [title="Report"]').click();
  await p.locator(".rpIntro").waitFor();
  assert.equal(await p.getByLabel("Chess username").inputValue(), "");
  console.log("Sign-out and account isolation passed");
} finally {
  console.log((await p.locator("body").innerText()).slice(-550));
  await browser.close();
}
