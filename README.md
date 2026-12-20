# Aurum Originals

A 26-game provably fair arcade suite built with React 19, Vite, Tailwind CSS v4, and TypeScript. Styled in a warm smoked-espresso and burnished-gold palette, it runs entirely client-side with free virtual play credits (`$10,000.00` starting balance) persisted in `localStorage`.

> **Note:** Uses free-play virtual credits only. No real money, wagering, or external backend is required.

## Included Games (26)

Crash, Mines, Plinko, Dice, Limbo, Keno, Dragon Tower, Chicken, Pump, Slide, Hilo, Flip, Wheel, Darts, Snakes, Russian Roulette, Moles, Cash Hunt, Packs, Flappy, Marble Race, Lines, Blitz, Slice, Blackjack, and Roulette.

- **Layout:** Game display panel on top with a unified horizontal betting deck directly beneath on desktop and mobile.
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
| `npm test` | Run deterministic math and fairness unit tests |

## Project Structure

```text
├── index.html          # Entry HTML and font loading
├── vite.config.ts      # Vite + Tailwind v4 configuration
├── src/
│   ├── App.tsx         # App shell, navigation, wallet, and persistence
│   ├── components/     # Shared BetPanel, lobby, modals, and card/artwork UI
│   ├── data/           # 26-game catalog metadata
│   ├── engine/         # Pure-TS math, fairness (SHA-256/HMAC), and unit tests
│   ├── games/          # All 26 playable game components
│   ├── types/          # Shared TypeScript interfaces
│   └── utils/          # Procedural Web Audio sound engine
```

## Pushing to GitHub

This repository has no required secrets or environment variables to run. `.gitignore` already excludes `node_modules/`, `dist/`, `.env*` (keeping `.env.example`), `.aistudio/`, and `.playwright-cli/`.
