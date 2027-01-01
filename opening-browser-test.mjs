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
  p.setDefaultTimeout(15000);
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const move = async (lan) => {
    for (let s of [lan.slice(0, 2), lan.slice(2)])
      await p.locator(".opSplit [data-square=" + s + "]").click();
  };
  const shot = async (n) => {
    await p.waitForTimeout(260);
    await p.screenshot({ path: "/tmp/op-" + n + ".png", fullPage: true });
    assert.equal(
      await p.evaluate(() => document.body.scrollWidth),
      p.viewportSize().width,
    );
    console.log(n);
  };
  await seedReport(p);
  await p.locator("aside [title=Train]").click();
  await click("Opening trainer");
  await p.locator(".opList").waitFor();
  await shot("home");
  await p.locator('aside [title="Game review"]').click();
  assert.match(await p.locator(".report .opLink").innerText(), /2\. g4/);
  await p.locator(".report .opLink").click();
  await p.locator(".opGuide").waitFor();
  await shot("lesson");
  await move("e2e4");
  await click("Test my recall");
  await move("a2a3");
  await p.getByText(/isn’t the move/).waitFor();
  await move("e2e4");
  await click("Test again");
  await move("e2e4");
  await click("Play Stockfish");
  await click("Start game");
  await move("g2g4");
  await p.getByText("Time to review").waitFor();
  await shot("bad");
  await click("Play again");
  await click("Start game");
  await move("e2e4");
  await p.getByText("White to play", { exact: true }).waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("play");
  await click("Test");
  await shot("recall");
  await p.reload();
  await p.getByText("Tomorrow", { exact: true }).first().waitFor();
  await shot("mobile");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
