import { chromium } from "playwright";
import assert from "node:assert/strict";
import { seedReport } from "./report-fixture.mjs";
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage({ viewport: { width: 320, height: 568 } }),
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const nav = async (title) =>
    p
      .locator(p.viewportSize().width < 700 ? ".mobileDock" : "aside")
      .getByRole("button", { name: title, exact: true })
      .click();
  await p.goto("http://localhost:3050");
  await nav("Train");
  await p.locator(".guestTrain").waitFor();
  assert.equal(await p.locator(".sessionLead").count(), 0);
  await nav("Home");
  await seedReport(p);
  const lead = p.locator(".sessionLead");
  await lead.waitFor();
  const action = lead.locator(".gold");
  const box = await action.boundingBox();
  console.log("320px CTA", box);
  assert.ok(
    box.y + box.height < (await p.locator(".mobileDock").boundingBox()).y,
  );
  const title = await lead.locator("h2").innerText();
  await action.click();
  await p.locator(".practicePane").waitFor();
  await nav("Train");
  await lead.waitFor();
  assert.equal(await lead.locator("h2").innerText(), title);
  await p.locator(".studyBoard").click();
  await p.locator(".practicePane").waitFor();
  await nav("Report");
  await p.locator(".mobileCategories").selectOption("Blunders");
  await p.getByLabel("Period", { exact: true }).selectOption("7");
  await p.locator(".positionNotes").getByText("Review move").click();
  await p.locator(".reviewTools").waitFor();
  await p.goBack();
  await p.locator(".positionNotes").waitFor();
  assert.equal(await p.locator(".mobileCategories").inputValue(), "Blunders");
  assert.equal(await p.getByLabel("Period", { exact: true }).inputValue(), "7");
  await p.locator(".positionNotes .gold").click();
  await p.locator(".practicePane").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Guest, one-click practice, matching training, filtered report return and retry passed",
  );
} finally {
  await b.close();
}
