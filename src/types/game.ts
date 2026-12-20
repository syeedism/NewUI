export type GameId =
  | 'lobby'
  | 'crash'
  | 'dice'
  | 'mines'
  | 'plinko'
  | 'limbo'
  | 'keno'
  | 'tower'
  | 'hilo'
  | 'coinflip'
  | 'wheel'
  | 'blackjack'
  | 'roulette'
  | 'chicken'
  | 'pump'
  | 'slide'
  | 'darts'
  | 'snakes'
  | 'russian'
  | 'moles'
  | 'cashhunt'
  | 'packs'
  | 'flappy'
  | 'marblerace'
  | 'lines'
  | 'blitz'
  | 'slice';

export type PlayableGameId = Exclude<GameId, 'lobby'>;

export interface GameMeta {
  id: PlayableGameId;
  name: string;
  category: 'originals' | 'arcade' | 'instant' | 'cards' | 'table';
  rtp: string;
  maxMultiplier: string;
  tagline: string;
  image?: string;
}

export interface BetRecord {
  id: string;
  game: PlayableGameId;
  gameName: string;
  betAmount: number;
  multiplier: number;
  payout: number;
  profit: number;
  won: boolean;
  timestamp: number;
  nonce: number;
  clientSeed: string;
  serverSeedHash: string;
  serverSeedRevealed?: string;
  summary: string;
}

export interface SeedState {
  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  previousServerSeed?: string;
  previousServerSeedHash?: string;
  previousClientSeed?: string;
  previousNonce?: number;
}

export interface AutoBetConfig {
  enabled: boolean;
  count: number; // 0 = infinite
  onWinMode: 'reset' | 'increase';
  onWinPct: number;
  onLossMode: 'reset' | 'increase';
  onLossPct: number;
  stopProfit: number;
  stopLoss: number;
}

export interface CardData {
  id: string;
  rank: number; // 1=A, 2..10, 11=J, 12=Q, 13=K
  suit: 'spades' | 'hearts' | 'diamonds' | 'clubs';
  faceDown?: boolean;
}
