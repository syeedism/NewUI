import {
  ADMIN_EMAIL,
  ChatMessage,
  PlatformConfig,
  PlatformState,
  RainType,
} from '../types/platform';

export const DEFAULT_CONFIG: PlatformConfig = {
  maintenanceMode: false,
  maintenanceMessage: 'Aurum Originals is temporarily paused for maintenance.',
  siteAnnouncement: '',
  startingBalance: 10000,
  allowFreeRefills: true,
  houseEdgePct: 1.0,
  minBet: 0.1,
  maxBet: 5000,
  featuredGameId: 'crash',
  disabledGames: [],

  chatEnabled: true,
  chatSlowmodeSec: 0,
  chatMaxLength: 240,
  pinnedMessage: '',
  bannedUsers: [],

  balanceRainEnabled: true,
  balanceRainRatePct: 0.3,
  balanceRainIntervalMin: 60,
  balanceRainMinWager: 0,
  extraCommunityBalance: 0,

  wagerRainEnabled: true,
  wagerRainRatePct: 0.5,
  wagerRainSeedPool: 0,
  wagerRainIntervalMin: 60,
  wagerRainDistribution: 'proportional',
  wagerRainMinWager: 10,
};

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

export function isAdminEmail(email: string | undefined | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === ADMIN_EMAIL;
}

/**
 * Total platform balance tracked for Balance Rain (0.3% hourly default).
 */
export function calculateTotalPlatformBalance(
  userBalance: number,
  config: Pick<PlatformConfig, 'extraCommunityBalance'>
): number {
  return Math.max(0, roundMoney(Math.max(0, userBalance) + Math.max(0, config.extraCommunityBalance)));
}

/**
 * Calculates the Balance Rain hourly pool (default 0.3% of total balance).
 */
export function calculateBalanceRainPool(
  totalBalance: number,
  ratePct: number
): number {
  const safeBal = Math.max(0, Number.isFinite(totalBalance) ? totalBalance : 0);
  const safeRate = Math.max(0, Math.min(25, Number.isFinite(ratePct) ? ratePct : 0));
  return roundMoney(safeBal * (safeRate / 100));
}

/**
 * Calculates the Wager-Based hourly rain pool from hourly wager volume plus optional seed pool.
 */
export function calculateWagerRainPool(
  hourlyWagerVolume: number,
  ratePct: number,
  seedPool = 0
): number {
  const safeWager = Math.max(0, Number.isFinite(hourlyWagerVolume) ? hourlyWagerVolume : 0);
  const safeRate = Math.max(0, Math.min(25, Number.isFinite(ratePct) ? ratePct : 0));
  const safeSeed = Math.max(0, Number.isFinite(seedPool) ? seedPool : 0);
  return roundMoney(safeSeed + safeWager * (safeRate / 100));
}

/**
 * Distributes a rain pool across eligible participants.
 * In local single-player mode, participants = [{ handle, wager }].
 */
export function computeUserRainShare(params: {
  poolAmount: number;
  distribution: 'proportional' | 'equal';
  userEligible: boolean;
  userWager: number;
  totalEligibleWager: number;
  eligibleCount: number;
}): number {
  const {
    poolAmount,
    distribution,
    userEligible,
    userWager,
    totalEligibleWager,
    eligibleCount,
  } = params;

  if (!userEligible || poolAmount <= 0 || eligibleCount <= 0) return 0;
  if (distribution === 'equal') {
    return roundMoney(poolAmount / eligibleCount);
  }
  if (totalEligibleWager <= 0) {
    return roundMoney(poolAmount / eligibleCount);
  }
  return roundMoney(poolAmount * (Math.max(0, userWager) / totalEligibleWager));
}

/**
 * Scales game multiplier payout cleanly against the admin-configured global house edge.
 * Default 1.0% house edge (= 99.0% RTP) yields exact factor 1.0 (zero change).
 */
export function applyHouseEdgeMultiplier(
  baseMultiplier: number,
  houseEdgePct: number
): number {
  if (!Number.isFinite(baseMultiplier) || baseMultiplier <= 0) return 0;
  const clampedEdge = Math.max(0, Math.min(25, Number.isFinite(houseEdgePct) ? houseEdgePct : 1));
  if (Math.abs(clampedEdge - 1.0) < 1e-9) return baseMultiplier;
  const factor = (100 - clampedEdge) / 99;
  return Math.max(0, Math.round(baseMultiplier * factor * 10000) / 10000);
}

export function formatCountdown(targetMs: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function sanitizeChatText(raw: string, maxLength: number): string {
  const limit = Math.max(20, Math.min(500, maxLength || 240));
  return raw.replace(/\s+/g, ' ').trim().slice(0, limit);
}

export function createWelcomeMessages(nowMs = Date.now()): ChatMessage[] {
  return [
    {
      id: 'sys-welcome',
      authorId: 'system',
      authorHandle: 'Aurum',
      isAdmin: true,
      kind: 'system',
      text: 'Welcome to the public chatroom. Join Balance Rain (0.3% hourly) and Wager Rain above to claim drops.',
      timestamp: nowMs,
    },
  ];
}

export function createInitialPlatformState(nowMs = Date.now()): PlatformState {
  return {
    config: { ...DEFAULT_CONFIG, disabledGames: [], bannedUsers: [] },
    messages: createWelcomeMessages(nowMs),
    rain: {
      nextBalanceRainAt: nowMs + DEFAULT_CONFIG.balanceRainIntervalMin * 60 * 1000,
      nextWagerRainAt: nowMs + DEFAULT_CONFIG.wagerRainIntervalMin * 60 * 1000,
      joinedBalanceRain: true,
      joinedWagerRain: true,
      hourlyWagerVolume: 0,
      totalBalanceRainDistributed: 0,
      totalWagerRainDistributed: 0,
      history: [],
    },
    lastSentByHandle: {},
  };
}

export function makeRainAnnouncementMessage(
  type: RainType,
  poolAmount: number,
  userShare: number,
  trigger: 'auto' | 'manual',
  nowMs = Date.now()
): ChatMessage {
  const label = type === 'balance' ? 'Balance Rain (0.3%)' : 'Wager Rain';
  const suffix = userShare > 0 ? ` — claimed +$${userShare.toFixed(2)}.` : ' — no eligible claims.';
  return {
    id: `rain-${type}-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
    authorId: 'system',
    authorHandle: label,
    isAdmin: false,
    kind: 'rain',
    rainType: type,
    rainAmount: poolAmount,
    text: `${trigger === 'manual' ? 'Manual ' : 'Hourly '}${label} dropped $${poolAmount.toFixed(2)}${suffix}`,
    timestamp: nowMs,
  };
}

export function isUserBanned(handle: string, email: string | undefined, bannedUsers: string[]): boolean {
  const h = handle.trim().toLowerCase();
  const e = (email || '').trim().toLowerCase();
  return bannedUsers.some((entry) => {
    const val = entry.trim().toLowerCase();
    return val.length > 0 && (val === h || (e.length > 0 && val === e));
  });
}

export function normalizePlatformState(raw: unknown, nowMs = Date.now()): PlatformState {
  const fallback = createInitialPlatformState(nowMs);
  if (!raw || typeof raw !== 'object') return fallback;
  const parsed = raw as Partial<PlatformState>;
  const cfg = (parsed.config || {}) as Partial<PlatformConfig>;
  const rn = (parsed.rain || {}) as Partial<PlatformState['rain']>;

  return {
    config: {
      ...DEFAULT_CONFIG,
      ...cfg,
      disabledGames: Array.isArray(cfg.disabledGames) ? cfg.disabledGames : [],
      bannedUsers: Array.isArray(cfg.bannedUsers) ? cfg.bannedUsers : [],
      balanceRainRatePct:
        typeof cfg.balanceRainRatePct === 'number' && Number.isFinite(cfg.balanceRainRatePct)
          ? cfg.balanceRainRatePct
          : DEFAULT_CONFIG.balanceRainRatePct,
      wagerRainRatePct:
        typeof cfg.wagerRainRatePct === 'number' && Number.isFinite(cfg.wagerRainRatePct)
          ? cfg.wagerRainRatePct
          : DEFAULT_CONFIG.wagerRainRatePct,
      houseEdgePct:
        typeof cfg.houseEdgePct === 'number' && Number.isFinite(cfg.houseEdgePct)
          ? Math.max(0, Math.min(25, cfg.houseEdgePct))
          : DEFAULT_CONFIG.houseEdgePct,
    },
    messages:
      Array.isArray(parsed.messages) && parsed.messages.length > 0
        ? parsed.messages.slice(-150)
        : fallback.messages,
    rain: {
      nextBalanceRainAt:
        typeof rn.nextBalanceRainAt === 'number' && rn.nextBalanceRainAt > nowMs - 86400000
          ? rn.nextBalanceRainAt
          : fallback.rain.nextBalanceRainAt,
      nextWagerRainAt:
        typeof rn.nextWagerRainAt === 'number' && rn.nextWagerRainAt > nowMs - 86400000
          ? rn.nextWagerRainAt
          : fallback.rain.nextWagerRainAt,
      joinedBalanceRain: typeof rn.joinedBalanceRain === 'boolean' ? rn.joinedBalanceRain : true,
      joinedWagerRain: typeof rn.joinedWagerRain === 'boolean' ? rn.joinedWagerRain : true,
      hourlyWagerVolume:
        typeof rn.hourlyWagerVolume === 'number' && Number.isFinite(rn.hourlyWagerVolume)
          ? Math.max(0, rn.hourlyWagerVolume)
          : 0,
      totalBalanceRainDistributed:
        typeof rn.totalBalanceRainDistributed === 'number' && Number.isFinite(rn.totalBalanceRainDistributed)
          ? Math.max(0, rn.totalBalanceRainDistributed)
          : 0,
      totalWagerRainDistributed:
        typeof rn.totalWagerRainDistributed === 'number' && Number.isFinite(rn.totalWagerRainDistributed)
          ? Math.max(0, rn.totalWagerRainDistributed)
          : 0,
      history: Array.isArray(rn.history) ? rn.history.slice(0, 50) : [],
    },
    lastSentByHandle:
      parsed.lastSentByHandle && typeof parsed.lastSentByHandle === 'object'
        ? parsed.lastSentByHandle
        : {},
  };
}
