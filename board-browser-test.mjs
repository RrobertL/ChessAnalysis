import { chromium } from "playwright";
import assert from "node:assert/strict";
import { seedReport } from "./report-fixture.mjs";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 920 } });
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  p.setDefaultTimeout(12000);
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const move = async (lan) => {
    for (const s of [lan.slice(0, 2), lan.slice(2)])
      await p.locator(".opSplit [data-square=" + s + "]").click();
  };
  const shot = async (n) => {
    await p.waitForTimeout(300);
    await p.screenshot({ path: "/tmp/lab-" + n + ".png", fullPage: true });
    assert.equal(
      await p.evaluate(() => document.body.scrollWidth),
      p.viewportSize().width,
    );
    console.log(n);
  };
  await p.goto(process.env.TEST_URL || "http://localhost:3050");
  await click("Analysis board");
  await move("e2e4");
  await move("c7c5");
  await p.getByText("Sicilian Defense", { exact: true }).waitFor();
  await p.locator(".opPlan b").filter({ hasText: "Book" }).waitFor();
  await shot("board");
  await click("Previous move");
  await move("e7e5");
  await p
    .getByText("King’s Pawn Game", { exact: true })
    .or(p.locator(".labHistory button").nth(1).filter({ hasText: "e5" }))
    .first()
    .waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("small");
  await p.setViewportSize({ width: 1440, height: 920 });
  await seedReport(p);
  await click("Game review");
  await shot("review");
  await p.locator(".reviewLine button").last().click();
  await p.locator(".freeAnalysisLab").waitFor();
  await p.locator("aside [title=Train]").click();
  await click("Opening trainer");
  await shot("trainer");
  await p.getByRole("searchbox").fill("Italian Game");
  await click("Save Italian Game as Black");
  await shot("search");
  await p.reload();
  await click("Study line");
  await move("e7e5");
  await p.getByText("Play Nc6").waitFor();
  await move("b8c6");
  await click("Test my recall");
  await move("e7e5");
  await p.waitForTimeout(800);
  await move("b8c6");
  await click("Play Stockfish");
  await click("All openings");
  await click("Mastery map");
  await p.locator(".masterTree [data-stage=Learning]").waitFor();
  await shot("mastery");
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("map-mobile");
  await click("Due & missed");
  await p.getByText("No overdue lines or misses.", { exact: false }).waitFor();
  await click("Show all");
  await p.locator(".masterTree [data-stage=Learning]").first().click();
  await p.getByText("Play e5", { exact: true }).waitFor();
  await click("All openings");
  await click("Repertoire");
  await click("Edit repertoire");
  await p.locator(".lineCheck input").first().uncheck();
  await click("Done");
  await p.reload();
  await p.locator(".lineRow").waitFor();
  assert.equal(await p.locator(".opList details").count(), 0);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByRole("searchbox").fill("e4 c5");
  await shot("mobile");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
