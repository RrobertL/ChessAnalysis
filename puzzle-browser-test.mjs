import { seedReport } from "./report-fixture.mjs";
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const bank = JSON.parse(readFileSync("public/puzzles.json"));
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  await p.clock.setFixedTime(new Date(2026, 0, 1, 12));
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(12000);
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const get = () => p.evaluate(() => JSON.parse(localStorage.puzzleBook1));
  const shot = async (name) => {
    await p.waitForTimeout(400);
    await p.screenshot({ path: "/tmp/ps-" + name + ".png", fullPage: true });
    assert.equal(
      await p.evaluate(() => document.body.scrollWidth),
      p.viewportSize().width,
      name,
    );
  };
  await seedReport(p);
  await p.goto((process.env.TEST_URL || "http://localhost:3050") + "/#puzzles");
  await p.locator(".skillGrid").waitFor();
  await shot("hub");
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("mobile");
  await p.locator(".skillGrid button").nth(1).click();
  await click("Hint");
  await click("Save puzzle");
  await shot("solve");
  const ids = (await get()).practice.ids;
  await p.reload();
  await click("Resume set");
  const play = async (id) => {
    const moves = bank.find(([key]) => key === id)[2];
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
  };
  for (const id of ids) {
    await play(id);
    await click("Starting position");
    await p.locator(".labMoves button").last().click();
    await click(id === ids.at(-1) ? "See results" : "Next puzzle");
  }
  await shot("recap");
  assert.equal((await get()).clean, 4);
  assert.deepEqual((await get()).saved, [ids[0]]);
  await click("Review mistakes · 1");
  await play(ids[0]);
  await click("See results");
  assert.equal((await get()).missed.length, 0);
  await click("Five fresh puzzles");
  assert.ok((await get()).practice.ids.every((id) => !ids.includes(id)));
  const pending = (await get()).practice;
  await p.reload();
  await p.getByRole("button", { name: /Saved puzzles.*1 saved/ }).click();
  await p.locator(".challenge").waitFor();
  assert.deepEqual((await get()).savedRun.ids, [ids[0]]);
  assert.deepEqual((await get()).practice, pending);
  await p.setViewportSize({ width: 1440, height: 960 });
  await shot("desktop");
  await p.locator('aside [title="Train"]').click();
  await p.locator(".generalStudy button").first().click();
  await p.waitForURL("**/#lesson");
  await p.locator(".challenge").waitFor();
  const daily = (await get()).daily.ids;
  await p.reload();
  await p.locator(".challenge").waitFor();
  assert.deepEqual((await get()).daily.ids, daily);
  await p.clock.setFixedTime(new Date(2026, 0, 4, 12));
  await p.goto((process.env.TEST_URL || "http://localhost:3050") + "/#puzzles");
  await p.reload();
  await p.getByRole("button", { name: /Mistake review.*1 to revisit/ }).click();
  assert.deepEqual((await get()).reviewRun.ids, [ids[0]]);
  assert.deepEqual((await get()).practice, pending);
  assert.deepEqual(errors, []);
  console.log(
    "Multi-move session, hints, scoring, review, reload, new mix and daily stability passed",
  );
} finally {
  await browser.close();
}
