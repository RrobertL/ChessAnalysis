import assert from "node:assert/strict";
import { initializeApp } from "firebase/app";
import {
  connectFirestoreEmulator,
  getFirestore,
} from "firebase/firestore/lite";
import { historyStore } from "./google.js";
import { mergeHistory, recent } from "./history.js";
import { parse } from "./engine.js";
const id = crypto.randomUUID();
function client(uid, provider = "google.com") {
  const db = getFirestore(
    initializeApp({ projectId: "demo-tempo" }, crypto.randomUUID()),
  );
  connectFirestoreEmulator(
    db,
    "127.0.0.1",
    8617,
    uid
      ? {
          mockUserToken: {
            sub: uid,
            firebase: { sign_in_provider: provider, identities: {} },
          },
        }
      : {},
  );
  return historyStore(db, id);
}
const a = client(id);
const [g] = parse("1. e4 e5 *", "Chess.com", "Alice");
g.data = g.fen.map(() => ({ score: 21, d: 12, pv: [] }));
g.reviewedAt = 20;
await a.saveGame(g);
await a.saveGame(g);
await a.saveName("Chess.com", { name: "Alice", at: 10 });
await a.saveName("Lichess.org", { name: "Different", at: 15 });
const handles = {};
const result = mergeHistory([], handles, await client(id).read());
assert.equal(result.games.length, 1);
assert.deepEqual(result.games[0].data, g.data);
assert.equal(handles["Lichess.org"].name, "Different");
assert.equal(handles["Chess.com"].name, "Alice");
assert.equal(recent([...result.games, { ...g, source: "Shared" }]).length, 1);
assert.equal(
  mergeHistory([{ ...g, reviewedAt: 25 }], {}, await a.read()).pending.size,
  1,
);
for (const b of [client("other"), client(null), client(id, "password")]) {
  for (const action of [
    () => b.read(),
    () => b.saveGame(g),
    () => b.saveName("Chess.com", { name: "Bob", at: 21 }),
  ])
    await assert.rejects(action, { code: "permission-denied" });
}
console.log(
  "Review roundtrip, deduplication, handles and account isolation passed",
);
