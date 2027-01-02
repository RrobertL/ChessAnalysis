import { seedReport } from "./report-fixture.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const bank = JSON.parse(readFileSync("public/puzzles.json"));
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.clock.setFixedTime(new Date(2026, 0, 1, 12));
  await seedReport(p);
  const lesson = async () => {
    await p.locator(".mobileDock button:last-child").click();
    await p.locator('aside [title="Daily lesson"]').click();
  };
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await lesson();
  await p.locator(".puzzlePrompt").waitFor();
  const get = () =>
    p.evaluate(() => JSON.parse(localStorage.puzzleBook1).daily);
  const run = await get();
  for (const id of run.ids) {
    const moves = bank.find((row) => row[0] === id)[2];
    for (let i = 0; i < moves.length; i += 2) {
      const u = moves[i];
      for (const sq of [u.slice(0, 2), u.slice(2, 4)])
        await p.locator("[data-square=" + sq + "]").click();
      if (u.length === 5)
        await p.locator(".promote button").nth("qrbn".indexOf(u[4])).click();
      if (i + 2 < moves.length)
        await p
          .locator(".labMoves b")
          .nth(i + 1)
          .waitFor();
    }
    await click(id === run.ids.at(-1) ? "See results" : "Next puzzle");
    if (id === run.ids[0]) {
      await p
        .locator(".lab")
        .getByRole("button", { name: "Home", exact: true })
        .first()
        .click();
      await p.reload();
      await lesson();
      assert.equal((await get()).index, 1);
    }
  }
  await click("Back home");
  await p.locator(".growthHero").waitFor();
  assert.equal(
    await p.evaluate(() => JSON.parse(localStorage.tempoDays).length),
    1,
  );
  await p.clock.setFixedTime(new Date(2026, 0, 2, 12));
  await p.reload();
  await lesson();
  await p.locator(".puzzlePrompt").waitFor();
  const next = await get();
  assert.notEqual(next.group, run.group);
  assert.ok(next.ids.every((id) => !run.ids.includes(id)));
  assert.deepEqual(errors, []);
  console.log("Today, mobile resume, completion, streak and next day passed");
} finally {
  await browser.close();
}
