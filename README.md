# Aurum Originals

A 26-game provably fair arcade suite built with React 19, Vite, Tailwind CSS v4, and TypeScript. Styled in a warm smoked-espresso and burnished-gold palette, it runs entirely client-side with free virtual play credits (`$10,000.00` starting balance) persisted in `localStorage`.

> **Note:** Uses free-play virtual credits only. No real money, wagering, or external backend is required.

## Included Games (26)

Crash, Mines, Plinko, Dice, Limbo, Keno, Dragon Tower, Chicken, Pump, Slide, Hilo, Flip, Wheel, Darts, Snakes, Russian Roulette, Moles, Cash Hunt, Packs, Flappy, Marble Race, Lines, Blitz, Slice, Blackjack, and Roulette.

- **Layout:** Game display panel on top with a unified horizontal betting deck directly beneath on desktop and mobile.
- **Public Chatroom + Dual Hourly Rain:** Collapsible right-hand chatroom (and mobile drawer) synced across browser tabs via `BroadcastChannel` + `localStorage`, topped with side-by-side **Balance Rain (0.3% of total balance hourly)** and **Wager Rain (funded by hourly wager volume)**.
- **Admin Panel (`syeedly@gmail.com`):** Full local control center for rain rates/timers/manual drops, global house edge/RTP, min/max bet limits, starting balance, maintenance mode, announcements, game enable/disable toggles for all 26 Originals, chat moderation, balance adjustments, and JSON export.
- **Fairness:** Pure-TypeScript SHA-256 and HMAC-SHA256 seed management with live outcome verification.
- **RTP Calibration:** 99.0% RTP across Originals, 99.5% Blackjack, and 97.3% European Roulette.

## Local Development

```bash
npm install
npm run dev
```

The dev server starts on `http://localhost:3000`.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server on port 3000 |
| `npm run build` | Build production bundle to `dist/` (also copies `src/assets` into `dist/src/assets`) |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Type-check the codebase with `tsc --noEmit` |
| `npm test` | Run deterministic math, fairness, rain, and platform unit tests |

## Project Structure

```text
├── db/
│   └── schema.sql      # Optional PostgreSQL schema blueprint for TestPostgree
├── index.html          # Entry HTML and font loading
├── vite.config.ts      # Vite + Tailwind v4 configuration
├── src/
│   ├── App.tsx         # App shell, navigation, wallet, chat/rain engine, and persistence
│   ├── components/     # BetPanel, ChatPanel, AdminPanel, AccountModal, lobby, and artwork UI
│   ├── data/           # 26-game catalog metadata
│   ├── engine/         # Pure-TS math, fairness (SHA-256/HMAC), platform logic, and unit tests
│   ├── games/          # All 26 playable game components
│   ├── types/          # Shared TypeScript interfaces
│   └── utils/          # Procedural Web Audio sound engine
```

## Pushing to GitHub (TestPostgree)

This repository runs locally with zero required secrets, Firebase dependencies, or external environment variables. An optional PostgreSQL schema blueprint is included at `db/schema.sql` whenever you wire the local store to a PostgreSQL backend. `.gitignore` already excludes `node_modules/`, `dist/`, `.env*` (keeping `.env.example`), `.aistudio/`, and `.playwright-cli/`.
