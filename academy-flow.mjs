import { chromium } from "playwright";
import assert from "node:assert/strict";
import { seedReport } from "./report-fixture.mjs";
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.setDefaultTimeout(12000);
const nav = (name) => p.locator('aside [title="' + name + '"]').click();
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
try {
  await p.goto(process.env.TEST_URL || "http://localhost:3050");
  await p.getByLabel("Chess username").fill("bad name!");
  await click("Analyze my games");
  await p.getByText("Enter a valid chess username.").waitFor();
  await click("Upload PGN");
  await p.getByLabel("Choose PGN file").setInputFiles("fixtures/examples.pgn");
  await p.getByLabel("Your name in the PGN").selectOption("Paul Morphy");
  await click("Analyze my games");
  for (const n of [
    "Yes, analyze my games",
    "Not sure yet",
    "Next",
    "Show me how",
  ])
    await click(n);
  const see = p.getByRole("button", { name: "See my report" });
  await see.or(p.locator(".growthHero")).first().waitFor({ timeout: 90000 });
  if (await see.isVisible()) await see.click();
  await p.locator(".growthHero").waitFor();
  console.log("Recovery and PGN import");
  await nav("Report");
  await p.locator(".reportFocus").waitFor();
  await p.locator(".rpTabs").getByText("Endgames").click();
  await p.locator(".collection").waitFor();
  await nav("Game library");
  await p.getByLabel("Search games").fill("Duke");
  await p.locator(".historyRow").getByText("Review", { exact: true }).click();
  await p.locator(".scoreSheet").waitFor();
  await p.goBack();
  assert.equal(await p.getByLabel("Search games").inputValue(), "Duke");
  assert.ok(
    await p
      .locator(".historyRow .gameInfo")
      .first()
      .evaluate((el) => el.clientWidth > 250),
    "Desktop game details need room for names and openings",
  );
  console.log("Filtered return");
  await seedReport(p);
  await nav("Report");
  await click("Review move");
  await p.locator(".reviewTools").getByText("Retry").click();
  await click("Show solution");
  await click("Back to game");
  await click("Analysis");
  await click("Next mistake");
  await p.reload();
  await p.locator(".reviewTools").getByText("Retry").waitFor();
  console.log("Review and retry, reload");
  await nav("Analysis board");
  const move = async (lan) => {
    for (const sq of lan.match(/../g))
      await p.locator(".opArena [data-square=" + sq + "]").click();
  };
  await move("e2e4");
  await move("c7c5");
  await click("Previous move");
  await move("e7e5");
  await p.reload();
  await click("Return to previous line");
  assert.equal(await p.locator(".labHistory button").last().innerText(), "c5");
  await click("Next move");
  await p.getByText("Position & engine").click();
  const box = p.getByLabel("FEN or PGN");
  await box.fill("invalid");
  await click("Load position");
  await p.locator(".studyTools [role=alert]").waitFor();
  await box.fill("1. d4 d5 2. c4");
  await click("Load position");
  assert.equal(
    await p.locator(".labHistory button").last().innerText(),
    "2. c4",
  );
  await click("Edit current FEN");
  await click("Load position");
  await p.getByText("Custom position", { exact: true }).waitFor();
  await p.getByText("Candidate moves", { exact: true }).click();
  await p.locator(".studyTools").first().locator("button").first().click();
  await click("Return to previous line");
  console.log("Branches, FEN, PGN, candidate");
  await p.setViewportSize({ width: 375, height: 812 });
  await click("Report");
  await p.locator(".mobileCategories").waitFor();
  await click("Train");
  await p.locator(".generalStudy button").first().click();
  await p.locator(".puzzlePrompt").waitFor();
  assert.deepEqual(errors, []);
  console.log("Mobile training");
} catch (e) {
  console.log((await p.locator("body").innerText()).slice(0, 650), errors);
  throw e;
} finally {
  await b.close();
}
