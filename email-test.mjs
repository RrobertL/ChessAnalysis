import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { emailAuth } from "./emailAuth.js";
let now = Date.now(),
  mail = [];
const db = new Map();
function write(path, data, etag) {
  const previous = db.get(path);
  if (previous?.etag !== etag) throw Error("stale");
  db.set(path, { data: structuredClone(data), etag: (etag || 0) + 1 });
}
const verify = emailAuth({
  read: (path) => structuredClone(db.get(path)),
  write,
  now: () => now,
  send: (email, code) => mail.push(code),
});
const email = "user@example.com";
let account = null;
const run = (route, purpose, extra = {}) =>
  verify(route, { email, purpose, ...extra }, "local", null, () => account);
await run("send-code", "login");
assert.equal(mail.length, 0);
await run("send-code", "signup");
let code = mail.at(-1);
await assert.rejects(run("register", "signup", { code }));
await assert.rejects(run("verify-code", "login", { code }));
for (let i = 0; i < 5; i++)
  await assert.rejects(run("verify-code", "signup", { code: "000000" }));
await assert.rejects(run("verify-code", "signup", { code }));
now += 61000;
await run("send-code", "signup");
code = mail.at(-1);
now += 601000;
await assert.rejects(run("verify-code", "signup", { code }));
await run("send-code", "signup");
code = mail.at(-1);
const { ticket } = await run("verify-code", "signup", { code });
await assert.rejects(run("verify-code", "signup", { code }));
await assert.rejects(run("register", "signup", { ticket: "wrong" }));
assert.equal((await run("register", "signup", { ticket })).email, email);
await assert.rejects(run("register", "signup", { ticket }));
console.log(
  "Expiration, purpose, attempt budget, registration proof and single use passed",
);

// Exercise the production handler against an isolated conditional Blob store.
registerHooks({
  resolve(specifier, ctx, next) {
    // Exercise the launch configuration only within this mocked process.
    if (specifier === "../availability.js")
      return {
        shortCircuit: true,
        url: "data:text/javascript,export const accountsEnabled=true",
      };
    if (specifier !== "@vercel/blob") return next(specifier, ctx);
    return {
      shortCircuit: true,
      url:
        "data:text/javascript," +
        encodeURIComponent(`
 export class BlobPreconditionFailedError extends Error{}
 const store=new Map()
 export async function get(path){
  const item=store.get(path)
  return item?{stream:item.body,blob:{etag:item.etag}}:null
 }
 export async function put(path,body,options){
   if(options.ifMatch!==store.get(path)?.etag)throw new BlobPreconditionFailedError()
   store.set(path,{body,etag:String(Number(options.ifMatch||0)+1)})
 }
 export const del=async p=>store.delete(p)
 export const list=async()=>({blobs:[]})
 `),
    };
  },
});
process.env.BLOB_READ_WRITE_TOKEN = "dummy";
process.env.RESEND_API_KEY = "dummy";
process.env.EMAIL_FROM = "tempo@example.com";
global.fetch = async (url, init) => {
  mail.push(JSON.parse(init.body).text.match(/\d{6}/)[0]);
  return new Response("{}");
};
const { default: handler } = await import("./api/[route].js");
let cookie = "";
async function api(route, body = {}, status = 200) {
  const req = {
    query: { route },
    headers: {
      origin: "https://tempo.test",
      host: "tempo.test",
      "content-type": "application/json",
      cookie,
    },
    method: "POST",
    body,
  };
  let actual;
  const result = await handler(req, {
    setHeader(k, v) {
      if (k === "Set-Cookie") cookie = v.split(";")[0];
    },
    status(s) {
      actual = s;
      return this;
    },
    json(d) {
      return d;
    },
  });
  assert.equal(actual, status, JSON.stringify(result));
  return result;
}
const password = "a temporary test secret";
await api("register", { name: "test", password }, 400);
await api("send-code", { purpose: "signup", email });
const proof = await api("verify-code", {
  purpose: "signup",
  email,
  code: mail.at(-1),
});
await api("register", { email, password, ...proof });
const { user } = await api("session");
assert.equal(user.email, email);
await api("logout", { uid: user.uid });
await api("login", { name: email, password });
await api("logout", { uid: user.uid });
await api("send-code", { purpose: "login", email });
await api("verify-code", { purpose: "login", email, code: mail.at(-1) });
assert.deepEqual((await api("session")).user, user);
await api("verify-code", { purpose: "login", email, code: mail.at(-1) }, 400);
console.log(
  "Vercel account handler passed with simulated Blob and email delivery",
);
const { put } = await import("@vercel/blob");
const { createHash, scryptSync } = await import("node:crypto");
const name = "legacy";
await put(
  "accounts/" + createHash("sha256").update(name).digest("hex") + ".json",
  JSON.stringify({
    user: { uid: "old", displayName: name },
    salt: "local",
    key: scryptSync(password, "local", 64, {
      N: 32768,
      r: 8,
      p: 3,
      maxmem: 64 * 1024 * 1024,
    }).toString("hex"),
  }),
  {},
);
await api("login", { name, password });
const link = { purpose: "link", email: "legacy@example.com", uid: "old" };
await api("send-code", link);
await api("verify-code", { ...link, code: mail.at(-1) });
assert.equal((await api("session")).user.email, link.email);
await api("logout", { uid: "old" });
await api("login", { name: link.email, password });
assert.equal((await api("session")).user.uid, "old");
await api("logout", { uid: "old" });
await api("send-code", { email: link.email, purpose: "login" });
await api("verify-code", {
  email: link.email,
  purpose: "login",
  code: mail.at(-1),
});
assert.equal((await api("session")).user.uid, "old");
console.log("Linked email preserves existing account ID");

for (const [i, [status, message, expected]] of [
  [
    403,
    "You can only send testing emails to your own email address (private@example.com).",
    /test sender/,
  ],
  [401, "API key is invalid", /API key/],
  [403, "The example.com domain is not verified", /verify its domain/],
  [429, "Too many requests", /sending limit/],
  [500, "private@example.com", /declined/],
].entries()) {
  global.fetch = async () => Response.json({ message }, { status });
  const response = await api(
    "send-code",
    { purpose: "signup", email: "check" + i + "@example.com" },
    503,
  );
  assert.match(response.error, expected);
  assert(!response.error.includes("@"));
}
console.log("Provider errors classified without disclosing email addresses");
