import type { CardData } from '../types/game';
import { generateFloats, fairShuffle } from './fairness';

// ---------- Shared Formatting & Combinatorics ----------

export function formatMoney(value: number): string {
  const abs = Math.abs(value);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return value < 0 ? `-$${formatted}` : `$${formatted}`;
}

export function formatMultiplier(mult: number): string {
  if (!Number.isFinite(mult)) return '0.00×';
  if (mult >= 1000) {
    return `${mult.toLocaleString('en-US', { maximumFractionDigits: 0 })}×`;
  }
  if (mult >= 100) {
    return `${mult.toFixed(1)}×`;
  }
  if (mult >= 10) {
    return `${mult.toFixed(2)}×`;
  }
  if (mult < 1 && mult > 0) {
    return `${Number(mult.toFixed(2))}×`;
  }
  return `${mult.toFixed(2)}×`;
}

export function combination(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  let r = 1;
  const eff = Math.min(k, n - k);
  for (let i = 1; i <= eff; i++) {
    r = (r * (n - eff + i)) / i;
  }
  return r;
}

// ---------- Dice (99% RTP) ----------

export function calcDiceMultiplier(winChance: number): number {
  const clamped = Math.min(98, Math.max(0.01, winChance));
  return Math.floor((99 / clamped) * 10000) / 10000;
}

export function calcDiceChanceFromMultiplier(multiplier: number): number {
  const clamped = Math.min(9900, Math.max(1.0102, multiplier));
  return Math.floor((99 / clamped) * 100) / 100;
}

export function rollDice(serverSeed: string, clientSeed: string, nonce: number): number {
  const [f] = generateFloats(serverSeed, clientSeed, nonce, 1);
  return Math.floor(f * 10001) / 100; // 0.00 to 100.00
}

export function isDiceWin(roll: number, target: number, mode: 'over' | 'under'): boolean {
  return mode === 'over' ? roll > target : roll < target;
}

// ---------- Limbo (99% RTP) ----------

export function rollLimbo(serverSeed: string, clientSeed: string, nonce: number): number {
  const [f] = generateFloats(serverSeed, clientSeed, nonce, 1);
  const floatPoint = 0.99 / Math.max(1e-9, 1 - f);
  const result = Math.max(1.0, Math.floor(floatPoint * 100) / 100);
  return Math.min(result, 1_000_000);
}

export function calcLimboWinChance(targetMultiplier: number): number {
  return Math.min(98.01, Math.max(0.0001, 99 / Math.max(1.01, targetMultiplier)));
}

// ---------- Crash (99% RTP) ----------

export function generateCrashPoint(serverSeed: string, clientSeed: string, nonce: number): number {
  return rollLimbo(serverSeed, clientSeed, nonce);
}

export function crashMultiplierSmooth(elapsedSec: number): number {
  return Math.exp(0.092 * elapsedSec);
}

export function crashMultiplierAtElapsed(elapsedSec: number): number {
  // Authentic smooth exponential climb: 2x around 7.5s, 10x around 25s
  return Math.floor(Math.exp(0.092 * elapsedSec) * 100) / 100;
}

export function elapsedForCrashMultiplier(mult: number): number {
  return Math.log(Math.max(1, mult)) / 0.092;
}

// ---------- Mines (99% RTP) ----------

export function calcMinesMultiplier(mineCount: number, revealedSafe: number): number {
  if (revealedSafe <= 0) return 1;
  const maxSafe = 25 - mineCount;
  if (revealedSafe > maxSafe) return calcMinesMultiplier(mineCount, maxSafe);
  const mult = (0.99 * combination(25, revealedSafe)) / combination(maxSafe, revealedSafe);
  if (mult >= 1000) return Math.floor(mult);
  return Math.floor(mult * 100) / 100;
}

export function generateMinePositions(
  mineCount: number,
  serverSeed: string,
  clientSeed: string,
  nonce: number
): number[] {
  const indices = Array.from({ length: 25 }, (_, i) => i);
  return fairShuffle(indices, serverSeed, clientSeed, nonce).slice(0, mineCount);
}

// ---------- Dragon Tower (99% RTP) ----------

export type TowerDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

export const TOWER_CONFIG: Record<
  TowerDifficulty,
  { cols: number; traps: number; label: string; rows: number }
> = {
  easy: { cols: 4, traps: 1, label: 'Easy', rows: 9 },
  medium: { cols: 3, traps: 1, label: 'Medium', rows: 9 },
  hard: { cols: 2, traps: 1, label: 'Hard', rows: 9 },
  expert: { cols: 3, traps: 2, label: 'Expert', rows: 9 },
};

export function calcTowerMultiplier(difficulty: TowerDifficulty, clearedRows: number): number {
  if (clearedRows <= 0) return 1;
  const { cols, traps } = TOWER_CONFIG[difficulty];
  const safeProb = (cols - traps) / cols;
  const mult = 0.99 / Math.pow(safeProb, clearedRows);
  return Math.floor(mult * 100) / 100;
}

export function generateTowerBoard(
  difficulty: TowerDifficulty,
  serverSeed: string,
  clientSeed: string,
  nonce: number
): number[][] {
  const { cols, traps, rows } = TOWER_CONFIG[difficulty];
  const floats = generateFloats(serverSeed, clientSeed, nonce, rows * cols);
  const board: number[][] = [];
  let idx = 0;

  for (let r = 0; r < rows; r++) {
    const positions = Array.from({ length: cols }, (_, c) => c);
    for (let i = positions.length - 1; i > 0; i--) {
      const j = Math.floor(floats[idx++] * (i + 1));
      const tmp = positions[i];
      positions[i] = positions[j];
      positions[j] = tmp;
    }
    // 1 = trap, 0 = safe
    const row = Array(cols).fill(0);
    for (let t = 0; t < traps; t++) {
      row[positions[t]] = 1;
    }
    board.push(row);
  }
  return board;
}

// ---------- Coinflip (99% RTP) ----------

export function calcCoinflipMultiplier(streak: number): number {
  if (streak <= 0) return 1;
  return Math.round(0.99 * Math.pow(2, streak) * 100) / 100;
}

export function flipCoinOutcome(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  step = 0
): 'heads' | 'tails' {
  const floats = generateFloats(serverSeed, clientSeed, nonce, step + 1);
  return floats[step] < 0.5 ? 'heads' : 'tails';
}

// ---------- Plinko (99% RTP exact binomial multiplier tables) ----------

export type PlinkoRisk = 'low' | 'medium' | 'high';

export const PLINKO_ROWS = [8, 9, 10, 11, 12, 13, 14, 15, 16] as const;

export const PLINKO_MULTIPLIERS: Record<PlinkoRisk, Record<number, number[]>> = {
  low: {
    8: [5.6, 2.1, 1.1, 1, 0.5, 1, 1.1, 2.1, 5.6],
    9: [5.6, 2, 1.6, 1, 0.7, 0.7, 1, 1.6, 2, 5.6],
    10: [8.9, 3, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 3, 8.9],
    11: [8.4, 3, 1.9, 1.3, 1, 0.7, 0.7, 1, 1.3, 1.9, 3, 8.4],
    12: [10, 3, 1.6, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 1.6, 3, 10],
    13: [8.1, 4, 3, 1.9, 1.2, 0.9, 0.7, 0.7, 0.9, 1.2, 1.9, 3, 4, 8.1],
    14: [7.1, 4, 1.9, 1.4, 1.3, 1.1, 1, 0.5, 1, 1.1, 1.3, 1.4, 1.9, 4, 7.1],
    15: [15, 8, 3, 2, 1.5, 1.1, 1, 0.7, 0.7, 1, 1.1, 1.5, 2, 3, 8, 15],
    16: [16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1, 0.5, 1, 1.1, 1.2, 1.4, 1.4, 2, 9, 16],
  },
  medium: {
    8: [13, 3, 1.3, 0.7, 0.4, 0.7, 1.3, 3, 13],
    9: [18, 4, 1.7, 0.9, 0.5, 0.5, 0.9, 1.7, 4, 18],
    10: [22, 5, 2, 1.4, 0.6, 0.4, 0.6, 1.4, 2, 5, 22],
    11: [24, 6, 3, 1.8, 0.7, 0.5, 0.5, 0.7, 1.8, 3, 6, 24],
    12: [33, 11, 4, 2, 1.1, 0.6, 0.3, 0.6, 1.1, 2, 4, 11, 33],
    13: [43, 13, 6, 3, 1.3, 0.7, 0.4, 0.4, 0.7, 1.3, 3, 6, 13, 43],
    14: [58, 15, 7, 4, 1.9, 1, 0.5, 0.2, 0.5, 1, 1.9, 4, 7, 15, 58],
    15: [88, 18, 11, 5, 3, 1.3, 0.5, 0.3, 0.3, 0.5, 1.3, 3, 5, 11, 18, 88],
    16: [110, 41, 10, 5, 3, 1.5, 1, 0.5, 0.3, 0.5, 1, 1.5, 3, 5, 10, 41, 110],
  },
  high: {
    8: [29, 4, 1.5, 0.3, 0.2, 0.3, 1.5, 4, 29],
    9: [43, 7, 2, 0.6, 0.2, 0.2, 0.6, 2, 7, 43],
    10: [76, 10, 3, 0.9, 0.3, 0.2, 0.3, 0.9, 3, 10, 76],
    11: [120, 14, 5.2, 1.4, 0.4, 0.2, 0.2, 0.4, 1.4, 5.2, 14, 120],
    12: [170, 24, 8.1, 2, 0.7, 0.2, 0.2, 0.2, 0.7, 2, 8.1, 24, 170],
    13: [260, 37, 11, 4, 1, 0.2, 0.2, 0.2, 0.2, 1, 4, 11, 37, 260],
    14: [420, 56, 18, 5, 1.9, 0.3, 0.2, 0.2, 0.2, 0.3, 1.9, 5, 18, 56, 420],
    15: [620, 83, 27, 8, 3, 0.5, 0.2, 0.2, 0.2, 0.2, 0.5, 3, 8, 27, 83, 620],
    16: [1000, 130, 26, 9, 4, 2, 0.2, 0.2, 0.2, 0.2, 0.2, 2, 4, 9, 26, 130, 1000],
  },
};

export function calcPlinkoRTP(risk: PlinkoRisk, rows: number): number {
  const mults = PLINKO_MULTIPLIERS[risk][rows];
  const totalPaths = Math.pow(2, rows);
  let ev = 0;
  for (let i = 0; i < mults.length; i++) {
    ev += (combination(rows, i) / totalPaths) * mults[i];
  }
  return ev;
}

export function generatePlinkoPath(
  rows: number,
  serverSeed: string,
  clientSeed: string,
  nonce: number
): { directions: number[]; bucket: number } {
  const floats = generateFloats(serverSeed, clientSeed, nonce, rows);
  const directions: number[] = floats.map((f) => (f < 0.5 ? 0 : 1));
  const bucket = directions.reduce((sum, d) => sum + d, 0);
  return { directions, bucket };
}

// ---------- Keno (99% RTP exact hypergeometric calibrated tables) ----------

export type KenoRisk = 'classic' | 'low' | 'medium' | 'high';

// Base payout shapes (calibrated to authentic Gamba/Stake originals)
const BASE_KENO_TABLES: Record<KenoRisk, Record<number, number[]>> = {
  low: {
    1: [0.7, 1.85],
    2: [0, 2, 3.8],
    3: [0, 1.1, 1.38, 26],
    4: [0, 0, 2.2, 7.9, 90],
    5: [0, 0, 1.5, 4.2, 13, 300],
    6: [0, 0, 1.1, 2, 6.2, 100, 700],
    7: [0, 0, 1.1, 1.6, 3.5, 15, 225, 700],
    8: [0, 0, 1.1, 1.5, 2, 5.5, 39, 100, 800],
    9: [0, 0, 1.1, 1.3, 1.7, 2.5, 7.5, 50, 250, 1000],
    10: [0, 0, 1.1, 1.2, 1.3, 1.8, 3.5, 13, 50, 250, 1000],
  },
  classic: {
    1: [0, 3.96],
    2: [0, 1.9, 4.5],
    3: [0, 1, 3.1, 10.4],
    4: [0, 0.8, 1.8, 5, 22.5],
    5: [0, 0.25, 1.4, 4.1, 16.5, 36],
    6: [0, 0, 1, 3.68, 7, 16.5, 40],
    7: [0, 0, 0.47, 3, 4.5, 14, 31, 60],
    8: [0, 0, 0, 2.2, 4, 13, 22, 55, 70],
    9: [0, 0, 0, 1.55, 3, 8, 15, 44, 60, 85],
    10: [0, 0, 0, 1.4, 2.25, 4.5, 8, 17, 50, 80, 100],
  },
  medium: {
    1: [0.4, 2.75],
    2: [0, 1.8, 5.1],
    3: [0, 0, 2.8, 50],
    4: [0, 0, 1.7, 10, 100],
    5: [0, 0, 1.4, 4, 14, 390],
    6: [0, 0, 0, 3, 9, 180, 710],
    7: [0, 0, 0, 2, 7, 30, 400, 800],
    8: [0, 0, 0, 2, 4, 11, 67, 400, 900],
    9: [0, 0, 0, 2, 2.5, 5, 15, 100, 500, 1000],
    10: [0, 0, 0, 1.6, 2, 4, 7, 26, 100, 500, 1000],
  },
  high: {
    1: [0, 3.96],
    2: [0, 0, 17.1],
    3: [0, 0, 0, 81.5],
    4: [0, 0, 0, 10, 259],
    5: [0, 0, 0, 4.5, 48, 450],
    6: [0, 0, 0, 0, 11, 350, 710],
    7: [0, 0, 0, 0, 7, 90, 400, 800],
    8: [0, 0, 0, 0, 5, 20, 270, 600, 900],
    9: [0, 0, 0, 0, 4, 11, 56, 500, 800, 1000],
    10: [0, 0, 0, 0, 3.5, 8, 13, 63, 500, 800, 1000],
  },
};

export function kenoHitProbability(picks: number, hits: number): number {
  return (combination(picks, hits) * combination(40 - picks, 10 - hits)) / combination(40, 10);
}

export function getKenoMultipliers(risk: KenoRisk, picks: number): number[] {
  return BASE_KENO_TABLES[risk][Math.min(10, Math.max(1, picks))];
}

export function calcKenoRTP(risk: KenoRisk, picks: number): number {
  const mults = getKenoMultipliers(risk, picks);
  let ev = 0;
  for (let h = 0; h < mults.length; h++) {
    ev += kenoHitProbability(picks, h) * mults[h];
  }
  return ev;
}

export function drawKenoNumbers(
  serverSeed: string,
  clientSeed: string,
  nonce: number
): number[] {
  const pool = Array.from({ length: 40 }, (_, i) => i + 1);
  return fairShuffle(pool, serverSeed, clientSeed, nonce).slice(0, 10);
}

// ---------- Wheel (99% RTP exact distributions) ----------

export type WheelRisk = 'low' | 'medium' | 'high';
export type WheelSegments = 10 | 20 | 30 | 40 | 50;

export const WHEEL_SEGMENTS_LIST: WheelSegments[] = [10, 20, 30, 40, 50];

function repeatMult(list: [number, number][]): number[] {
  const out: number[] = [];
  for (const [val, count] of list) {
    for (let i = 0; i < count; i++) out.push(val);
  }
  return out;
}

function interleaveWheel(values: number[]): number[] {
  // Spread high multipliers cleanly around the wheel instead of clumping
  const sorted = [...values].sort((a, b) => a - b);
  // Evenly spaced placement
  const out = Array<number>(sorted.length).fill(0);
  const groups = new Map<number, number>();
  for (const v of sorted) {
    if (v > 0) groups.set(v, (groups.get(v) || 0) + 1);
  }
  const uniqueNonZero = Array.from(groups.keys()).sort((a, b) => b - a);
  const taken = new Set<number>();

  for (const val of uniqueNonZero) {
    const count = groups.get(val)!;
    for (let c = 0; c < count; c++) {
      let target = Math.round(((c + 0.5) * sorted.length) / count) % sorted.length;
      while (taken.has(target)) {
        target = (target + 1) % sorted.length;
      }
      out[target] = val;
      taken.add(target);
    }
  }
  return out;
}

export const WHEEL_TABLES: Record<WheelRisk, Record<WheelSegments, number[]>> = {
  low: {
    10: interleaveWheel(repeatMult([[0, 2], [1.2, 7], [1.5, 1]])),
    20: interleaveWheel(repeatMult([[0, 4], [1.2, 14], [1.5, 2]])),
    30: interleaveWheel(repeatMult([[0, 6], [1.2, 21], [1.5, 3]])),
    40: interleaveWheel(repeatMult([[0, 8], [1.2, 28], [1.5, 4]])),
    50: interleaveWheel(repeatMult([[0, 10], [1.2, 35], [1.5, 5]])),
  },
  medium: {
    10: interleaveWheel(repeatMult([[0, 5], [1.5, 2], [1.9, 1], [2, 1], [3, 1]])),
    20: interleaveWheel(repeatMult([[0, 10], [1.5, 4], [1.9, 2], [2, 2], [3, 2]])),
    30: interleaveWheel(repeatMult([[0, 15], [1.5, 7], [1.6, 2], [2, 3], [3, 2], [4, 1]])),
    40: interleaveWheel(repeatMult([[0, 20], [1.5, 10], [1.6, 3], [2, 3], [3, 3], [4.8, 1]])),
    50: interleaveWheel(repeatMult([[0, 25], [1.5, 13], [1.5, 2], [2, 6], [3, 3], [6, 1]])),
  },
  high: {
    10: interleaveWheel(repeatMult([[0, 9], [9.9, 1]])),
    20: interleaveWheel(repeatMult([[0, 19], [19.8, 1]])),
    30: interleaveWheel(repeatMult([[0, 29], [29.7, 1]])),
    40: interleaveWheel(repeatMult([[0, 39], [39.6, 1]])),
    50: interleaveWheel(repeatMult([[0, 49], [49.5, 1]])),
  },
};

export function calcWheelRTP(risk: WheelRisk, segments: WheelSegments): number {
  const arr = WHEEL_TABLES[risk][segments];
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

export function spinWheelOutcome(
  segments: WheelSegments,
  serverSeed: string,
  clientSeed: string,
  nonce: number
): number {
  const [f] = generateFloats(serverSeed, clientSeed, nonce, 1);
  return Math.floor(f * segments);
}

// ---------- Hilo (99% RTP) ----------

const SUITS: CardData['suit'][] = ['spades', 'hearts', 'diamonds', 'clubs'];

export function rankLabel(rank: number): string {
  if (rank === 1) return 'A';
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  return String(rank);
}

export function drawRandomCard(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  step: number
): CardData {
  const floats = generateFloats(serverSeed, clientSeed, nonce, step + 1);
  const cardIndex = Math.floor(floats[step] * 52);
  const rank = (cardIndex % 13) + 1;
  const suit = SUITS[Math.floor(cardIndex / 13) % 4];
  return {
    id: `${nonce}-${step}-${cardIndex}`,
    rank,
    suit,
  };
}

export function getHiloOdds(currentRank: number): {
  higherLabel: string;
  higherProb: number;
  higherMult: number;
  lowerLabel: string;
  lowerProb: number;
  lowerMult: number;
} {
  // Ace = 1 (lowest), King = 13 (highest)
  if (currentRank === 1) {
    return {
      higherLabel: 'Higher',
      higherProb: 12 / 13,
      higherMult: Math.floor((0.99 / (12 / 13)) * 100) / 100,
      lowerLabel: 'Same (A)',
      lowerProb: 1 / 13,
      lowerMult: Math.floor((0.99 / (1 / 13)) * 100) / 100,
    };
  }
  if (currentRank === 13) {
    return {
      higherLabel: 'Same (K)',
      higherProb: 1 / 13,
      higherMult: Math.floor((0.99 / (1 / 13)) * 100) / 100,
      lowerLabel: 'Lower',
      lowerProb: 12 / 13,
      lowerMult: Math.floor((0.99 / (12 / 13)) * 100) / 100,
    };
  }
  const higherCount = 14 - currentRank; // same or higher
  const lowerCount = currentRank; // same or lower
  return {
    higherLabel: 'Higher or Same',
    higherProb: higherCount / 13,
    higherMult: Math.floor((0.99 / (higherCount / 13)) * 100) / 100,
    lowerLabel: 'Lower or Same',
    lowerProb: lowerCount / 13,
    lowerMult: Math.floor((0.99 / (lowerCount / 13)) * 100) / 100,
  };
}

export function isHiloChoiceWin(
  currentRank: number,
  nextRank: number,
  choice: 'higher' | 'lower'
): boolean {
  if (currentRank === 1) {
    return choice === 'higher' ? nextRank > 1 : nextRank === 1;
  }
  if (currentRank === 13) {
    return choice === 'higher' ? nextRank === 13 : nextRank < 13;
  }
  return choice === 'higher' ? nextRank >= currentRank : nextRank <= currentRank;
}

// ---------- Blackjack ----------

export function createShuffledShoe(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  decks = 4
): CardData[] {
  const deck: CardData[] = [];
  for (let d = 0; d < decks; d++) {
    for (const suit of SUITS) {
      for (let rank = 1; rank <= 13; rank++) {
        deck.push({ id: `bj-${nonce}-${d}-${suit}-${rank}`, rank, suit });
      }
    }
  }
  return fairShuffle(deck, serverSeed, clientSeed, nonce);
}

export function scoreBlackjackHand(cards: CardData[]): { total: number; isSoft: boolean; isBlackjack: boolean } {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.faceDown) continue;
    if (c.rank === 1) {
      aces++;
      total += 11;
    } else if (c.rank >= 10) {
      total += 10;
    } else {
      total += c.rank;
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return {
    total,
    isSoft: aces > 0,
    isBlackjack: cards.length === 2 && total === 21,
  };
}

// ---------- Roulette (European Single-Zero) ----------

export const ROULETTE_WHEEL_ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14,
  31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];

const RED_NUMBERS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

export function getRouletteColor(num: number): 'green' | 'red' | 'black' {
  if (num === 0) return 'green';
  return RED_NUMBERS.has(num) ? 'red' : 'black';
}

export type RouletteBetKey =
  | `n:${number}`
  | 'red'
  | 'black'
  | 'even'
  | 'odd'
  | 'low'
  | 'high'
  | 'dozen1'
  | 'dozen2'
  | 'dozen3'
  | 'col1'
  | 'col2'
  | 'col3';

export function spinRouletteOutcome(
  serverSeed: string,
  clientSeed: string,
  nonce: number
): number {
  const [f] = generateFloats(serverSeed, clientSeed, nonce, 1);
  return Math.floor(f * 37);
}

export function calcRouletteBetReturn(key: RouletteBetKey, amount: number, result: number): number {
  if (key.startsWith('n:')) {
    const target = Number(key.slice(2));
    return result === target ? amount * 36 : 0;
  }
  if (result === 0) return 0;
  switch (key) {
    case 'red':
      return getRouletteColor(result) === 'red' ? amount * 2 : 0;
    case 'black':
      return getRouletteColor(result) === 'black' ? amount * 2 : 0;
    case 'even':
      return result % 2 === 0 ? amount * 2 : 0;
    case 'odd':
      return result % 2 === 1 ? amount * 2 : 0;
    case 'low':
      return result >= 1 && result <= 18 ? amount * 2 : 0;
    case 'high':
      return result >= 19 && result <= 36 ? amount * 2 : 0;
    case 'dozen1':
      return result >= 1 && result <= 12 ? amount * 3 : 0;
    case 'dozen2':
      return result >= 13 && result <= 24 ? amount * 3 : 0;
    case 'dozen3':
      return result >= 25 && result <= 36 ? amount * 3 : 0;
    case 'col1':
      return result % 3 === 1 ? amount * 3 : 0;
    case 'col2':
      return result % 3 === 2 ? amount * 3 : 0;
    case 'col3':
      return result % 3 === 0 ? amount * 3 : 0;
    default:
      return 0;
  }
}

export function rouletteBetLabel(key: RouletteBetKey): string {
  if (key.startsWith('n:')) return key.slice(2);
  const map: Record<Exclude<RouletteBetKey, `n:${number}`>, string> = {
    red: 'Red',
    black: 'Black',
    even: 'Even',
    odd: 'Odd',
    low: '1–18',
    high: '19–36',
    dozen1: '1st 12',
    dozen2: '2nd 12',
    dozen3: '3rd 12',
    col1: 'Col 1',
    col2: 'Col 2',
    col3: 'Col 3',
  };
  return map[key as Exclude<RouletteBetKey, `n:${number}`>];
}
