# APPLE WORM ADVENTURE

A full-stack grid puzzle game with a **server-verified rewarded-ad economy** (VELoop style).

## 1. Project overview
Guide a worm to eat apples, grow, avoid traps and reach the portal across 120 solver-verified levels, with an admin level editor. React + Vite client, Express + MongoDB server, one shared game engine on both sides.

The game name comes from one place: `VITE_GAME_NAME` (client, [gameConfig.js](client/src/config/gameConfig.js)) and `GAME_NAME` (server, [env.js](server/config/env.js)). Change them and rebuild: title, SEO/OG tags, PWA manifest, header, footer, logo, modals and server messages follow.

## 2. Reference game
Gameplay concept studied from "Snake Puzzle: Slither to Eat". No assets, levels, names or UI were copied: art is CSS/SVG, sound is generated with WebAudio, and every level is our own.

## 3. Gameplay
A **side-view gravity puzzle**. Each key press, swipe, click or D-pad press moves the worm one cell. If nothing solid is under any segment, the whole worm falls, so a long worm can bridge gaps and climb.

- Controls: arrows / WASD, swipe, click, on-screen buttons. Undo, hint, restart, pause.
- Apples: normal, golden (bonus score), mega (several segments), mystery (deterministic effect).
- Obstacles: walls, spikes, pits, saw blades, moving blocks, locked gates, crumbling leaf bridges, ice, jelly, mushroom springs, teleporters, switches with doors, pressure plates with doors, one-way gates, pushable blocks.
- Objectives: classic, collection, length, rescue, key and gate, limited moves, perfect route.
- **Time apple (blue clock apple) and timed levels** (`timeLimit` in seconds, e.g. levels 111, 112, 118-120): the clock starts on the first move, each Time apple adds 5 seconds, a revive gives back half the clock. Time apples are never required. The clock is shown in the browser, but the server re-checks it: it refuses a time-out report that arrives before the clock could have run out, and refuses a completion that took far longer than the allowance (+20 s grace). Pausing is disabled on timed levels.
- **Rotating spike** (`V`): deadly on every second move, so the route has to be timed. **Breakable brick** (`H`): only a worm of length 4 or more smashes through, so the worm has to eat first.
- Leaf bridges (`C`) crumble after the worm leaves them, which covers the "bridge" and "breakable platform" ideas from the brief.

## 4. Game architecture
```
client/src/  components/ pages/ context/ hooks/ config/ economy/
             services/ (auth, game, reward, wallet) + services/ads/ (adService, rewardedAdService, adProviderAdapter)
             game/ (useGame, stateMachine, audio) + game/core/ (engine, solver, scoring, levels)
server/      routes/ services/ (+ services/ads/) models/ config/ middleware/ shared/ (copy of game/core)
scripts/     buildLevels.mjs + bonusLevels.mjs (generate + validate levels), syncShared.mjs
```
The client sends a move log (`U/D/L/R`, `Z` = undo). The server replays it with the same engine and computes score, stars and coins itself.

Game states: `LOADING, READY, PLAYING, MOVING, APPLE_COLLECTED, PAUSED, FAILED, OUT_OF_MOVES, REVIVE_PENDING, REVIVED, REWARD_PENDING, COMPLETED`.

## 5. Level system
Data-driven ASCII maps in `levels.data.js`. Levels 1-10 are hand-made, 11-50 are generated with a seeded RNG and accepted only when the BFS solver proves them solvable (`isLevelSolvable`). `par` is the solver optimum.

| Levels | World | Difficulty |
|---|---|---|
| 1-10 | Green Forest | tutorial |
| 11-20 | Candy Land | easy |
| 21-30 | Crystal Cave | medium |
| 31-40 | Frozen Valley | hard |
| 41-50 | Dark Castle | expert |
| 51-100 | Portal Peaks, Switch Works, Pressure Caves, Arrow Canyon, Block Yard (one new obstacle each) | bonus |
| 101-110 | Grand Finale (two obstacles per level) | bonus |
| 111-120 | Clockwork Grove: Time apples, rotating spikes, breakable bricks | bonus |

Admins can build levels at `/admin/levels`. A level is stored only if the solver can finish it; published ones appear under "Community levels" and pay no coins or ranking.

Level select shows completion, stars, best score and best moves. Levels unlock one by one. The **Daily Apple Challenge** picks one layout per UTC day and adds a move limit.

## 6. Economy Design
All values are stored in MongoDB (`economyconfigs`) over defaults in [economyDefaults.js](server/config/economyDefaults.js), editable by an admin at runtime without rebuilding the frontend.

**How users earn**

| Source | Coins (default) |
|---|---|
| Welcome bonus | 100 |
| Level completion / golden apple / 3 stars | 25 / +10 / +20 (replays pay 20%) |
| Daily login streak | 25 rising to 80, flat after day 7 |
| Daily challenge | 100 once per day |
| Achievements | one-time, 10-150 |
| Missions, Spin & Win | one-time / once per day |
| Verified rewarded ads | doubles level, daily-login or challenge coins |

**Seasonal events** add a configurable bonus (default 20%) to level coins while an event is running. **A/B testing** (`abTest` in the economy config, off by default) gives a share of players a different level reward and compares both groups in admin analytics.

**How users spend**: hint 50, extra undo 40, Magic Booster 100 (3 undos), cosmetics 500. Score is separate from coins and cannot be bought.

**How advertising supports rewards**: Rewarded ad → verified event → capped reward → ledger. The budget model (revenue per 1000 impressions × reward share ÷ coin value) gives the maximum coins one ad may pay; the admin dashboard shows liability against that budget.

## 7. Rewarded ads
Rewarded ads are opt-in only and every level can be finished without ads. One optional, skippable **interstitial** slot exists (a mock "sponsored break", labelled as a demo). The server decides whether it may show (`POST /api/ads/interstitial`): only when a level-complete screen is closed, at most once every `interstitial.everyNLevels` levels, never inside the `interstitial.cooldownSeconds` cooldown (default 120 s) and never within `minSecondsAfterRewarded` of a rewarded ad. It never appears during play or before a restart. All values are editable under Admin -> Economy. Both providers (`mock`, `mock-video`) are **mocks**, labelled in the UI; neither is a real ad network. `rewardedAd.secondProviderPercent` splits traffic between them.

**Why the ad provider is a mock:** a real web rewarded-ad network needs an approved domain and a publisher account, which is not possible in a local/internship setup. The brief allows a provider abstraction with a mock integration (section 111), so the architecture is the real thing and only the provider is simulated: game -> ad placement -> provider adapter -> reward verification -> backend -> ledger -> reward.

**Plugging in a real provider later:** (1) load the provider's SDK in [rewardService.js](client/src/services/rewardService.js) instead of the mock player; (2) implement signature / event verification for that provider in [adProviderAdapter.js](server/services/ads/adProviderAdapter.js); (3) keep everything after verification as it is (caps, cooldown, idempotency, ledger). Secrets (API keys, publisher id) belong in the host's environment variables, never in git.

## 8. Ad placements
`REVIVE, DOUBLE_SCORE, DOUBLE_COINS, EXTRA_MOVES, HINT, BOOSTER, DAILY_REWARD, COSMETIC_UNLOCK`

## 9. Reward verification
`OFFERED → REQUESTED → AD_STARTED → AD_COMPLETED → VERIFYING → VERIFIED → GRANTED` (or `REJECTED` / `EXPIRED`)

1. Opportunity and request: the server checks eligibility, caps and cooldown.
2. The provider plays the ad. The mock enforces a minimum watch time on the server and signs an `adEventId` (HMAC).
3. Verify: atomic claim, signature check, ledger row with a unique `adEventId`.
4. Claim: atomic `VERIFIED → GRANTED`, effect applied once.

A client "ad finished" flag alone never grants anything.

### Economic safety
| Protection | Default / mechanism |
|---|---|
| Revive cap | 1 per level |
| Double-score cap | 1 per level |
| Double-coins cap | 1 per level |
| Extra moves / hint ad / booster ad caps | 1 / 2 / 1 per level |
| Session, hourly, daily caps | 5 / 8 / 15 |
| Ad cooldown | 30 seconds |
| Duplicate protection (idempotency) | unique `adEventId` + atomic state changes |
| Server validation | rewards computed server-side; HMAC-signed events |
| Reward transaction ledger | `rewardtransactions` |
| Wallet ledger | `wallettransactions` with balance before and after |

## 10. Wallet
Balance changes only through atomic `$inc` plus an append-only ledger entry (`CREDIT, DEBIT, REVERSAL, BONUS, AD_REWARD, LEVEL_REWARD, BOOSTER_PURCHASE`).

## 11. Database
Collections: users, playerprogresses, gamesessions, adopportunities, rewardtransactions, wallettransactions, economyconfigs, userachievements, analyticsevents, customlevels. Levels and achievement definitions are versioned in code; the daily challenge is derived from the date.

## 12. API (all under `/api`)
- Auth: `POST /auth/register|login|logout`, `GET /auth/me`
- Game: `POST /games/start`, `GET /games/challenge|progress|history|:id`, `POST /games/:id/fail|complete|hint|undo|booster`
- Per-feature ads: `POST /games/:id/{revive,double-score,double-coins,extra-moves,hint,booster}/{request,verify}`
- Rewards: `POST /rewards/ad/opportunity|request|verify|claim`, `GET /rewards/center|history|balance|daily`, `POST /rewards/daily/claim`
- Cosmetics: `GET /cosmetics`, `POST /cosmetics/equip|buy`
- Extras: `GET /missions`, `POST /missions/:id/claim`, `GET /spin`, `POST /spin/play`
- Social: `GET /leaderboard?period=all|weekly|monthly|friends`, `GET|POST /friends`, `DELETE /friends/:id`, `GET /achievements`
- Other: `GET /meta`, `/economy/config`, `/events`, `/wallet`, `/levels/custom`, `/levels/custom/:id`
- Admin: `GET /admin/analytics|rewards|economy|levels/:id/validate`, `PUT /admin/economy`, `POST /admin/economy/reset`, `GET|POST /admin/custom-levels`, `PUT|DELETE /admin/custom-levels/:id`

## 13. Authentication
bcrypt password hashes, JWT (Bearer header and httpOnly cookie, `secure` in production), protected routes, `admin` role for the `ADMIN_EMAIL` account, rate limiting, helmet, CORS limited to `CLIENT_ORIGIN`.

## 14. Anti-cheat
Move-log replay; rejected: incomplete or malformed logs, impossible speed, fewer moves than the solver optimum, locked levels, other users' sessions, duplicate completion, replayed or forged ad events, out-of-range economy edits, time-outs reported too early and timed runs that took far longer than the clock allows.

### Email
`server/services/emailService.js` holds the templates (welcome email on signup). They always use `GAME_NAME`. The transport is a **mock**: it logs the message and records an `email_sent` event; plug a real provider into `send()`. Admins can preview a template at `GET /api/admin/email-preview/welcome`.

## 15. Environment variables
See [.env.example](.env.example). Required: `VITE_GAME_NAME`, `VITE_API_URL`, `GAME_NAME`, `MONGODB_URI`, `JWT_SECRET`. Also `CLIENT_ORIGIN`, `ADMIN_EMAIL`, `AD_PROVIDER`, `AD_PROVIDER_SECRET`. Real `.env` files are git-ignored.

### Run locally
```
cd server && cp .env.example .env    # fill in values
npm install && npm run dev           # API on :5000
cd client && cp .env.example .env
npm install && npm run dev           # app on :5173
node scripts/buildLevels.mjs         # only after changing level rules
node scripts/syncShared.mjs          # after changing client/src/game/core
cd server && node scripts/e2e.js     # end-to-end tests (in-memory MongoDB)
```
Node 22.12+.

## 16. Deployment
Live:
- Frontend (Vercel): https://apple-worm-adventure-eight.vercel.app
- Backend (Render): https://apple-worm-adventure-api-57ij.onrender.com
- Database: MongoDB Atlas (free M0 cluster)

Setup used:
- Backend (Render): root `server`, build `npm install`, start `npm start`, set the server variables (`CLIENT_ORIGIN` = frontend URL).
- Frontend (Vercel): root `client`, build `npm run build`, output `dist`, set `VITE_GAME_NAME` and `VITE_API_URL` (backend URL + `/api`). Add a rewrite of all paths to `/index.html`.

## 17. Screenshots
| | |
|---|---|
| ![Landing](docs/screenshots/landing.png) | ![Dashboard](docs/screenshots/dashboard.png) |
| ![Levels](docs/screenshots/levels.png) | ![Clockwork Grove worlds](docs/screenshots/levels-finale.png) |
| ![Level complete](docs/screenshots/complete.png) | ![Daily challenge](docs/screenshots/challenge-done.png) |
| ![Timed level with Time apple](docs/screenshots/timed.png) | ![Rotating spikes, bricks and Time apples](docs/screenshots/obstacles.png) |
| ![Wardrobe](docs/screenshots/wardrobe.png) | ![Rewards](docs/screenshots/rewards.png) |
| ![Leaderboard](docs/screenshots/leaderboard.png) | ![Badges](docs/screenshots/achievements.png) |
| ![Wallet](docs/screenshots/wallet.png) | ![Profile](docs/screenshots/profile.png) |
| ![Admin analytics](docs/screenshots/admin-analytics.png) | ![Admin economy](docs/screenshots/admin-economy.png) |
| ![Admin players (paged lists)](docs/screenshots/admin-players.png) | ![Level editor](docs/screenshots/level-editor.png) |
| ![Mobile home](docs/screenshots/m-dashboard.png) | ![Mobile levels](docs/screenshots/m-levels.png) |
| ![Mobile gameplay](docs/screenshots/m-game.png) | |

## 18. Demo video
Watch the full demo (about 6 minutes, captions only): https://youtu.be/0W9dmNGpAco

## 19. Known limitations
- The ad provider is a mock. A real network with server-side verification plugs in through `services/ads/`.
- A modified client could leave invalid attempts out of its move log and earn the perfect-route bonus.
- Offline mode is practice only (nothing saved or rewarded). The service worker runs in production builds.
- The reward budget model allows about 2 coins per ad at the default values, well below what ads pay out; tune `budget.coinValueUsd` or reward values with real revenue data.
- Email is a mock transport (no real provider connected). The interstitial is a mock slot, not a real ad network.
- The timed clock runs in the browser; the server only enforces a generous upper bound, so a cheater can at most gain the grace time.
- Admin lists show the latest 100 rows from the server and page through them 10 at a time.

## Why MERN
One language across client, server and the shared engine, so the server validates moves with the exact code the browser runs. MongoDB suits admin-editable economy config and append-only ledgers.
