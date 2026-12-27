import { schedule } from "./coaching.js";
import { DatabaseSync } from "node:sqlite";
import { createServer } from "node:http";
import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
process.umask(0o077);
const port = Number(process.env.PORT || 3000),
  origin = process.env.PUBLIC_ORIGIN || "http://localhost:" + port;
const secure = new URL(origin).protocol === "https:";
if (!secure && new URL(origin).hostname !== "localhost")
  throw Error("Set PUBLIC_ORIGIN to your HTTPS origin");
const db = new DatabaseSync(process.env.TEMPO_DB || "tempo.sqlite");
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, name TEXT UNIQUE COLLATE NOCASE, salt TEXT, hash BLOB);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, uid TEXT, expires INTEGER);
CREATE TABLE IF NOT EXISTS records(uid TEXT,kind TEXT,id TEXT,body TEXT,stamp INTEGER,PRIMARY KEY(uid,kind,id));`);
const digest = (s) => createHash("sha256").update(s).digest("hex");
const derive = (p, s) =>
  promisify(scrypt)(p, s, 64, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 64 * 1024 * 1024,
  });
const attempts = new Map();
setInterval(() => {
  attempts.clear();
  db.prepare("DELETE FROM sessions WHERE expires<?").run(Date.now());
}, 60000).unref();
const cookie = secure ? "__Host-tempo" : "tempo";
const mime = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
  ".json": "application/json",
};
const server = createServer(async (req, res) => {
  const send = (status, obj) => {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(obj));
  };
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  try {
    const path = new URL(req.url, origin).pathname;
    if (!path.startsWith("/api/")) {
      if (!/^\/[a-zA-Z0-9_./-]*$/.test(path) || path.includes(".."))
        return send(404, {});
      const file = path === "/" ? "/index.html" : path;
      const data = await readFile("dist" + file).catch(() => null);
      if (!data) return send(404, {});
      res.setHeader("Content-Type", mime[extname(file)] || "text/plain");
      return res.end(data);
    }
    if (
      req.method !== "POST" ||
      req.headers.origin !== origin ||
      req.headers["content-type"] !== "application/json"
    )
      return send(403, { error: "Check the server origin." });
    let body = "";
    req.setEncoding("utf8");
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 1500000) return send(413, {});
    }
    const input = JSON.parse(body);
    if (path === "/api/coach") return send(200, schedule(input));
    const token = digest(
      (req.headers.cookie || "")
        .split(/; */)
        .find((x) => x.startsWith(cookie + "="))
        ?.slice(cookie.length + 1) || "",
    );
    const user = db
      .prepare(
        "SELECT id AS uid,name AS displayName FROM users JOIN sessions ON users.id=sessions.uid WHERE token=? AND expires>?",
      )
      .get(token, Date.now());
    const setCookie = (value, ttl) =>
      res.setHeader(
        "Set-Cookie",
        cookie +
          "=" +
          value +
          "; HttpOnly; Path=/; SameSite=Strict; Max-Age=" +
          ttl +
          (secure ? "; Secure" : ""),
      );
    if (path === "/api/session") return send(200, { user: user || null });
    if (["/api/register", "/api/login"].includes(path)) {
      const { name, password } = input;
      if (
        typeof name !== "string" ||
        !/^[-_A-Za-z0-9]{3,32}$/.test(name) ||
        typeof password !== "string" ||
        password.length < 12 ||
        password.length > 128
      )
        return send(400, {
          error:
            "Use 3–32 letters, numbers, underscores or hyphens and a 12–128 character password.",
        });
      for (const key of [
        req.socket.remoteAddress,
        "name:" + name.toLowerCase(),
      ]) {
        const n = (attempts.get(key) || 0) + 1;
        attempts.set(key, n);
        if (n > 15)
          return send(429, {
            error: "Please wait a minute before trying again.",
          });
      }
      let row = db.prepare("SELECT * FROM users WHERE name=?").get(name);
      const salt = row?.salt || randomBytes(16).toString("hex"),
        hash = await derive(password, salt);
      if (path === "/api/register") {
        const id = randomUUID();
        if (
          !db
            .prepare("INSERT OR IGNORE INTO users VALUES(?,?,?,?)")
            .run(id, name, salt, hash).changes
        )
          return send(409, { error: "Choose another username." });
        row = { id };
      } else if (!row || !timingSafeEqual(row.hash, hash))
        return send(401, { error: "Incorrect username or password." });
      const key = randomBytes(32).toString("hex"),
        ttl = 604800;
      db.prepare("DELETE FROM sessions WHERE token=?").run(token);
      db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
        digest(key),
        row.id,
        Date.now() + ttl * 1000,
      );
      setCookie(key, ttl);
      return send(200, {});
    }
    if (!user || user.uid !== input.uid)
      return send(401, { error: "Please reload and sign in again." });
    if (path === "/api/logout") {
      db.prepare("DELETE FROM sessions WHERE token=?").run(token);
      setCookie("", 0);
      return send(200, {});
    }
    if (path === "/api/history") {
      const reviews = [],
        handles = {};
      let report;
      for (const r of db
        .prepare("SELECT * FROM records WHERE uid=?")
        .iterate(user.uid)) {
        const v = JSON.parse(r.body);
        if (r.kind === "game") reviews.push(v);
        if (r.kind === "handle") handles[r.id] = v;
        if (r.kind === "report") report = v;
      }
      return send(200, { reviews, handles, report });
    }
    if (path !== "/api/save") return send(404, {});
    const { kind, data } = input;
    let id,
      stamp = data.at;
    if (
      kind === "game" &&
      ["Chess.com", "Lichess.org", "PGN"].includes(data.source) &&
      typeof data.raw === "string" &&
      typeof data.user === "string" &&
      typeof data.analysis === "string"
    ) {
      id = digest(data.source + data.user + data.raw);
      stamp = data.reviewedAt;
    } else if (
      kind === "handle" &&
      ["Chess.com", "Lichess.org"].includes(input.source) &&
      typeof data.name === "string" &&
      data.name.length <= 100
    )
      id = input.source;
    else if (
      kind === "report" &&
      typeof data.payload === "string" &&
      data.payload.length <= 250000
    )
      id = "latest";
    if (!id || !Number.isSafeInteger(stamp)) return send(400, {});
    db.prepare(
      "INSERT INTO records VALUES(?,?,?,?,?) ON CONFLICT(uid,kind,id) DO UPDATE SET body=excluded.body, stamp=excluded.stamp WHERE excluded.stamp>=records.stamp",
    ).run(user.uid, kind, id, JSON.stringify(data), stamp);
    send(200, {});
  } catch {
    send(400, { error: "Request failed." });
  }
});
server.listen(port, process.env.HOST || "127.0.0.1", () =>
  console.log("Tempo at " + origin),
);
