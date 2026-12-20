import { generateFloats, fairShuffle } from './fairness';
import { combination } from './math';

export type ArcadeDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

// ---------- Chicken (Cross the Road — 99% RTP) ----------
// 20/16/12/10 lanes depending on difficulty, survival odds per lane:
export const CHICKEN_CONFIG: Record<
  ArcadeDifficulty,
  { lanes: number; surviveProb: number; label: string }
> = {
  easy: { lanes: 18, surviveProb: 24 / 25, label: 'Easy' },
  medium: { lanes: 16, surviveProb: 22 / 25, label: 'Medium' },
  hard: { lanes: 14, surviveProb: 20 / 25, label: 'Hard' },
  expert: { lanes: 12, surviveProb: 17 / 25, label: 'Expert' },
};

export function calcChickenMultiplier(difficulty: ArcadeDifficulty, step: number): number {
  if (step <= 0) return 1;
  const { surviveProb } = CHICKEN_CONFIG[difficulty];
  return Math.floor((0.99 / Math.pow(surviveProb, step)) * 100) / 100;
}

export function generateChickenCrashStep(
  difficulty: ArcadeDifficulty,
  serverSeed: string,
  clientSeed: string,
  nonce: number
): number {
  const { lanes, surviveProb } = CHICKEN_CONFIG[difficulty];
  const floats = generateFloats(serverSeed, clientSeed, nonce, lanes);
  for (let i = 0; i < lanes; i++) {
    if (floats[i] >= surviveProb) return i + 1; // dies entering lane i+1
  }
  return lanes + 1; // survived all lanes!
}

// ---------- Pump (Balloon Inflation — 99% RTP) ----------
export const PUMP_CONFIG: Record<
  ArcadeDifficulty,
  { maxPumps: number; surviveProb: number; label: string }
> = {
  easy: { maxPumps: 16, surviveProb: 24 / 25, label: 'Easy' },
  medium: { maxPumps: 14, surviveProb: 21 / 25, label: 'Medium' },
  hard: { maxPumps: 12, surviveProb: 18 / 25, label: 'Hard' },
  expert: { maxPumps: 10, surviveProb: 14 / 25, label: 'Expert' },
};

export function calcPumpMultiplier(difficulty: ArcadeDifficulty, pumps: number): number {
  if (pumps <= 0) return 1;
  const { surviveProb } = PUMP_CONFIG[difficulty];
  return Math.floor((0.99 / Math.pow(surviveProb, pumps)) * 100) / 100;
}

export function generatePumpPopStep(
  difficulty: ArcadeDifficulty,
  serverSeed: string,
  clientSeed: string,
  nonce: number
): number {
  const { maxPumps, surviveProb } = PUMP_CONFIG[difficulty];
  const floats = generateFloats(serverSeed, clientSeed, nonce, maxPumps);
  for (let i = 0; i < maxPumps; i++) {
    if (floats[i] >= surviveProb) return i + 1;
  }
  return maxPumps + 1;
}

// ---------- Darts (Concentric Target — 99% RTP) ----------
export interface DartBand {
  label: string;
  multiplier: number;
  probability: number;
  color: string;
  minRadius: number;
  maxRadius: number;
}

export const DARTS_TABLES: Record<ArcadeDifficulty, DartBand[]> = {
  easy: [
    { label: 'Miss', multiplier: 0.5, probability: 0.40, color: '#38332C', minRadius: 0.72, maxRadius: 1.0 },
    { label: 'Outer', multiplier: 0.9, probability: 0.28, color: '#5A5044', minRadius: 0.48, maxRadius: 0.72 },
    { label: 'Mid', multiplier: 1.3, probability: 0.18, color: '#B88022', minRadius: 0.28, maxRadius: 0.48 },
    { label: 'Inner', multiplier: 2.0, probability: 0.10, color: '#2EC486', minRadius: 0.13, maxRadius: 0.28 },
    { label: 'Bullseye', multiplier: 2.6, probability: 0.04, color: '#E5A93C', minRadius: 0.0, maxRadius: 0.13 },
  ],
  medium: [
    { label: 'Miss', multiplier: 0.2, probability: 0.48, color: '#38332C', minRadius: 0.72, maxRadius: 1.0 },
    { label: 'Outer', multiplier: 0.8, probability: 0.24, color: '#5A5044', minRadius: 0.48, maxRadius: 0.72 },
    { label: 'Mid', multiplier: 1.5, probability: 0.15, color: '#B88022', minRadius: 0.28, maxRadius: 0.48 },
    { label: 'Inner', multiplier: 3.1, probability: 0.09, color: '#2EC486', minRadius: 0.13, maxRadius: 0.28 },
    { label: 'Bullseye', multiplier: 4.95, probability: 0.04, color: '#E5A93C', minRadius: 0.0, maxRadius: 0.13 },
  ],
  hard: [
    { label: 'Miss', multiplier: 0.0, probability: 0.56, color: '#38332C', minRadius: 0.72, maxRadius: 1.0 },
    { label: 'Outer', multiplier: 0.5, probability: 0.20, color: '#5A5044', minRadius: 0.48, maxRadius: 0.72 },
    { label: 'Mid', multiplier: 1.8, probability: 0.13, color: '#B88022', minRadius: 0.28, maxRadius: 0.48 },
    { label: 'Inner', multiplier: 4.4, probability: 0.08, color: '#2EC486', minRadius: 0.13, maxRadius: 0.28 },
    { label: 'Bullseye', multiplier: 10.13, probability: 0.03, color: '#E5A93C', minRadius: 0.0, maxRadius: 0.13 },
  ],
  expert: [
    { label: 'Miss', multiplier: 0.0, probability: 0.72, color: '#38332C', minRadius: 0.72, maxRadius: 1.0 },
    { label: 'Outer', multiplier: 0.4, probability: 0.14, color: '#5A5044', minRadius: 0.48, maxRadius: 0.72 },
    { label: 'Mid', multiplier: 2.0, probability: 0.08, color: '#B88022', minRadius: 0.28, maxRadius: 0.48 },
    { label: 'Inner', multiplier: 6.0, probability: 0.045, color: '#2EC486', minRadius: 0.13, maxRadius: 0.28 },
    { label: 'Bullseye', multiplier: 33.6, probability: 0.015, color: '#E5A93C', minRadius: 0.0, maxRadius: 0.13 },
  ],
};

export function calcDartsRTP(difficulty: ArcadeDifficulty): number {
  return DARTS_TABLES[difficulty].reduce((s, b) => s + b.multiplier * b.probability, 0);
}

export function throwDartOutcome(
  difficulty: ArcadeDifficulty,
  serverSeed: string,
  clientSeed: string,
  nonce: number
): { band: DartBand; radius: number; angle: number } {
  const [f1, f2, f3] = generateFloats(serverSeed, clientSeed, nonce, 3);
  const bands = DARTS_TABLES[difficulty];
  let acc = 0;
  let picked = bands[0];
  for (const b of bands) {
    acc += b.probability;
    if (f1 < acc) {
      picked = b;
      break;
    }
  }
  const radius = picked.minRadius + f2 * (picked.maxRadius - picked.minRadius);
  const angle = f3 * Math.PI * 2;
  return { band: picked, radius, angle };
}

// ---------- Snakes (12-tile dice circuit — 99% RTP) ----------
export const SNAKES_CONFIG: Record<
  ArcadeDifficulty,
  { snakes: number[]; multipliers: Record<number, number>; label: string }
> = {
  easy: {
    snakes: [7],
    multipliers: { 1: 1.0, 2: 1.15, 3: 1.1, 4: 1.25, 5: 1.15, 6: 1.5, 8: 1.2, 9: 1.35, 10: 1.4, 11: 2.0 },
    label: 'Easy',
  },
  medium: {
    snakes: [5, 9],
    multipliers: { 1: 1.1, 2: 1.3, 3: 1.25, 4: 1.6, 6: 1.4, 7: 1.9, 8: 1.5, 10: 2.2, 11: 3.0 },
    label: 'Medium',
  },
  hard: {
    snakes: [3, 7, 10],
    multipliers: { 1: 1.2, 2: 1.5, 4: 1.8, 5: 2.1, 6: 2.4, 8: 1.7, 9: 2.8, 11: 4.5 },
    label: 'Hard',
  },
  expert: {
    snakes: [2, 5, 8, 10],
    multipliers: { 1: 1.4, 3: 2.2, 4: 2.5, 6: 3.1, 7: 2.0, 9: 4.0, 11: 6.5 },
    label: 'Expert',
  },
};

export function rollTwoDice(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  step: number
): [number, number] {
  const floats = generateFloats(serverSeed, clientSeed, nonce, step * 2 + 2);
  const d1 = Math.floor(floats[step * 2] * 6) + 1;
  const d2 = Math.floor(floats[step * 2 + 1] * 6) + 1;
  return [d1, d2];
}

// ---------- Russian Roulette (6 chambers — 99% RTP) ----------
export function calcRussianMultiplier(bullets: number, pullsSurvived: number): number {
  if (pullsSurvived <= 0) return 1;
  const safeChambers = 6 - bullets;
  if (pullsSurvived > safeChambers) return calcRussianMultiplier(bullets, safeChambers);
  return Math.floor(((0.99 * combination(6, pullsSurvived)) / combination(safeChambers, pullsSurvived)) * 100) / 100;
}

export function generateBulletChambers(
  bullets: number,
  serverSeed: string,
  clientSeed: string,
  nonce: number
): number[] {
  return fairShuffle([0, 1, 2, 3, 4, 5], serverSeed, clientSeed, nonce).slice(0, bullets);
}

// ---------- Moles (3x3 = 9 hatches — 99% RTP) ----------
export function calcMolesMultiplier(traps: number, safeOpened: number): number {
  if (safeOpened <= 0) return 1;
  const maxSafe = 9 - traps;
  if (safeOpened > maxSafe) return calcMolesMultiplier(traps, maxSafe);
  return Math.floor(((0.99 * combination(9, safeOpened)) / combination(maxSafe, safeOpened)) * 100) / 100;
}

export function generateMoleTraps(
  traps: number,
  serverSeed: string,
  clientSeed: string,
  nonce: number
): number[] {
  return fairShuffle([0, 1, 2, 3, 4, 5, 6, 7, 8], serverSeed, clientSeed, nonce).slice(0, traps);
}

// ---------- Cash Hunt (25 hidden targets — exact 99.00% RTP average: sum = 24.75) ----------
export const CASH_HUNT_EXACT_25: number[] = [
  0.1, 0.1, 0.1, 0.15, 0.2,
  0.2, 0.25, 0.25, 0.3, 0.3,
  0.4, 0.4, 0.5, 0.5, 0.6,
  0.7, 0.8, 0.9, 1.0, 1.2,
  1.5, 2.0, 2.5, 4.0, 5.8,
];

export function generateCashHuntBoard(
  serverSeed: string,
  clientSeed: string,
  nonce: number
): number[] {
  return fairShuffle(CASH_HUNT_EXACT_25, serverSeed, clientSeed, nonce);
}

// ---------- Packs (Foil Artifact Opener — 99% RTP per tier) ----------
export type PackTier = 'bronze' | 'silver' | 'gold' | 'obsidian';

export interface PackItem {
  name: string;
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'mythic';
  multiplier: number;
  probability: number;
  color: string;
}

export const PACK_TIERS: Record<PackTier, { label: string; items: PackItem[] }> = {
  bronze: {
    label: 'Bronze',
    items: [
      { name: 'Iron Shard', rarity: 'common', multiplier: 0.4, probability: 0.50, color: '#8A8075' },
      { name: 'Copper Seal', rarity: 'uncommon', multiplier: 0.9, probability: 0.28, color: '#B87B4B' },
      { name: 'Brass Compass', rarity: 'rare', multiplier: 1.5, probability: 0.14, color: '#2EC486' },
      { name: 'Gilded Key', rarity: 'epic', multiplier: 3.1, probability: 0.06, color: '#E5A93C' },
      { name: 'Sun Medallion', rarity: 'mythic', multiplier: 7.1, probability: 0.02, color: '#F5C76B' },
    ],
  },
  silver: {
    label: 'Silver',
    items: [
      { name: 'Quartz Fragment', rarity: 'common', multiplier: 0.25, probability: 0.56, color: '#8A8075' },
      { name: 'Slate Crest', rarity: 'uncommon', multiplier: 0.8, probability: 0.22, color: '#9DA7B2' },
      { name: 'Jade Scarab', rarity: 'rare', multiplier: 1.8, probability: 0.13, color: '#2EC486' },
      { name: 'Royal Signet', rarity: 'epic', multiplier: 4.0, probability: 0.07, color: '#E5A93C' },
      { name: 'Crown Relic', rarity: 'mythic', multiplier: 8.0, probability: 0.02, color: '#F5C76B' },
    ],
  },
  gold: {
    label: 'Gold',
    items: [
      { name: 'Carbon Chip', rarity: 'common', multiplier: 0.1, probability: 0.62, color: '#787064' },
      { name: 'Amber Coin', rarity: 'uncommon', multiplier: 0.6, probability: 0.19, color: '#D49A4B' },
      { name: 'Emerald Prism', rarity: 'rare', multiplier: 2.0, probability: 0.11, color: '#2EC486' },
      { name: 'Aurum Chalice', rarity: 'epic', multiplier: 4.8, probability: 0.065, color: '#E5A93C' },
      { name: 'Imperial Idol', rarity: 'mythic', multiplier: 18.8, probability: 0.015, color: '#F5C76B' },
    ],
  },
  obsidian: {
    label: 'Obsidian',
    items: [
      { name: 'Ash Dust', rarity: 'common', multiplier: 0.0, probability: 0.72, color: '#5A534A' },
      { name: 'Onyx Dice', rarity: 'uncommon', multiplier: 0.5, probability: 0.14, color: '#8A8075' },
      { name: 'Jade Crown', rarity: 'rare', multiplier: 2.2, probability: 0.08, color: '#2EC486' },
      { name: 'Sovereign Core', rarity: 'epic', multiplier: 6.4, probability: 0.05, color: '#E5A93C' },
      { name: 'Astral Sovereign', rarity: 'mythic', multiplier: 42.4, probability: 0.01, color: '#F5C76B' },
    ],
  },
};

export function openPackOutcome(
  tier: PackTier,
  serverSeed: string,
  clientSeed: string,
  nonce: number
): PackItem {
  const [f] = generateFloats(serverSeed, clientSeed, nonce, 1);
  const items = PACK_TIERS[tier].items;
  let acc = 0;
  for (const item of items) {
    acc += item.probability;
    if (f < acc) return item;
  }
  return items[0];
}

// ---------- Flappy (Gate Runner — 99% RTP) ----------
export const FLAPPY_CONFIG: Record<
  ArcadeDifficulty,
  { surviveProb: number; label: string }
> = {
  easy: { surviveProb: 0.85, label: 'Easy' },
  medium: { surviveProb: 0.72, label: 'Medium' },
  hard: { surviveProb: 0.58, label: 'Hard' },
  expert: { surviveProb: 0.42, label: 'Expert' },
};

export function calcFlappyMultiplier(difficulty: ArcadeDifficulty, gates: number): number {
  if (gates <= 0) return 1;
  return Math.floor((0.99 / Math.pow(FLAPPY_CONFIG[difficulty].surviveProb, gates)) * 100) / 100;
}

export function generateFlappyCrashGate(
  difficulty: ArcadeDifficulty,
  serverSeed: string,
  clientSeed: string,
  nonce: number
): number {
  const p = FLAPPY_CONFIG[difficulty].surviveProb;
  const floats = generateFloats(serverSeed, clientSeed, nonce, 30);
  for (let i = 0; i < 30; i++) {
    if (floats[i] >= p) return i + 1;
  }
  return 31;
}

// ---------- Marble Race (4 marbles — 99% RTP = 3.96× winner) ----------
export const MARBLE_COLORS = [
  { id: 0, name: 'Gold', hex: '#E5A93C', dark: '#8A5E14' },
  { id: 1, name: 'Jade', hex: '#2EC486', dark: '#146E4A' },
  { id: 2, name: 'Crimson', hex: '#E55B4D', dark: '#8B261C' },
  { id: 3, name: 'Ivory', hex: '#E8E2D6', dark: '#857C6F' },
] as const;

export function generateMarbleWinner(
  serverSeed: string,
  clientSeed: string,
  nonce: number
): { winner: number; order: number[] } {
  const order = fairShuffle([0, 1, 2, 3], serverSeed, clientSeed, nonce);
  return { winner: order[0], order };
}

// ---------- Lines (3 harmonic multiplier bars — 99% RTP) ----------
export const LINES_PAYOUTS: Record<'low' | 'medium' | 'high', number[]> = {
  low: [0.3, 0.5, 0.8, 1.0, 1.2, 1.5, 1.63], // avg = 0.99
  medium: [0.0, 0.2, 0.5, 0.9, 1.2, 1.8, 2.33], // avg = 0.99
  high: [0.0, 0.0, 0.0, 0.2, 0.8, 1.5, 4.43], // avg = 0.99
};

export function rollLinesOutcome(
  risk: 'low' | 'medium' | 'high',
  serverSeed: string,
  clientSeed: string,
  nonce: number
): { bars: [number, number, number]; multipliers: [number, number, number]; avgMultiplier: number } {
  const floats = generateFloats(serverSeed, clientSeed, nonce, 3);
  const table = LINES_PAYOUTS[risk];
  const indices: [number, number, number] = [
    Math.floor(floats[0] * table.length),
    Math.floor(floats[1] * table.length),
    Math.floor(floats[2] * table.length),
  ];
  const mults: [number, number, number] = [table[indices[0]], table[indices[1]], table[indices[2]]];
  const avg = Math.round(((mults[0] + mults[1] + mults[2]) / 3) * 100) / 100;
  return { bars: indices, multipliers: mults, avgMultiplier: avg };
}

// ---------- Slice (Orb Slicer — 99% RTP) ----------
export function calcSliceMultiplier(bombs: number, totalOrbs: number, slicedSafe: number): number {
  if (slicedSafe <= 0) return 1;
  const maxSafe = totalOrbs - bombs;
  if (slicedSafe > maxSafe) return calcSliceMultiplier(bombs, totalOrbs, maxSafe);
  return Math.floor(((0.99 * combination(totalOrbs, slicedSafe)) / combination(maxSafe, slicedSafe)) * 100) / 100;
}

export function generateSliceBombs(
  bombs: number,
  totalOrbs: number,
  serverSeed: string,
  clientSeed: string,
  nonce: number
): number[] {
  const arr = Array.from({ length: totalOrbs }, (_, i) => i);
  return fairShuffle(arr, serverSeed, clientSeed, nonce).slice(0, bombs);
}
