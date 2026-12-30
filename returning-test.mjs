import assert from "node:assert/strict";
import { chromium } from "playwright";
import { readFileSync as read } from "node:fs";
import { parse } from "./engine.js";
import { keyOf, dayKey } from "./report.js";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 920 } });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("pageerror", (e) => console.log(e.message, e.stack?.slice(0, 240)));
  const shot = async (name) => {
    await p.waitForTimeout(400);
    await p.screenshot({ path: "/tmp/aud" + name + ".png" });
    console.log(
      name,
      await p.evaluate(() => [
        document.body.scrollWidth,
        document.body.scrollHeight,
      ]),
    );
  };
  await p.goto(process.env.TEST_URL || "http://localhost:3050");
  await p.waitForSelector("aside");
  await shot("new");
  const raw = read("fixtures/examples.pgn", "utf8"),
    cache = JSON.parse(read("examples.json"));
  const games = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => {
    const j = n % 3 ? 0 : 1,
      g = parse(raw, "Chess.com", "Paul Morphy")[j];
    g.h.Date = dayKey(
      new Date(Date.now() - (n < 4 ? n : n + 3) * 86400000),
    ).replaceAll("-", ".");
    g.h.TimeControl = "600";
    g.id += "-" + n;
    g.reviewedAt = Date.now() - n * 86400000;
    g.data = cache[j];
    return g;
  });
  const saved = {
    keys: games.map(keyOf),
    source: "Chess.com",
    user: "Paul Morphy",
    settings: { speed: "Rapid", minutes: 20, focus: [], goal: 1600 },
    history: {},
    memory: {
      [games[0].fen[2].split(" ").slice(0, 4).join(" ")]: {
        first: "2020-01-01",
        last: "2020-01-01",
        level: 1,
      },
    },
    date: dayKey(),
    done: [],
  };
  await p.evaluate(
    ({ games, saved }) =>
      new Promise((resolve) => {
        localStorage.playerReport2 = JSON.stringify({
          at: Date.now(),
          payload: JSON.stringify(saved),
        });
        const req = indexedDB.open("keyval-store");
        req.onsuccess = () => {
          let tx = req.result.transaction("keyval", "readwrite");
          tx.objectStore("keyval").put(games, "games");
          tx.oncomplete = () => resolve(true);
        };
      }),
    { games, saved },
  );
  await p.reload();
  await p.waitForSelector("aside");
  const nav = async (n) => p.locator('aside [title="' + n + '"]').click();
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const size = async (width) => {
    await p.setViewportSize({ width, height: width === 1440 ? 920 : 844 });
    await p.waitForTimeout(250);
    assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
  };
  await click("Mistake patterns");
  await p.locator(".patternCoach button").waitFor();
  assert.equal(
    await p.locator(".patternExamples .exampleCard").isVisible(),
    false,
  );
  await size(390);
  await shot("patternsM");
  await p.locator(".patternExamples summary").click();
  await p.locator(".patternExamples .exampleCard").waitFor();
  await size(1440);
  await nav("Report");
  await click("Weekly review");
  await p.locator(".weekReport").waitFor();
  await shot("week");
  assert.equal(await p.locator(".returnLine").count(), 2);
  await p.locator(".weekDays button:enabled").first().click();
  await p.locator(".weekChart .returnLine").first().waitFor();
  await click("Earlier week");
  await click("Later week");
  await size(390);
  await shot("weekM");
  await size(1440);
  await p.locator(".returnLine").first().click();
  await p.locator('.sq [data-grade="9"]').waitFor();
  await click("Summary");
  await p.locator(".scoreSheet").waitFor();
  assert.deepEqual(
    await p.locator(".scoreSheet .triple span").allTextContents(),
    [
      "Brilliant",
      "Great",
      "Best",
      "Excellent",
      "Good",
      "Book",
      "Forced",
      "Inaccuracy",
      "Mistake",
      "Miss",
      "Blunder",
    ],
  );
  await shot("summary");
  assert.equal(await p.locator(".scoreSheet .moveMark circle").count(), 11);
  await size(390);
  await shot("summaryM");
  await size(1440);
  await nav("Settings");
  await p.locator(".shade").getByRole("button", { name: "Move guide" }).click();
  await shot("guide");
  assert.equal(await p.locator(".gradeGuide .moveMark").count(), 11);
  await size(390);
  await shot("guideM");
  await size(1440);
  await p.keyboard.press("Escape");
  await nav("Super Coach");
  await click("Repertoire");
  await shot("rep");
  await click("Pin game line");
  await click("Show engine suggestion");
  await shot("suggest");
  await size(390);
  await shot("repM");
  await size(1440);
  await p.getByRole("button", { name: /Retry move/ }).click();
  await p.locator(".practicePane").waitFor();
  await click("← Back");
  await p.locator(".lineStudy").waitFor();
  assert.equal(
    await p
      .locator('[aria-label="Pin game line"]')
      .getAttribute("aria-pressed"),
    "true",
  );
  await p.reload();
  await click("Repertoire");
  assert.equal(
    await p
      .locator('[aria-label="Pin game line"]')
      .getAttribute("aria-pressed"),
    "true",
  );
  await nav("Report");
  await click("Openings");
  await click("My repertoire");
  await p.locator(".lineStudy").waitFor();
  assert.deepEqual(errors, []);
  console.log("Weekly review, carryover, move guide and pinned opening passed");
} finally {
  await b.close();
}
