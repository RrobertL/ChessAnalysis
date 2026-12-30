# Chesslab

## Guest testing

Accounts are paused. Games, reports and daily progress stay in the current browser. Existing private account records remain separate and inaccessible. No mail setup is required for guest testing.

For launch, configure email and storage as described below, set `accountsEnabled` to `true` in `availability.js`, then rebuild and redeploy the frontend and backend together.

## Run the app

Use Node 24. From this directory run `npm ci`, `npm run build`, then `npm start`. Open http://localhost:3000. A prebuilt dist directory only needs Node 24 and `node server.mjs`. A static file host or dist/Chesslab.html supports guest mode only. The guest app still needs internet access to fetch public games.

When accounts are enabled, choose **Sign in → Create a Chesslab account**. Enter an email, verify the six-digit code and choose a separate password of 12–128 characters. Existing username accounts can keep using their password and add a verified email through **Settings → Account settings**. Use **Send me a code instead** to sign in with a verified email.

### Email delivery

Both servers use Resend. Set server-side `RESEND_API_KEY` and `EMAIL_FROM` (a bare address on a verified sender domain) in Vercel project settings for Production and redeploy. The sender domain can differ from the website domain. With either variable missing, email signup, linking and passwordless sign-in are unavailable. No verification code is returned by the API. A code expires after ten minutes or five wrong entries. Resend invalidates the previous code. Signup requires a separate single-use verification ticket valid for ten minutes. The address associated with a legacy account is verified while signed in.

For cloud sync, sign in before creating a report when accounts are enabled. Guest history stays separate. From **Report**, enter your Chess.com or Lichess username. Keep the page open for the initial analysis. The report reuses completed reviews. **Update report** refreshes the sample. Speed and period filters affect only the displayed statistics. The daily lesson and drills use the games selected at setup. They rotate on the local calendar day when you visit. There are no scheduled emails or push notifications.

## Accounts and hosting

The Node server uses a local SQLite database, scrypt with a unique random salt per account, and random seven-day sessions stored as token hashes. Session cookies are HTTP-only and SameSite Strict. Writes are scoped by the authenticated account. The server stores the last successful username for each provider, completed game PGNs and evaluations, the latest report selection, and current daily progress. It reconstructs the report and plan from saved reviews. The latest save wins. Guest data and a per-account cache remain on the device after logout. Clear site data on shared computers.

For a temporary HTTPS host, use a single Node instance behind a TLS reverse proxy with persistent storage. Set PUBLIC_ORIGIN to the exact external origin (e.g. https://chesslab.example.org, without a trailing slash), TEMPO_DB to a private persistent file outside dist, and PORT to the assigned port. HOST defaults to 127.0.0.1. Set HOST to 0.0.0.0 only if required by the hosting platform. A different origin requires signing in again. Retain the same database to keep accounts. Serve only through the Node server. Do not expose database files or include them in source control. The previous Firebase integration is inactive.

This build is for private testing. Before public registration, add recovery and account deletion, test backup and restore, set retention and privacy terms, enforce storage quotas and configure proxy rate limits. The built-in attempt limit is per process and uses the socket address, which may be shared by everyone behind a proxy. Vercel uses api/[route].js with a private Blob store connected via BLOB_READ_WRITE_TOKEN. Each account stores private records, password derivation data and hashed session identifiers. Sessions expire in seven days. Expired records need periodic cleanup. The sign-in throttle is per warm instance. Use only for testing.

## How to interpret the report

- The report selects up to 20 completed standard games, newest first. Chess.com archives are searched across months. Lichess requests up to 100 recent standard games. Both providers may limit public requests.
- Stockfish 19 Lite scans positions at depth 12 or 70 ms. For swings above 8 winning-chance points it revisits both positions at depth 15 or 300 ms. Normal single-game review uses depth 15 or 320 ms. Both compare up to three engine lines. Deep review uses depth 20 or 1.8 seconds. Engine estimates can change with search time.
- Estimated Elo compares each side’s accuracy against the players’ average rating for games of 16 or more plies. It is an informal estimate. No peer rankings are inferred. The chart runs from oldest to newest and skips missing values.
- Safe moves exclude blunders over 19 winning-chance points. Tactical counts use recognizable motifs in the top engine line, including forks, pins, promotion, loose pieces, favorable captures and short mates. A missed or allowed tactic needs a loss of at least 3 points. Motif detection is heuristic and may miss alternatives. Conversion measures wins among games reaching +2.5 on the player's turn. Clock pressure uses the previous recorded clock at or below 10% of base time, capped at 60 seconds. Opening accuracy uses the opening book and phase boundary. A dash means insufficient data.
- The plan uses a 10, 20 or 35 minute budget, including two minutes for a lesson. Unassisted solves return after 3, 7, 14 and 28 days. Assisted solves become eligible after two days. The app remembers positions offered, even when skipped, for up to 14 days. It excludes yesterday’s positions, favors different games and reserves some material for another day. Fixed training sets and manual replays are separate. Starter lessons rotate weekly. Puzzles ask for the stored engine choice. An alternative may also be sound.

## Coaching service

The same stateless POST /api/coach runs in api/coach.js on Vercel and in server.mjs locally. Stockfish stays in the browser. The request contains numeric game and position indices, rounded winning-chance loss, situation flags, review due dates and time/focus choices. No usernames, PGNs or raw boards are needed. coaching.js provides the same scheduling logic offline. Browser storage holds guest progress. Account sync uses the separate account endpoints.

Each drop of 3 percentage points or more contributes to one training topic, capped at 35 points to limit the effect of a single collapse. Tactical opportunities take precedence, then conversion in unwon games, clock pressure, opening errors, blunders and remaining decisions. These are coaching priorities, not proof of causality or promised Elo gains. The scheduler deduplicates positions by board, turn, castling and en passant, prioritizes due reviews, and weights selected concerns by 1.8. Groups receive practice proportional to the square root of their loss totals. Book depth counts half-moves through the last named line. Opening time uses successive clock readings plus increment and skips games with sparse readings.

## Tests

Run `node regression.mjs`, `node report-test.mjs`, and `node render-test.mjs`. Run `node email-test.mjs` and `node rotation-test.mjs` for account and schedule checks. The browser smoke test launches a disposable in-memory server with an isolated test inbox. Run `node smoke.mjs` with Chromium installed at /usr/bin/chromium. It creates temporary test accounts and simulates two months of public archives with real Stockfish analysis.


## Training studio

Open #supercoach. Report and studio share the same player, training schedule, scoring rules and daily completions. Additional practice modes have their own scores. A Woodpecker set stays fixed until reset, with the last result, clean best and level saved between rounds. A timed round starts over if interrupted. Progress compares two consecutive equal samples of up to 20 finished analyzed games each at one speed. The two samples are descriptive and cannot establish that training caused a change.

Sparring styles prefer specific moves among five Stockfish candidates within 90 centipawns of its top score. Rival uses the top line. These are heuristics without human rating calibration. Alternative drill moves use a five-line check at up to depth 13 and 1 second, with a 25 centipawn tolerance. Guided notes are deterministic. No language model, payment service or chat subscription is used.

## Training progress

Build a report and return Home for Today, Player DNA, Mistake patterns and Roadmap. Player DNA shows seven decision metrics on a 0–100 scale. The radar compares overlapping samples. Each metric needs at least eight decisions for a previous-report comparison. Patterns rank by total winning-chance loss capped at 35 points per decision. The labels describe the position and available replies. They cannot establish why a player made a mistake.

Each of four self-paced weeks ends with up to five distinct positions from that player's games. Unseen positions come first. Hints and incorrect attempts make a solve assisted. An 80% clean score moves the focus to another available topic. Otherwise it repeats if still present. The next day's scheduler doubles the focus weight while keeping spaced reviews first. Small assessments are practice feedback, not evidence of a rating change.

Run `node development-test.mjs` for training metrics, checkpoints, review priorities and same-depth engine comparisons.

## Puzzle library

The 12,000 positions in `public/puzzles.json` come from the [Lichess puzzle database](https://database.lichess.org/#puzzles), CC0, December 2026 snapshot. Each ID links back to its source. We apply the opponent's setup move before presenting the board. Run `node build-puzzles.mjs path/to/first-100000-lines.csv` to regenerate from the uncompressed database. The script partitions by primary motif and rejects duplicate games and playable positions. Preserve existing puzzle IDs when refreshing the library.

Daily lessons use five positions from a rotating skill. Mixed sets include five different skills. The selector prefers unseen positions, then the oldest entries within the eligible pool. Difficulty adjusts from first-try outcomes. This training target is unrelated to player ratings. Practice, daily sets, errors and bookmarks are stored in this browser. Woodpecker deliberately repeats one timed set until reset. The short mate basics course remains available separately.

Run `node puzzle-test.mjs` and, with the local server running on port 3050, `node puzzle-browser-test.mjs`.
