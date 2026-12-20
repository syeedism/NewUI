import { PlayableGameId } from './game';

export const ADMIN_EMAIL = 'syeedly@gmail.com';

export interface UserAccount {
  id: string;
  email: string;
  handle: string;
  isAdmin: boolean;
  joinedAt: number;
}

export type RainType = 'balance' | 'wager';
export type WagerRainDistribution = 'proportional' | 'equal';

export interface PlatformConfig {
  // General & economy
  maintenanceMode: boolean;
  maintenanceMessage: string;
  siteAnnouncement: string;
  startingBalance: number;
  allowFreeRefills: boolean;
  houseEdgePct: number; // Default 1.0 (= 99.0% RTP)
  minBet: number;
  maxBet: number;
  featuredGameId: PlayableGameId;
  disabledGames: PlayableGameId[];

  // Public chat controls
  chatEnabled: boolean;
  chatSlowmodeSec: number;
  chatMaxLength: number;
  pinnedMessage: string;
  bannedUsers: string[];

  // Balance Rain (default 0.3% of total balance hourly)
  balanceRainEnabled: boolean;
  balanceRainRatePct: number;
  balanceRainIntervalMin: number;
  balanceRainMinWager: number;
  extraCommunityBalance: number;

  // Wager-based hourly rain
  wagerRainEnabled: boolean;
  wagerRainRatePct: number;
  wagerRainSeedPool: number;
  wagerRainIntervalMin: number;
  wagerRainDistribution: WagerRainDistribution;
  wagerRainMinWager: number;
}

export type ChatMessageKind = 'user' | 'admin' | 'system' | 'rain';

export interface ChatMessage {
  id: string;
  authorId: string;
  authorHandle: string;
  authorEmail?: string;
  isAdmin: boolean;
  kind: ChatMessageKind;
  text: string;
  timestamp: number;
  rainType?: RainType;
  rainAmount?: number;
}

export interface RainDropRecord {
  id: string;
  type: RainType;
  poolAmount: number;
  userShare: number;
  participantsCount: number;
  trigger: 'auto' | 'manual';
  timestamp: number;
}

export interface RainRuntimeState {
  nextBalanceRainAt: number;
  nextWagerRainAt: number;
  joinedBalanceRain: boolean;
  joinedWagerRain: boolean;
  hourlyWagerVolume: number;
  totalBalanceRainDistributed: number;
  totalWagerRainDistributed: number;
  history: RainDropRecord[];
}

export interface PlatformState {
  config: PlatformConfig;
  messages: ChatMessage[];
  rain: RainRuntimeState;
  lastSentByHandle: Record<string, number>;
}
