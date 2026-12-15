# MyanRena — မြန်မာ့ Mini-Game Arena

Myanmar-first bilingual (မြန်မာ / English) mini-game arena hub with a
Myanmar village-night identity: lanterns, pagoda silhouette, navy &
antique-gold AAA presentation.

**Play:** https://yanlinnaung98.github.io/MyanRena/

## Games
- **၄ လုံးတန်း (Connect Four)** vs မောင်ဖိုးသား
- **Tic-Tac-Toe** vs မပုတု
- **ကျောက်တုံး-ကတ်ကြေး-စက္ကူ (Rock Paper Scissors)**
- **ပညာရှိ ဇီးကွက် ဉာဏ်စမ်း (Wise Owl Quiz)** — solo, quick match, custom rooms

Each game supports Solo vs AI (Easy/Medium/Hard), multiplayer matchmaking
(bot-fill), and custom rooms. Around the games: XP + 8 rank tiers,
profile frames/banners, tournaments, leaderboard, social (friends, DMs,
challenges), settings, and synthesized WebAudio sound. **Guest play** lets
you tap PLAY and start immediately — progress is kept on the device and an
account can be created later.

## Run locally
Requires Node.js ≥ 24.12 (< 25).

```bash
cd vanguard-arena
npm install --legacy-peer-deps
npm run lint   # tsc --noEmit
npm test       # game engine + towns tests
npm run dev    # Express + Vite + WebSocket, http://localhost:3000
```

Production-style local run:

```bash
npm run build
NODE_ENV=production DATA_DIR=./data PORT=3000 npm start
curl http://localhost:3000/healthz
```

## Deploy
- **GitHub Pages (production):** pushing to `main` with changes under
  `vanguard-arena/**` or `public/**` runs `.github/workflows/deploy.yml`
  (audit, build, typecheck, tests, backend smoke test) and deploys to
  https://yanlinnaung98.github.io/MyanRena/ . The Pages build uses Firebase
  Auth/Firestore; guest/local progress uses localStorage.
- **Node server (optional):** `server.ts` (Express REST + WebSocket +
  SQLite) runs when `VITE_USE_SERVER_API=true`; see `BACKEND_DEPLOYMENT.md`.
  It is not currently deployed (free-tier payment-info requirement).
- **Android:** Capacitor wrapper generated in CI
  (`.github/workflows/build-game-apk.yml`); signed release needs the
  keystore secrets in `ANDROID_RELEASE_SIGNING.md`.

## Layout
- `vanguard-arena/` — React 19 + TypeScript + Vite + Tailwind app + server
- `public/assets/` — character/game media copied into the Pages build
- `UI_UX_DESIGN_SYSTEM.md` — navy/antique-gold Myanmar design system
