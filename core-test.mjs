import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const shot = async (name) => {
    await p.waitForTimeout(300);
    await p.screenshot({ path: "/tmp/" + name + ".png" });
    console.log(
      name,
      await p.evaluate(() => [
        document.body.scrollWidth,
        document.body.scrollHeight,
        document.querySelector(".board")?.offsetWidth,
      ]),
    );
  };
  await p.goto("http://localhost:3050");
  await p.waitForSelector(".quickReview");
  await shot("start");
  await p.fill("textarea", "1. f3 e5 2. g4 Qh4# 0-1");
  const t = Date.now();
  await p.click(".quickReview button");
  await p.waitForSelector(".studyGrid");
  console.log("PGN to board", Date.now() - t, "ms");
  assert(Date.now() - t < 10000);
  await p.keyboard.press("End");
  await p.waitForSelector(".studyText>.gold");
  await shot("review");
  await p.click(".engineDetails summary");
  await shot("engine");
  await p.click(".engineDetails summary");
  await p.click(".graph", { position: { x: 12, y: 15 } });
  await p.click(".reviewTop button:last-child");
  await shot("focus");
  assert.equal(await p.locator(".moveSheet,.graph,.coreNav").count(), 0);
  await p.keyboard.press("Escape");
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("mobile");
  await p.click(".studyText>.gold");
  await shot("drill");
  const best = await p.evaluate(
    () =>
      new Promise((resolve) => {
        const db = indexedDB.open("keyval-store");
        db.onsuccess = () => {
          const read = db.result
            .transaction("keyval")
            .objectStore("keyval")
            .get("games");
          read.onsuccess = () => resolve(read.result[0].data[2].pv[0]);
        };
      }),
  );
  for (const square of [best.slice(0, 2), best.slice(2, 4)])
    await p.click('[data-square="' + square + '"]');
  await p.getByText("Finish", { exact: true }).click();
  await p.getByText("Session complete").waitFor();
  await p.getByText("Progress", { exact: true }).click();
  await shot("progress");
  await p.click(".coreNav div button");
  await shot("startmobile");
  await p.getByText("Drill", { exact: true }).click();
  await p.waitForSelector(".studyGrid");
  await p.click("[title=Settings]");
  await p.getByRole("switch", { name: "Opening lines" }).click();
  await p.keyboard.press("Escape");
  await p.getByText(/No blunders found/).waitFor();
  await p.reload();
  await p.getByText(/No blunders found/).waitFor();
  await p.setViewportSize({ width: 1280, height: 800 });
  const game = '[White "tester"]\n[Black "opponent"]\n\n1. e4 e5 2. Nf3 *';
  await p.route("https://api.chess.com/**", (r) =>
    r.fulfill({
      json: r.request().url().endsWith("/archives")
        ? {
            archives: ["https://api.chess.com/pub/player/tester/games/2026/01"],
          }
        : { games: [{ rules: "chess", pgn: game }] },
    }),
  );
  await p.route("https://lichess.org/**", (r) => r.fulfill({ body: game }));
  for (const platform of ["Chess.com", "Lichess.org"]) {
    await p.click(".coreNav div button");
    await p.selectOption("select", platform);
    await p.fill("textarea", "tester");
    await p.click(".quickReview button");
    await p
      .locator(".reviewTop strong")
      .filter({ hasText: "tester" })
      .waitFor();
    await p.click(".reviewTop button");
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
