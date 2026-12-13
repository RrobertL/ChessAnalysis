import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";

export async function googleAccount(config, reload) {
  const auth = getAuth(initializeApp(config));
  await auth.authStateReady();
  const user = auth.currentUser;
  const uid = user?.uid;
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  // Remount from a clean state on any account change, including another tab.
  onAuthStateChanged(auth, (next) => {
    if (next?.uid !== uid) reload();
  });
  return {
    user,
    history: uid ? historyStore(getFirestore(auth.app), uid) : null,
    login: () => signInWithPopup(auth, provider),
    logout: () => signOut(auth),
  };
}

import {
  getFirestore,
  collection,
  doc,
  getDocs,
  setDoc,
} from "firebase/firestore/lite";
export function pack({ raw, source, user, data, deep, reviewedAt }) {
  return {
    raw,
    source,
    user,
    analysis: JSON.stringify(data),
    deep: !!deep,
    reviewedAt: reviewedAt || 0,
  };
}

export function historyStore(db, uid) {
  const root = doc(db, "tempoUsers", uid);
  const reviews = collection(root, "reviews"),
    handles = collection(root, "handles");
  return {
    async read() {
      const [r, h] = await Promise.all([getDocs(reviews), getDocs(handles)]);
      return {
        reviews: r.docs.map((x) => x.data()),
        handles: Object.fromEntries(h.docs.map((x) => [x.id, x.data()])),
      };
    },
    saveName: (source, name) => setDoc(doc(handles, source), name),
    async saveGame(game) {
      const record = pack(game);
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(game.id),
      );
      const id = Array.from(new Uint8Array(digest), (x) =>
        x.toString(16).padStart(2, "0"),
      ).join("");
      await setDoc(doc(reviews, id), record);
    },
  };
}
