// Private IPC inbox for tests. No code endpoint or delivery override in the app.
import assert from "node:assert/strict";
if (!process.send || process.env.TEMPO_DB !== ":memory:" || process.env.VERCEL)
  throw Error("Only for the isolated smoke test");
process.env.RESEND_API_KEY = "dummy";
process.env.EMAIL_FROM = "tempo@example.com";
globalThis.fetch = async (url, init) => {
  assert.equal(url, "https://api.resend.com/emails");
  const { to, text } = JSON.parse(init.body);
  process.send({ email: to[0], code: text.match(/\b\d{6}\b/)[0] });
  return new Response("{}", { status: 200 });
};
await import("./server.mjs");
