import type { PlayableGameId, SeedState } from './game';

export interface GameComponentProps {
  balance: number;
  seedState: SeedState;
  nextNonce: () => { serverSeed: string; serverSeedHash: string; clientSeed: string; nonce: number };
  placeWager: (amount: number) => boolean;
  settleBet: (opts: {
    game: PlayableGameId;
    betAmount: number;
    payout: number;
    multiplier: number;
    won: boolean;
    summary: string;
    nonce: number;
    clientSeed: string;
    serverSeedHash: string;
  }) => void;
}
