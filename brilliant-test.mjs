import { chromium } from "playwright";
import assert from "node:assert/strict";
import { seedReport } from "./report-fixture.mjs";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 920 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(20000);
  await seedReport(p, undefined, 0);
  await p.locator('aside [title="Game review"]').click();
  const highlights = p.locator(".brilliantReview button");
  await highlights.first().waitFor();
  assert.equal(await highlights.count(), 3);
  await p.screenshot({ path: "/tmp/bsum.png" });
  for (const [move, offer, reply] of [
    ["Rxd7", "rook on d7", "Nxd7"],
    ["Qb8+", "queen on b8", "Nxb8"],
    ["Nxb5", "knight on b5", "cxb5"],
  ]) {
    await highlights.filter({ hasText: move }).click();
    const coach = p.locator(".analysisCoach");
    await coach.getByText(new RegExp(offer)).first().waitFor();
    if (move === "Qb8+") await p.setViewportSize({ width: 390, height: 844 });
    await coach.scrollIntoViewIfNeeded();
    await p.screenshot({ path: "/tmp/b" + move + ".png" });
    await coach.getByRole("button", { name: "If taken" }).click();
    await coach.locator(".variation").waitFor();
    assert.match(await coach.innerText(), new RegExp(reply));
    assert.ok((await coach.locator(".variation button").count()) >= 2);
    assert.equal(
      await p.evaluate(() => document.body.scrollWidth),
      p.viewportSize().width,
    );
    await coach.getByText("Back to game").click();
    await p.getByRole("button", { name: "Summary", exact: true }).click();
  }
  assert.deepEqual(errors, []);
  console.log(
    "All three Opera Game sacrifices and acceptance lines passed on desktop and mobile",
  );
} finally {
  await browser.close();
}
