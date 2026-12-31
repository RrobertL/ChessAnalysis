import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 930 } });
  p.setDefaultTimeout(9000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const shot = async (name) => {
    await p.waitForTimeout(480);
    await p.screenshot({ path: "/tmp/lab-" + name + ".png" });
    assert.equal(
      await p.evaluate(() => document.body.scrollWidth),
      p.viewportSize().width,
      name,
    );
  };
  const nav = (name) => p.locator('aside [title="' + name + '"]').click();
  await p.goto((process.env.TEST_URL || "http://localhost:3050") + "/#library");
  await p.locator(".exampleGame").waitFor();
  await shot("library");
  for (const source of ["PGN", "Chess.com", "Lichess.org"]) {
    await p.locator(".sources button").filter({ hasText: source }).click();
    await p.getByRole("dialog", { name: "Import games" }).waitFor();
    assert.equal(
      (await p.locator(".modal nav button.selected").innerText()).trim(),
      source,
    );
    await shot(source);
    await p.getByRole("button", { name: "Close Import games" }).click();
  }
  await nav("Settings");
  await p.getByRole("switch").click();
  assert.equal(
    await p.getByRole("switch").getAttribute("aria-checked"),
    "false",
  );
  await p.keyboard.press("Escape");
  await nav("Report");
  await p.locator(".sampleBoard").waitFor();
  await shot("report");
  assert.ok(
    await p
      .locator(".sampleBoard img")
      .evaluateAll(
        (images) =>
          images.length > 10 && images.every((i) => i.naturalWidth > 0),
      ),
  );
  await nav("Toggle sidebar");
  await nav("More");
  await shot("compact");
  assert.ok(await p.locator("aside .quick button").first().isVisible());
  await nav("Switch theme");
  await p.getByRole("button", { name: "Light", exact: true }).click();
  await nav("Toggle sidebar");
  await nav("Home");
  await shot("light");
  assert.equal(await p.locator('aside [title="Train"]').count(), 0);
  await p.getByRole("button", { name: "Build my report" }).click();
  await p.waitForURL("**/#report");
  for (const hash of ["lesson", "puzzles", "supercoach", "basics"]) {
    await p.goto(new URL("/#" + hash, p.url()).href);
    await p.waitForURL("**/#report");
  }
  await nav("Game review");
  await p.waitForURL("**/#review");
  await shot("review");
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("reviewMobile");
  await p.goto((process.env.TEST_URL || "http://localhost:3050") + "/#report");
  await p.locator(".sampleBoard").waitFor();
  await shot("mobile");
  assert.deepEqual(errors, []);
  console.log(
    "Branding, routes, import shortcuts, settings, piece assets and responsive layouts passed",
  );
} finally {
  await browser.close();
}
