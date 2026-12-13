# Tempo

Use Node 24 and run `npm ci`, then `npm run build`. Serve `dist` at the web root with WebAssembly MIME support, or open the self-contained `dist/Tempo.html`. Run `node regression.mjs` and `node render-test.mjs` to check the engine calculations, import formats, shared links and screen rendering.

Home opens on game import. A shared link contains the PGN, player names, annotations, position and any selected variation in the URL fragment. Only share games you intend to disclose. Imported games and completed scores stay in this browser. Interrupted reviews resume within the current session.

Stockfish 19 Lite uses up to 220 ms per position or depth 15 for a normal review, and 1.8 seconds or depth 20 for deep review. Live analysis runs a separate three-line search. A move's grade uses the engine's preference, change in estimated winning chances, opening database and tactical checks. Accuracy blends arithmetic and harmonic means of move scores, excluding forced replies. Phase boundaries use the opening book and remaining material. Game ratings are heuristic comparisons based on player ratings and accuracy differences. They are hidden for games shorter than 16 plies or without usable ratings. No official rating or external percentile is implied.

## Google accounts

Register the web app in Firebase Authentication, enable only Google, and authorize the deployed hostname. Put the public Firebase web configuration in public/google.json and rebuild. Only apiKey, authDomain, projectId and appId are needed. Never include service-account credentials or OAuth secrets. An empty object keeps guest mode active. The official Firebase browser SDK creates the user on first sign-in. Create the default Cloud Firestore database in production mode. Publish firestore.rules in Firestore → Rules, merging with any existing rules and checking for broader grants. Completed reviews and successful provider usernames sync per UID on save and on return. Imports awaiting review, settings and streaks stay local. Signing out leaves a UID-scoped cache on the device. Guest data stays separate.

Run node history-test.mjs with the Firestore emulator listening on 127.0.0.1 port 8617 and firestore.rules loaded. The test uses demo-tempo only.
