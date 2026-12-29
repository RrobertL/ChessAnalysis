import { accountsEnabled } from "../availability.js";
import { AuthError, emailAuth, emailOf, mailReady } from "../emailAuth.js";
import { get, put, del, list, BlobPreconditionFailedError } from "@vercel/blob";
import {
  randomBytes,
  randomUUID,
  createHash,
  timingSafeEqual,
  scrypt,
} from "node:crypto";
import { promisify } from "node:util";

const hash = (s) => createHash("sha256").update(s).digest("hex");
const options = {
  access: "private",
  addRandomSuffix: false,
  contentType: "application/json",
};
const write = (path, data, etag) =>
  put(path, JSON.stringify(data), {
    ...options,
    ...(etag
      ? { allowOverwrite: true, ifMatch: etag }
      : { allowOverwrite: false }),
  });
async function read(path) {
  const blob = await get(path, { access: "private", useCache: false });
  if (!blob) return null;
  return { data: await new Response(blob.stream).json(), etag: blob.blob.etag };
}
const codes = emailAuth({ read, write });
const accountPath = (name) => "accounts/" + hash(name.toLowerCase()) + ".json";
async function find(name) {
  const row = (await read(accountPath(name)))?.data;
  if (!row?.alias) return row;
  const original = (await read(accountPath(row.alias)))?.data;
  return original?.user.email === name ? original : null;
}
const attempts = new Map();
function limited(key) {
  const now = Date.now();
  if (attempts.size > 5000)
    for (const [k, v] of attempts) if (v.until <= now) attempts.delete(k);
  let entry = attempts.get(key);
  if (!entry || entry.until <= now)
    attempts.set(key, (entry = { count: 0, until: now + 60000 }));
  return ++entry.count > 12;
}
export default async function account(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const error = (status, error) => res.status(status).json({ error });
  const ok = (data = {}) => res.status(200).json(data);
  if (!accountsEnabled) return error(404, "Accounts are paused.");
  if (!process.env.BLOB_READ_WRITE_TOKEN)
    return error(503, "Account service unavailable.");
  if (
    req.method !== "POST" ||
    req.headers.origin !== "https://" + req.headers.host ||
    req.headers["content-type"] !== "application/json"
  )
    return error(403, "Check the account origin.");
  const route = req.query.route;
  const input = req.body || {};
  const cookie = (value, ttl) =>
    res.setHeader(
      "Set-Cookie",
      "__Host-tempo=" +
        value +
        "; HttpOnly; Path=/; Secure; SameSite=Strict; Max-Age=" +
        ttl,
    );
  try {
    const token = req.headers.cookie?.match(
      /(?:^|; *)__Host-tempo=([a-f0-9]{64})(?:;|$)/,
    )?.[1];
    const path = token ? "sessions/" + hash(token) + ".json" : null;
    const session = path ? (await read(path))?.data : null;
    const user = session?.expires > Date.now() ? session.user : null;
    const loginAs = async (person) => {
      const token = randomBytes(32).toString("hex");
      await write("sessions/" + hash(token) + ".json", {
        user: person,
        expires: Date.now() + 604800000,
      });
      cookie(token, 604800);
      return ok();
    };
    if (route === "session") return ok({ user, mail: mailReady() });
    const verify = () =>
      codes(
        route,
        input,
        req.headers["x-real-ip"] || "unknown",
        user,
        async (name) => (await find(name))?.user,
      );
    if (route === "send-code" || route === "verify-code") {
      const result = await verify();
      if (result.user) return await loginAs(result.user);
      if (result.link) {
        const original = await read(accountPath(user.displayName));
        if (original?.data.user.uid !== user.uid || original.data.user.email)
          return error(409, "Account already linked.");
        const aliasPath = accountPath(result.link);
        const existing = await read(aliasPath);
        if (existing && existing.data.alias !== user.displayName)
          return error(409, "Address unavailable.");
        if (!existing) await write(aliasPath, { alias: user.displayName });
        const linked = { ...user, email: result.link };
        await write(
          accountPath(user.displayName),
          { ...original.data, user: linked },
          original.etag,
        );
        return await loginAs(linked);
      }
      return ok(result);
    }
    if (route === "login" || route === "register") {
      const create = route === "register",
        name = create
          ? emailOf(input.email)
          : emailOf(input.name) || input.name,
        password = input.password;
      if (
        typeof name !== "string" ||
        (!emailOf(name) && !/^[-_A-Za-z0-9]{3,32}$/.test(name)) ||
        typeof password !== "string" ||
        password.length < 12 ||
        password.length > 128
      )
        return error(
          400,
          "Use an email or existing username and a 12–128 character password.",
        );
      if (
        limited("ip:" + req.headers["x-real-ip"]) ||
        limited("user:" + name.toLowerCase())
      )
        return error(429, "Try again in a minute.");
      if (create) await verify();
      const prior = await find(name);
      const salt = prior?.salt || randomBytes(16).toString("hex");
      const key = await promisify(scrypt)(password, salt, 64, {
        N: 32768,
        r: 8,
        p: 3,
        maxmem: 64 * 1024 * 1024,
      });
      if (create) {
        if (prior) return error(409, "Account already exists.");
        const person = {
          uid: randomUUID(),
          email: name,
          displayName: name.split("@")[0],
        };
        await write(accountPath(name), {
          user: person,
          salt,
          key: key.toString("hex"),
        });
        return await loginAs(person);
      }
      if (!prior || !timingSafeEqual(key, Buffer.from(prior.key, "hex")))
        return error(401, "Incorrect sign-in details.");
      return await loginAs(prior.user);
    }
    if (!user || input.uid !== user.uid) return error(401, "Sign in again.");
    if (route === "logout") {
      await del(path);
      cookie("", 0);
      return ok();
    }
    const prefix = "records/" + user.uid + "/";
    if (route === "history") {
      const [report, chess, lichess, files] = await Promise.all([
        read(prefix + "report.json"),
        read(prefix + "Chess.com.json"),
        read(prefix + "Lichess.org.json"),
        list({
          prefix: prefix + "games/",
          limit: 15,
          cursor: input.cursor || undefined,
        }),
      ]);
      const handles = {};
      if (chess) handles["Chess.com"] = chess.data;
      if (lichess) handles["Lichess.org"] = lichess.data;
      const picks = files.blobs;
      const reviews = [];
      for (let i = 0; i < picks.length; i += 10) {
        const batch = await Promise.all(
          picks.slice(i, i + 10).map((b) => read(b.pathname)),
        );
        reviews.push(...batch.filter(Boolean).map((b) => b.data));
      }
      return ok({
        handles,
        reviews,
        report: report?.data,
        cursor: files.hasMore ? files.cursor : undefined,
      });
    }
    if (route !== "save") return error(404, "Unknown route.");
    const { kind, source, data } = input;
    let id,
      stamp = "at";
    if (
      kind === "game" &&
      ["Chess.com", "Lichess.org", "PGN"].includes(data.source) &&
      typeof data.user === "string" &&
      typeof data.raw === "string" &&
      typeof data.analysis === "string" &&
      Buffer.byteLength(JSON.stringify(data)) < 200000
    ) {
      id =
        "games/" +
        hash(JSON.stringify([data.source, data.user.toLowerCase(), data.raw]));
      stamp = "reviewedAt";
    } else if (
      kind === "report" &&
      typeof data.payload === "string" &&
      data.payload.length <= 250000
    )
      id = "report";
    else if (
      kind === "handle" &&
      ["Chess.com", "Lichess.org"].includes(source) &&
      typeof data.name === "string" &&
      data.name.length <= 100
    )
      id = source;
    if (!id || !Number.isSafeInteger(data[stamp]))
      return error(400, "Invalid record.");
    const dest = prefix + id + ".json";
    const old = await read(dest);
    if (!old || old.data[stamp] < data[stamp])
      await write(dest, data, old?.etag);
    return ok();
  } catch (e) {
    if (e instanceof AuthError) return error(e.status, e.message);
    if (e instanceof BlobPreconditionFailedError)
      return error(
        409,
        "Data changed on another device. Reload before saving.",
      );
    console.error("Account operation failed", route, e.name);
    return error(503, "Sync unavailable. Please try again.");
  }
}
