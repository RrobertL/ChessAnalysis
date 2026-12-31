import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { once } from "node:events";
import { accountsEnabled } from "./availability.js";
const accountRequests = [];
const inbox = new Map();
const port = process.env.TEST_PORT || 3057;
const server = fork("./test-mail.mjs", [], {
  silent: true,
  env: { PATH: process.env.PATH, TEMPO_DB: ":memory:", PORT: port },
});
server.on("message", (m) => inbox.set(m.email, m.code));
process.on("exit", () => server.kill());
await once(server.stdout, "data");
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
let user = "test" + Date.now();
const pgn = readFileSync("fixtures/examples.pgn", "utf8").split(
  '[Event "Audit',
)[1];
const sample = ('[Event "Audit' + pgn)
  .replace("Paul Morphy", "Tester")
  .replace(
    '[Round "-"]',
    '[WhiteElo "1121"]\n[BlackElo "1230"]\n[TimeControl "600"]',
  )
  .replace("f3", "f3 {[%clk 0:00:40]}");
const base = "https://api.chess.com/pub/player/tester/games/";
let p;
async function visit() {
  p = await browser.newPage({ viewport: { width: 1420, height: 980 } });
  p.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (path.startsWith("/api/") && path !== "/api/coach")
      accountRequests.push(path);
  });
  p.setDefaultTimeout(10000);
  p.on("pageerror", (e) => console.log("page error", e.message));
  await p.route(base + "**", (r) =>
    r.fulfill({
      json: r.request().url().endsWith("archives")
        ? { archives: [base + "2026/11", base + "2026/12"] }
        : {
            games: Array.from({ length: 10 }, (_, i) => ({
              rules: "chess",
              pgn: sample.replace(
                "2026.12.11",
                "2026." + r.request().url().slice(-2) + "." + (i + 10),
              ),
            })),
          },
    }),
  );
  await p.goto("http://localhost:" + port);
}
const click = (label) =>
  p.getByRole("button", { name: label, exact: true }).first().click();
async function login(create) {
  await p.locator(".profileAccess").click();
  const email = user + "@example.com";
  if (create) {
    await click("Create a Chesslab account");
    await p.locator("[name=email]").fill(email);
    assert.equal(await p.locator("[name=password]").count(), 0);
    await click("Send verification code");
    await p.locator("[name=code]").fill("000000");
    await click("Verify code");
    await p.locator(".tempoAuth [role=alert]").waitFor();
    await p.locator("[name=code]").fill(inbox.get(email));
    await click("Verify code");
  } else await p.locator("[name=name]").fill(email);
  await p.locator("[name=password]").fill("test-secret-" + user);
  await p.screenshot({ path: "/tmp/auth.png" });
  await p.locator(".tempoAuth .gold").click();
  await p.locator(".profileAccess", { hasText: user }).waitFor();
}
try {
  await visit();
  if (accountsEnabled) await login(true);
  else {
    assert.equal(await p.locator(".profileAccess").count(), 0);
    const { default: handler } = await import("./api/[route].js");
    for (const route of [
      "session",
      "register",
      "login",
      "send-code",
      "verify-code",
      "history",
      "save",
      "logout",
    ]) {
      const response = await p.request.post(
        "http://localhost:" + port + "/api/" + route,
        { data: {} },
      );
      assert.equal(response.status(), 404);
      await handler(
        { query: { route } },
        {
          setHeader() {},
          status(code) {
            assert.equal(code, 404);
            return this;
          },
          json(body) {
            assert.equal(body.error, "Accounts are paused.");
          },
        },
      );
    }
  }
  await p.locator('aside [title="Report"]').click();
  await p.getByLabel("Chess username").fill("Tester");
  await click("Get my report");
  await click("Yes, analyze my games");
  await p.screenshot({ path: "/tmp/setup.png" });
  await click("Not sure yet");
  await click("Next");
  await click("Show me how");
  if (await p.getByText("Analyzing…", { exact: true }).count())
    await p
      .getByRole("button", { name: "See my report" })
      .click({ timeout: 60000 });
  await p.locator(".coachGraph").waitFor();
  await p.screenshot({ path: "/tmp/guide.png" });
  await click("Build my daily routine");
  await p.screenshot({ path: "/tmp/tasks.png" });
  await p.locator(".taskRows>button").first().click();
  await click("Mark lesson read");
  await p.locator(".taskRows>button").nth(1).click();
  await p.locator(".practicePane").waitFor();
  const rewind = p.locator(".contextToggle");
  await rewind.click();
  assert.match(await rewind.innerText(), /Replay/);
  await rewind.click();
  await p.screenshot({ path: "/tmp/coach.png" });
  for (let i = 0; i < 3; i++) {
    await click("Hint");
    await click("Show move");
    const san = (await p.locator(".voice p").first().innerText()).match(
      /Play (\S+)\./,
    )[1];
    const { Chess } = await import("chess.js");
    const squares = await p
      .locator(".practicePane .sq")
      .evaluateAll((nodes) =>
        nodes.map((x) => [
          x.dataset.square,
          x.querySelector("img")?.getAttribute("src"),
        ]),
      );
    const c = new Chess();
    c.clear();
    for (const [square, src] of squares) {
      if (!src) continue;
      const [, color, type] = src.match(/([wb])([PNBRQK])\.svg/);
      c.put({ type: type.toLowerCase(), color }, square);
    }
    const u = c.move(san).lan;
    for (const square of [u.slice(0, 2), u.slice(2, 4)])
      await p.locator(".practicePane [data-square=" + square + "]").click();
    if (await p.getByText(/Solved with help/).count()) break;
  }
  await p.getByText(/Solved with help/).waitFor();
  await p.locator(".practicePane button").first().click();
  await click("Skip and see my report");
  await p.locator(".rpStats").waitFor();
  assert.equal(await p.locator(".rpResults button").count(), 20);
  await p.getByLabel("Time control").selectOption("Rapid");
  await p.getByLabel("Period").selectOption("7");
  assert.ok((await p.locator(".rpResults button").count()) <= 10);
  await p.getByLabel("Period").selectOption("0");

  await click("Tactics");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: "/tmp/mobile.png", fullPage: true });
  console.log(
    "mobile width",
    await p.evaluate(() => document.body.scrollWidth),
  );
  if (accountsEnabled) {
    await visit();
    await login(false);
  } else {
    await p.setViewportSize({ width: 1420, height: 980 });
    await p.reload();
  }
  await p.locator('aside [title="Report"]').click();
  await p.getByText(/1\/1 read/).waitFor();
  await p.getByText(/2 \/ [23] complete/).waitFor();
  assert.equal(await p.locator(".rpResults button").count(), 20);
  if (!accountsEnabled) {
    await p.locator('aside [title="Settings"]').click();
    await p.getByText(/saved in this browser/).waitFor();
    assert.equal(await p.getByText("Account settings").count(), 0);
    assert.deepEqual(accountRequests, []);
    console.log(
      "Guest report, local progress and paused account endpoints passed",
    );
  } else {
    console.log("cross-browser report sync passed");
    await p.locator(".profileAccess").click();
    await click("Sign out");
    await p.locator(".profileAccess", { hasText: "Sign in" }).waitFor();
    await p.locator('aside [title="Settings"]').click();
    await click("Account settings");
    await click("Send me a code instead");
    await p.locator("[name=email]").fill(user + "@example.com");
    await click("Send verification code");
    await p.locator("[name=code]").waitFor();
    await p.locator("[name=code]").fill(inbox.get(user + "@example.com"));
    await click("Verify code");
    await p.locator(".profileAccess", { hasText: user }).waitFor();
    await p.locator(".profileAccess").click();
    await click("Sign out");
    await p.locator(".profileAccess", { hasText: "Sign in" }).waitFor();
    console.log(
      "Email verification, password login, settings and one-time login passed",
    );
    user += "other";
    await login(true);
    await p.locator('aside [title="Report"]').click();
    await p.locator(".rpIntro").waitFor();
    assert.equal(await p.getByLabel("Chess username").inputValue(), "");
    console.log("Sign-out and account isolation passed");
  }
} finally {
  console.log((await p.locator("body").innerText()).slice(-550));
  server.kill();
  await browser.close();
}
