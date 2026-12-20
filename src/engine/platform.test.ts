import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyHouseEdgeMultiplier,
  calculateBalanceRainPool,
  calculateTotalPlatformBalance,
  calculateWagerRainPool,
  computeUserRainShare,
  createInitialPlatformState,
  formatCountdown,
  isAdminEmail,
  isUserBanned,
  normalizePlatformState,
  sanitizeChatText,
} from './platformLogic';

test('Balance Rain calculates exact 0.3% of total balance hourly', () => {
  const total = calculateTotalPlatformBalance(10000, { extraCommunityBalance: 0 });
  assert.equal(total, 10000);
  assert.equal(calculateBalanceRainPool(total, 0.3), 30);

  const combined = calculateTotalPlatformBalance(10000, { extraCommunityBalance: 90000 });
  assert.equal(combined, 100000);
  assert.equal(calculateBalanceRainPool(combined, 0.3), 300);
});

test('Wager Rain pool combines hourly wager rate and optional seed pool', () => {
  assert.equal(calculateWagerRainPool(0, 0.5, 0), 0);
  assert.equal(calculateWagerRainPool(2000, 0.5, 0), 10);
  assert.equal(calculateWagerRainPool(2000, 0.5, 25), 35);
});

test('Rain share distribution handles equal and proportional modes cleanly', () => {
  assert.equal(
    computeUserRainShare({
      poolAmount: 30,
      distribution: 'equal',
      userEligible: true,
      userWager: 0,
      totalEligibleWager: 0,
      eligibleCount: 3,
    }),
    10
  );
  assert.equal(
    computeUserRainShare({
      poolAmount: 100,
      distribution: 'proportional',
      userEligible: true,
      userWager: 250,
      totalEligibleWager: 1000,
      eligibleCount: 4,
    }),
    25
  );
  assert.equal(
    computeUserRainShare({
      poolAmount: 100,
      distribution: 'proportional',
      userEligible: false,
      userWager: 500,
      totalEligibleWager: 1000,
      eligibleCount: 2,
    }),
    0
  );
});

test('House edge scaling preserves default 1% edge exactly and scales custom edges', () => {
  assert.equal(applyHouseEdgeMultiplier(2, 1.0), 2);
  assert.equal(applyHouseEdgeMultiplier(10, 1.0), 10);
  assert.equal(applyHouseEdgeMultiplier(0, 5.0), 0);
  const higherEdge = applyHouseEdgeMultiplier(2, 5.0);
  assert.ok(higherEdge < 2 && higherEdge > 1.9, `expected <2, got ${higherEdge}`);
});

test('Admin check, ban matching, text sanitization, and countdown formatting', () => {
  assert.equal(isAdminEmail('syeedly@gmail.com'), true);
  assert.equal(isAdminEmail('  SYEEDLY@GMAIL.COM  '), true);
  assert.equal(isAdminEmail('other@gmail.com'), false);
  assert.equal(isAdminEmail(''), false);

  assert.equal(isUserBanned('Spammer', 'spam@example.com', ['spammer']), true);
  assert.equal(isUserBanned('GoodUser', 'spam@example.com', ['spam@example.com']), true);
  assert.equal(isUserBanned('GoodUser', 'ok@example.com', ['spammer']), false);

  assert.equal(sanitizeChatText('  hello   world  ', 100), 'hello world');
  assert.equal(sanitizeChatText('abcdefghijkl', 20).length, 12);

  assert.equal(formatCountdown(3_600_000, 0), '1:00:00');
  assert.equal(formatCountdown(125_000, 0), '02:05');
  assert.equal(formatCountdown(0, 5000), '00:00');
});

test('normalizePlatformState recovers safely from malformed payloads', () => {
  const fresh = createInitialPlatformState(1_000_000);
  assert.equal(fresh.config.balanceRainRatePct, 0.3);
  const recovered = normalizePlatformState({ config: { houseEdgePct: 999 } }, 1_000_000);
  assert.equal(recovered.config.houseEdgePct, 25);
  assert.equal(recovered.config.balanceRainRatePct, 0.3);
  assert.ok(recovered.messages.length >= 1);
});
