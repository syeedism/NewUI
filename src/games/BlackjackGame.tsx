import { useState } from 'react';
import type { CardData } from '../types/game';
import type { GameComponentProps } from '../types/gameProps';
import { createShuffledShoe, formatMoney, scoreBlackjackHand } from '../engine/math';
import { BetPanel } from '../components/BetPanel';
import { CardView } from '../components/CardView';
import { sound } from '../utils/audio';

type Phase = 'idle' | 'playing' | 'done';

export function BlackjackGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(50);
  const [phase, setPhase] = useState<Phase>('idle');
  const [shoe, setShoe] = useState<CardData[]>([]);
  const [playerHand, setPlayerHand] = useState<CardData[]>([]);
  const [dealerHand, setDealerHand] = useState<CardData[]>([]);
  const [message, setMessage] = useState('Place your bet and deal');
  const [activeBet, setActiveBet] = useState(0);
  const [roundSeeds, setRoundSeeds] = useState<{ nonce: number; clientSeed: string; serverSeedHash: string } | null>(null);

  const playerScore = scoreBlackjackHand(playerHand);
  const dealerScore = scoreBlackjackHand(dealerHand);

  const finishRound = (
    pHand: CardData[],
    dHand: CardData[],
    bet: number,
    seeds: { nonce: number; clientSeed: string; serverSeedHash: string },
    msgOverride?: string
  ) => {
    const pVal = scoreBlackjackHand(pHand);
    const dVal = scoreBlackjackHand(dHand);
    let mult = 0;
    let msg = '';
    if (pVal.isBlackjack && !dVal.isBlackjack) {
      mult = 2.5;
      msg = 'Blackjack! Paid 3:2';
      sound.bigWin();
    } else if (pVal.total > 21) {
      mult = 0;
      msg = 'Bust — Dealer wins';
      sound.lose();
    } else if (dVal.total > 21) {
      mult = 2;
      msg = 'Dealer busts — You win!';
      sound.win();
    } else if (pVal.total > dVal.total) {
      mult = 2;
      msg = `You win ${pVal.total} vs ${dVal.total}`;
      sound.win();
    } else if (pVal.total === dVal.total) {
      mult = 1;
      msg = `Push (${pVal.total}) — Bet returned`;
      sound.click();
    } else {
      mult = 0;
      msg = `Dealer wins ${dVal.total} vs ${pVal.total}`;
      sound.lose();
    }
    const payout = Math.round(bet * mult * 100) / 100;
    setPhase('done');
    setMessage(msgOverride || msg);
    settleBet({
      game: 'blackjack',
      betAmount: bet,
      payout,
      multiplier: mult,
      won: mult > 1,
      summary: msg,
      nonce: seeds.nonce,
      clientSeed: seeds.clientSeed,
      serverSeedHash: seeds.serverSeedHash,
    });
  };

  const deal = () => {
    if (phase === 'playing' || betAmount <= 0 || betAmount > balance) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    const deck = createShuffledShoe(seeds.serverSeed, seeds.clientSeed, seeds.nonce, 4);
    const p = [deck[0], deck[2]];
    const d = [deck[1], { ...deck[3], faceDown: true }];
    setShoe(deck.slice(4));
    setPlayerHand(p);
    setDealerHand(d);
    setActiveBet(betAmount);
    setRoundSeeds({ nonce: seeds.nonce, clientSeed: seeds.clientSeed, serverSeedHash: seeds.serverSeedHash });
    sound.card();

    const pScore = scoreBlackjackHand(p);
    if (pScore.isBlackjack) {
      const revealedDealer = [deck[1], deck[3]];
      setDealerHand(revealedDealer);
      finishRound(p, revealedDealer, betAmount, seeds);
    } else {
      setPhase('playing');
      setMessage('Hit, Stand, or Double Down');
    }
  };

  const hit = () => {
    if (phase !== 'playing' || !roundSeeds || shoe.length === 0) return;
    const next = [...playerHand, shoe[0]];
    const rem = shoe.slice(1);
    setPlayerHand(next);
    setShoe(rem);
    sound.card();

    if (scoreBlackjackHand(next).total > 21) {
      const revealed = dealerHand.map((c) => ({ ...c, faceDown: false }));
      setDealerHand(revealed);
      finishRound(next, revealed, activeBet, roundSeeds);
    }
  };

  const runDealerAndFinish = (pHand: CardData[], bet: number) => {
    if (!roundSeeds) return;
    let dHand: CardData[] = dealerHand.map((c) => ({ ...c, faceDown: false }));
    let rem = [...shoe];
    while (scoreBlackjackHand(dHand).total < 17 && rem.length > 0) {
      dHand = [...dHand, rem[0]];
      rem = rem.slice(1);
    }
    setDealerHand(dHand);
    setShoe(rem);
    finishRound(pHand, dHand, bet, roundSeeds);
  };

  const stand = () => {
    if (phase !== 'playing') return;
    sound.card();
    runDealerAndFinish(playerHand, activeBet);
  };

  const doubleDown = () => {
    if (phase !== 'playing' || playerHand.length !== 2 || activeBet > balance || !roundSeeds) return;
    if (!placeWager(activeBet)) return;
    const doubled = activeBet * 2;
    setActiveBet(doubled);
    const nextP = [...playerHand, shoe[0]];
    const rem = shoe.slice(1);
    setPlayerHand(nextP);
    setShoe(rem);
    sound.card();

    if (scoreBlackjackHand(nextP).total > 21) {
      const revealed = dealerHand.map((c) => ({ ...c, faceDown: false }));
      setDealerHand(revealed);
      finishRound(nextP, revealed, doubled, roundSeeds);
    } else {
      let dHand: CardData[] = dealerHand.map((c) => ({ ...c, faceDown: false }));
      let dRem = [...rem];
      while (scoreBlackjackHand(dHand).total < 17 && dRem.length > 0) {
        dHand = [...dHand, dRem[0]];
        dRem = dRem.slice(1);
      }
      setDealerHand(dHand);
      setShoe(dRem);
      finishRound(nextP, dHand, doubled, roundSeeds);
    }
  };

  return (
    <div className="flex flex-col-reverse flex-1 min-h-[540px] rounded-xl overflow-hidden border border-[#2B2722] bg-[#14120F]">
      <BetPanel
        balance={balance}
        betAmount={betAmount}
        onBetAmountChange={setBetAmount}
        disabled={phase === 'playing'}
        primaryLabel={phase === 'playing' ? 'Round Active' : 'Deal Hand'}
        primaryVariant={phase === 'playing' ? 'muted' : 'gold'}
        onPrimaryClick={deal}
        primaryDisabled={phase === 'playing' || betAmount <= 0 || betAmount > balance}
        footerNote="99.5% RTP · Dealer stands on 17. Natural Blackjack pays 3:2."
      >
        {phase === 'playing' && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={hit}
              className="py-2.5 rounded-lg bg-[#2EC486] hover:bg-[#3BD696] text-[#0E1612] text-xs font-bold cursor-pointer"
            >
              Hit
            </button>
            <button
              type="button"
              onClick={stand}
              className="py-2.5 rounded-lg bg-[#E5A93C] hover:bg-[#F4C364] text-[#11100E] text-xs font-bold cursor-pointer"
            >
              Stand
            </button>
            <button
              type="button"
              disabled={playerHand.length !== 2 || activeBet > balance}
              onClick={doubleDown}
              className="col-span-2 py-2.5 rounded-lg bg-[#23201C] hover:bg-[#2E2A25] border border-[#433D34] text-[#F4F0E8] text-xs font-semibold cursor-pointer disabled:opacity-40"
            >
              Double Down ({formatMoney(activeBet)})
            </button>
          </div>
        )}
      </BetPanel>

      <div
        className="flex-1 flex flex-col justify-between p-6 sm:p-10 min-w-0 relative"
        style={{
          background:
            'radial-gradient(ellipse at 50% 45%, #1D2B22 0%, #141B16 55%, #11100E 100%)',
        }}
      >
        {/* Dealer */}
        <div className="flex flex-col items-center gap-3">
          <div className="text-xs font-medium text-[#A39A8C]">
            Dealer · <span className="font-mono text-[#F4F0E8]">{dealerHand.length ? dealerScore.total : '—'}</span>
          </div>
          <div className="flex items-center justify-center gap-2 min-h-[120px] flex-wrap">
            {dealerHand.map((card) => (
              <CardView key={card.id} card={card} />
            ))}
          </div>
        </div>

        {/* Center ribbon */}
        <div className="text-center my-4 py-2 border-y border-[#E5A93C]/20">
          <div className="font-display font-semibold text-sm sm:text-base text-[#F4F0E8]">{message}</div>
          <div className="text-[11px] text-[#E5A93C]/80 mt-0.5">Blackjack pays 3 to 2 · Dealer stands on all 17</div>
        </div>

        {/* Player */}
        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center justify-center gap-2 min-h-[120px] flex-wrap">
            {playerHand.map((card) => (
              <CardView key={card.id} card={card} />
            ))}
          </div>
          <div className="text-xs font-medium text-[#A39A8C]">
            Your Hand · <span className="font-mono text-[#F4F0E8]">{playerHand.length ? playerScore.total : '—'}</span>
            {activeBet > 0 && <span className="ml-2 text-[#E5A93C] font-mono">({formatMoney(activeBet)})</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
