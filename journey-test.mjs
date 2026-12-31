import { seedReport } from "./report-fixture.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  for (const width of [1440, 390, 920]) {
    const page = await browser.newPage({ viewport: { width, height: 920 } });
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.clock.setFixedTime(new Date(2026, 0, 1, 12));
    await page.goto(process.env.TEST_URL || "http://localhost:3050");
    const click = (name) => page.getByRole("button", { name }).first().click();
    const shot = async (id) => {
      await page.waitForTimeout(600);
      await page.screenshot({
        path: "/tmp/j" + id + width + ".png",
        fullPage: true,
      });
      assert.equal(await page.evaluate(() => document.body.scrollWidth), width);
    };
    await shot("home");
    await seedReport(page);
    await page.goto(new URL("/#puzzles", page.url()).href);
    await click(/Mate basics/);
    await shot("lesson");
    const move = async (u) => {
      for (const s of [u.slice(0, 2), u.slice(2)])
        await page
          .locator("[data-square=" + s + "]")
          .first()
          .click();
    };
    await move("e1e2");
    await move("e1e8");
    await click(/Try as Black/);
    await move("d8d1");
    await click(/Finish lesson/);
    await page.getByText(/1\/2 FIRST TRY/).waitFor();
    await click(/Back home/);
    await page.goto(new URL("/#supercoach", page.url()).href);
    await page.locator(".growthHero, .studio").first().waitFor();
    await shot("studio");
    assert.deepEqual(errors, []);
    console.log("Lesson and studio passed", width);
    await page.close();
  }
} finally {
  await browser.close();
}
