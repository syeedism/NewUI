import test from 'node:test';
import assert from 'node:assert/strict';
import { sha256Hex, hmacSha256Bytes, generateFloats } from './fairness';
import {
  calcDiceMultiplier,
  calcMinesMultiplier,
  calcPlinkoRTP,
  calcKenoRTP,
  calcWheelRTP,
  calcTowerMultiplier,
  calcCoinflipMultiplier,
  getHiloOdds,
  scoreBlackjackHand,
  calcRouletteBetReturn,
  PLINKO_ROWS,
  WHEEL_SEGMENTS_LIST,
} from './math';
import {
  calcDartsRTP,
  CASH_HUNT_EXACT_25,
  PACK_TIERS,
  LINES_PAYOUTS,
  calcRussianMultiplier,
  calcMolesMultiplier,
  calcChickenMultiplier,
  calcPumpMultiplier,
} from './mathExtended';

test('SHA-256 matches FIPS 180-4 test vectors', () => {
  assert.equal(
    sha256Hex(''),
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
  );
  assert.equal(
    sha256Hex('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  );
});

test('HMAC-SHA256 float generation is deterministic and bounded [0, 1)', () => {
  const a = generateFloats('server-secret-1', 'client-seed-1', 0, 16);
  const b = generateFloats('server-secret-1', 'client-seed-1', 0, 16);
  const c = generateFloats('server-secret-1', 'client-seed-1', 1, 16);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  assert.equal(a.length, 16);
  for (const v of a) {
    assert.ok(v >= 0 && v < 1, `float out of range: ${v}`);
  }
  assert.ok(hmacSha256Bytes('key', 'msg').length === 32);
});

test('Dice, Mines, Tower, Coinflip, Russian, Moles multipliers maintain 99% RTP', () => {
  assert.equal(calcDiceMultiplier(49.5), 2);
  assert.equal(calcMinesMultiplier(1, 1), Math.floor(((0.99 * 25) / 24) * 100) / 100);
  assert.equal(calcCoinflipMultiplier(1), 1.98);
  assert.equal(calcCoinflipMultiplier(3), 7.92);
  assert.equal(calcRussianMultiplier(1, 1), Math.floor((0.99 * 6) / 5 * 100) / 100);
  assert.equal(calcMolesMultiplier(3, 1), Math.floor((0.99 * 9) / 6 * 100) / 100);
  assert.ok(calcTowerMultiplier('hard', 3) > 7.5 && calcTowerMultiplier('hard', 3) < 8.0);
  assert.ok(calcChickenMultiplier('easy', 1) > 1.0);
  assert.ok(calcPumpMultiplier('medium', 2) > 1.3);
});

test('Plinko multiplier tables maintain ~99% RTP across all rows and risks', () => {
  for (const risk of ['low', 'medium', 'high'] as const) {
    for (const rows of PLINKO_ROWS) {
      const rtp = calcPlinkoRTP(risk, rows);
      assert.ok(rtp > 0.96 && rtp < 1.02, `Plinko ${risk} ${rows} RTP=${rtp}`);
    }
  }
});

test('Wheel multiplier tables maintain exact 99% RTP across all sizes and risks', () => {
  for (const risk of ['low', 'medium', 'high'] as const) {
    for (const seg of WHEEL_SEGMENTS_LIST) {
      const rtp = calcWheelRTP(risk, seg);
      assert.ok(Math.abs(rtp - 0.99) < 0.002, `Wheel ${risk} ${seg} RTP=${rtp}`);
    }
  }
});

test('Keno classic risk maintains ~99% RTP', () => {
  for (let p = 1; p <= 10; p++) {
    const rtp = calcKenoRTP('classic', p);
    assert.ok(rtp > 0.95 && rtp < 1.03, `Keno classic picks=${p} RTP=${rtp}`);
  }
});

test('Extended games (Darts, Cash Hunt, Packs, Lines) maintain 99% RTP', () => {
  for (const d of ['easy', 'medium', 'hard', 'expert'] as const) {
    const rtp = calcDartsRTP(d);
    assert.ok(Math.abs(rtp - 0.99) < 0.005, `Darts ${d} RTP=${rtp}`);
  }
  const chAvg = CASH_HUNT_EXACT_25.reduce((a, b) => a + b, 0) / CASH_HUNT_EXACT_25.length;
  assert.ok(Math.abs(chAvg - 0.99) < 0.005, `Cash Hunt avg=${chAvg}`);
  for (const tier of Object.keys(PACK_TIERS) as (keyof typeof PACK_TIERS)[]) {
    const rtp = PACK_TIERS[tier].items.reduce((s, i) => s + i.multiplier * i.probability, 0);
    assert.ok(Math.abs(rtp - 0.99) < 0.005, `Packs ${tier} RTP=${rtp}`);
  }
  for (const risk of ['low', 'medium', 'high'] as const) {
    const arr = LINES_PAYOUTS[risk];
    const rtp = arr.reduce((a, b) => a + b, 0) / arr.length;
    assert.ok(Math.abs(rtp - 0.99) < 0.005, `Lines ${risk} RTP=${rtp}`);
  }
});

test('Hilo odds handle Ace, King, and mid-ranks accurately', () => {
  const ace = getHiloOdds(1);
  assert.equal(ace.higherLabel, 'Higher');
  assert.equal(ace.lowerLabel, 'Same (A)');
  const king = getHiloOdds(13);
  assert.equal(king.higherLabel, 'Same (K)');
  assert.equal(king.lowerLabel, 'Lower');
  const mid = getHiloOdds(7);
  assert.ok(Math.abs(mid.higherProb - 7 / 13) < 1e-6);
  assert.ok(Math.abs(mid.lowerProb - 7 / 13) < 1e-6);
});

test('Blackjack scoring and Roulette payouts', () => {
  const bj = scoreBlackjackHand([
    { id: '1', rank: 1, suit: 'spades' },
    { id: '2', rank: 13, suit: 'hearts' },
  ]);
  assert.equal(bj.total, 21);
  assert.equal(bj.isBlackjack, true);

  const soft = scoreBlackjackHand([
    { id: '1', rank: 1, suit: 'spades' },
    { id: '2', rank: 6, suit: 'hearts' },
    { id: '3', rank: 9, suit: 'clubs' },
  ]);
  assert.equal(soft.total, 16);
  assert.equal(soft.isSoft, false);

  assert.equal(calcRouletteBetReturn('n:17', 10, 17), 360);
  assert.equal(calcRouletteBetReturn('red', 10, 17), 0);
  assert.equal(calcRouletteBetReturn('black', 10, 17), 20);
  assert.equal(calcRouletteBetReturn('black', 10, 0), 0);
});
