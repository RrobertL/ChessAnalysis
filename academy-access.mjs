import { chromium } from "playwright";
import { seedReport } from "./report-fixture.mjs";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const dir = process.argv[2] || "/tmp/dialogs";
await mkdir(dir, { recursive: true });
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage({
    viewport: { width: 1280, height: 800 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await seedReport(p);
  const nav = (n) => p.locator('aside [title="' + n + '"]').click();
  const shot = async (n) => {
    await p.waitForTimeout(250);
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      p.viewportSize().width,
    );
    await p.screenshot({
      path: dir + "/" + n + p.viewportSize().width + ".jpg",
    });
  };
  await nav("Toggle sidebar");
  await shot("compact");
  await nav("Toggle sidebar");
  await nav("Analysis board");
  await p.locator(".opArena [data-square=a1]").focus();
  for (const key of [
    "ArrowRight",
    "ArrowRight",
    "ArrowRight",
    "ArrowRight",
    "ArrowUp",
    "Enter",
    "ArrowUp",
    "ArrowUp",
    "Enter",
  ])
    await p.keyboard.press(key);
  await p.locator(".labHistory").getByText(/e4/).waitFor();
  console.log("Keyboard e4");
  for (const width of [1280, 320]) {
    await p.setViewportSize({ width, height: width === 320 ? 568 : 800 });
    for (const [parent, sub] of [
      ["Help"],
      ["Settings"],
      ["Settings", "Appearance"],
      ["Settings", "Move guide"],
      ["Settings", "Board and game settings"],
      ["Tools"],
      ["Tools", "Deep review"],
      ["Tools", "Board themes"],
      ["Tools", "Practice missed moves"],
    ]) {
      if (width === 320) {
        await p.locator(".mobileDock button").last().click();
        if (parent === "Help") await shot("drawer");
      }
      await nav(parent);
      if (sub)
        await p.getByRole("dialog").getByText(sub, { exact: true }).click();
      await p.getByRole("dialog").waitFor();
      await shot((sub || parent).replaceAll(" ", "-"));
      await p.keyboard.press("Escape");
      await p.getByRole("dialog").waitFor({ state: "hidden" });
    }
  }
  assert.deepEqual(errors, []);
  console.log("Dialogs passed");
} finally {
  await b.close();
}
