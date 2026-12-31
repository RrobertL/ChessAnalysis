import { seedReport } from "./report-fixture.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      hasTouch: touch,
      viewport: touch
        ? { width: 390, height: 844 }
        : { width: 1400, height: 900 },
    });
    await p.addInitScript(() => {
      const starters = [
        [
          "Back rank",
          "6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1",
          "e1e8",
          "The pawns on f7, g7 and h7 block the king’s escape.",
        ],
        [
          "Royal fork",
          "4k3/8/8/1N3q2/8/8/8/6K1 w - - 0 1",
          "b5d6",
          "Check on d6 and attack the queen on f5 at the same time.",
        ],
        [
          "Finish the attack",
          "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq g3 0 2",
          "d8h4",
          "The diagonal to e1 is open. The king has no safe square.",
        ],
      ].map(([title, fen, answer, reason]) => ({ title, fen, answer, reason }));
      window.testCycle = { set: starters };
      window.tones = 0;
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (...args) {
        window.tones++;
        return start.apply(this, args);
      };
    });
    const tones = () => p.evaluate(() => window.tones);
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => console.error(e.message));
    const cdp = await p.context().newCDPSession(p);
    const sq = (s) => p.locator(".scBoard [data-square=" + s + "]");
    const center = async (s) => {
      const b = await sq(s).boundingBox();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    };
    const click = (s) => (touch ? sq(s).tap() : sq(s).click());
    async function drag(from, to, cancel = false) {
      const a = await center(from),
        b = await center(to);
      const event = (type, point) =>
        cdp.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: point ? [point] : [],
        });
      if (touch) {
        await event("touchStart", a);
        await event("touchMove", b);
      } else {
        await p.mouse.move(a.x, a.y);
        await p.mouse.down();
        await p.mouse.move(b.x, b.y, { steps: 6 });
      }
      await p.locator("[data-dragging]").waitFor();
      const piece = await sq(from).locator("img").boundingBox();
      assert.ok(
        Math.hypot(
          piece.x + piece.width / 2 - b.x,
          piece.y + piece.height / 2 - b.y,
        ) < 2,
      );
      if (touch) await event(cancel ? "touchCancel" : "touchEnd");
      else await p.mouse.up();
      await p.locator("[data-dragging]").waitFor({ state: "detached" });
    }
    await seedReport(p, process.env.TEST_URL || "http://localhost:3043");
    await p.goto(
      (process.env.TEST_URL || "http://localhost:3043") + "/#supercoach",
    );
    await p
      .locator(".studioGrid button")
      .filter({ hasText: "Woodpecker" })
      .click();
    await p.getByText("Start timed round").click();
    await sq("e1").waitFor();
    await p.locator(".scBoard .board").scrollIntoViewIfNeeded();
    await drag("e1", "d2");
    if (touch) await drag("e1", "e8", true);
    assert.equal(await sq("e1").locator("img").count(), 1);
    assert.equal(
      await tones(),
      0,
      "Navigation and invalid drops should be silent",
    );
    await drag("e1", "e8");
    assert.equal(await tones(), 1, "One sound for a legal drop");
    await p.getByText("Next position").click();
    await click("b5");
    assert.equal(
      await tones(),
      1,
      "No sound on reward, next or piece selection",
    );
    await click("d6");
    await p.getByText("Next position").click();
    await drag("d8", "h4");
    await p.getByText(/3\/3 clean/).waitFor();
    assert.equal(await tones(), 3, "One sound per piece move");
    console.log(
      touch ? "Touch" : "Mouse",
      "passed, including illegal drop, tap, and flipped board",
    );
    await p.close();
  }
} finally {
  await browser.close();
}
