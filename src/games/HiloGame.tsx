import { useState } from 'react';
import { ArrowUp, ArrowDown, SkipForward } from 'lucide-react';
import type { CardData } from '../types/game';
import type { GameComponentProps } from '../types/gameProps';
import {
  drawRandomCard,
  formatMoney,
  formatMultiplier,
  getHiloOdds,
  isHiloChoiceWin,
  rankLabel,
} from '../engine/math';
import { BetPanel } from '../components/BetPanel';
import { CardView } from '../components/CardView';
import { sound } from '../utils/audio';

interface ChainEntry {
  card: CardData;
  stepMult: number;
  label: string;
}

export function HiloGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [currentCard, setCurrentCard] = useState<CardData>({ id: 'init-7', rank: 7, suit: 'spades' });
  const [active, setActive] = useState(false);
  const [chain, setChain] = useState<ChainEntry[]>([]);
  const [cumulativeMult, setCumulativeMult] = useState(1);
  const [stepCount, setStepCount] = useState(0);
  const [roundMeta, setRoundMeta] = useState<{
    amount: number;
    serverSeed: string;
    serverSeedHash: string;
    clientSeed: string;
    nonce: number;
  } | null>(null);
  const [statusMsg, setStatusMsg] = useState('Press Start Game to deal');

  const odds = getHiloOdds(currentCard.rank);

  const startGame = () => {
    if (active || betAmount <= 0 || betAmount > balance) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    const firstCard = drawRandomCard(seeds.serverSeed, seeds.clientSeed, seeds.nonce, 0);
    setCurrentCard(firstCard);
    setChain([{ card: firstCard, stepMult: 1, label: 'Start' }]);
    setCumulativeMult(1);
    setStepCount(1);
    setActive(true);
    setRoundMeta({ amount: betAmount, ...seeds });
    setStatusMsg('Call Higher or Lower, or Skip this card');
    sound.card();
  };

  const skipCard = () => {
    if (!active || !roundMeta) return;
    const nextCard = drawRandomCard(roundMeta.serverSeed, roundMeta.clientSeed, roundMeta.nonce, stepCount);
    setCurrentCard(nextCard);
    setStepCount((s) => s + 1);
    setChain((prev) => [...prev, { card: nextCard, stepMult: cumulativeMult, label: 'Skip' }]);
    sound.card();
  };

  const guess = (choice: 'higher' | 'lower') => {
    if (!active || !roundMeta) return;
    const nextCard = drawRandomCard(roundMeta.serverSeed, roundMeta.clientSeed, roundMeta.nonce, stepCount);
    const won = isHiloChoiceWin(currentCard.rank, nextCard.rank, choice);
    const prob = choice === 'higher' ? odds.higherProb : odds.lowerProb;
    setStepCount((s) => s + 1);
    setCurrentCard(nextCard);

    if (!won) {
      setChain((prev) => [...prev, { card: nextCard, stepMult: 0, label: choice === 'higher' ? '↑ Miss' : '↓ Miss' }]);
      setActive(false);
      setCumulativeMult(0);
      setStatusMsg(`Missed — drew ${rankLabel(nextCard.rank)}`);
      sound.lose();
      settleBet({
        game: 'hilo',
        betAmount: roundMeta.amount,
        payout: 0,
        multiplier: 0,
        won: false,
        summary: `Missed on ${rankLabel(currentCard.rank)} → ${rankLabel(nextCard.rank)}`,
        nonce: roundMeta.nonce,
        clientSeed: roundMeta.clientSeed,
        serverSeedHash: roundMeta.serverSeedHash,
      });
      return;
    }

    const rawChain = chain.length === 1 && cumulativeMult === 1 ? 0.99 / prob : cumulativeMult / prob;
    const nextMult = Math.floor(rawChain * 100) / 100;
    setCumulativeMult(nextMult);
    setChain((prev) => [...prev, { card: nextCard, stepMult: nextMult, label: choice === 'higher' ? '↑ Hit' : '↓ Hit' }]);
    setStatusMsg(`Hit ${rankLabel(nextCard.rank)} · Total ${formatMultiplier(nextMult)}`);
    sound.gem(Math.min(7, chain.length));
  };

  const cashout = () => {
    if (!active || !roundMeta || cumulativeMult <= 1) return;
    const payout = Math.round(roundMeta.amount * cumulativeMult * 100) / 100;
    setActive(false);
    sound.cashout();
    setStatusMsg(`Cashed out ${formatMoney(payout)} (${formatMultiplier(cumulativeMult)})`);
    settleBet({
      game: 'hilo',
      betAmount: roundMeta.amount,
      payout,
      multiplier: cumulativeMult,
      won: true,
      summary: `Hilo streak cashed at ${formatMultiplier(cumulativeMult)}`,
      nonce: roundMeta.nonce,
      clientSeed: roundMeta.clientSeed,
      serverSeedHash: roundMeta.serverSeedHash,
    });
  };

  return (
    <div className="flex flex-col-reverse flex-1 min-h-[540px] rounded-xl overflow-hidden border border-[#2B2722] bg-[#14120F]">
      <BetPanel
        balance={balance}
        betAmount={betAmount}
        onBetAmountChange={setBetAmount}
        disabled={active}
        primaryLabel={
          active
            ? cumulativeMult > 1
              ? `Cashout ${formatMoney(roundMeta!.amount * cumulativeMult)}`
              : 'Make a Call'
            : 'Start Game'
        }
        primaryVariant={active && cumulativeMult > 1 ? 'jade' : active ? 'muted' : 'gold'}
        onPrimaryClick={active ? cashout : startGame}
        primaryDisabled={active ? cumulativeMult <= 1 : betAmount <= 0 || betAmount > balance}
        profitPreview={active ? roundMeta!.amount * Math.max(0, cumulativeMult - 1) : undefined}
        footerNote="99.0% RTP · Ace is low (1), King is high (13). Equal counts as a win except on Ace/King edges."
      >
        {active && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => guess('higher')}
              className="w-full py-3 px-3 rounded-lg bg-[#2EC486]/15 hover:bg-[#2EC486]/25 border border-[#2EC486]/50 text-[#F4F0E8] flex items-center justify-between cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-2 text-xs font-semibold">
                <ArrowUp className="w-4 h-4 text-[#2EC486]" />
                {odds.higherLabel}
              </span>
              <span className="font-mono text-xs text-[#2EC486] tabular-nums">
                {odds.higherMult.toFixed(2)}× · {(odds.higherProb * 100).toFixed(1)}%
              </span>
            </button>
            <button
              type="button"
              onClick={() => guess('lower')}
              className="w-full py-3 px-3 rounded-lg bg-[#E55B4D]/15 hover:bg-[#E55B4D]/25 border border-[#E55B4D]/50 text-[#F4F0E8] flex items-center justify-between cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-2 text-xs font-semibold">
                <ArrowDown className="w-4 h-4 text-[#E55B4D]" />
                {odds.lowerLabel}
              </span>
              <span className="font-mono text-xs text-[#E55B4D] tabular-nums">
                {odds.lowerMult.toFixed(2)}× · {(odds.lowerProb * 100).toFixed(1)}%
              </span>
            </button>
            <button
              type="button"
              onClick={skipCard}
              className="w-full py-2 px-3 rounded-lg bg-[#23201C] hover:bg-[#2E2A25] border border-[#353029] text-xs font-medium text-[#D5CEC2] flex items-center justify-center gap-2 cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5 text-[#E5A93C]" />
              Skip Card
            </button>
          </div>
        )}
      </BetPanel>

      <div className="flex-1 flex flex-col justify-between p-5 sm:p-8 min-w-0">
        <div className="flex items-center justify-center gap-8 my-auto">
          <div className="text-center hidden sm:block opacity-75">
            <div className="text-xs font-mono text-[#787064] mb-1">KING</div>
            <div className="text-sm text-[#A39A8C]">Highest (13)</div>
          </div>
          <div className="flex flex-col items-center gap-3">
            <CardView key={currentCard.id} card={currentCard} size="lg" />
            <div className="text-xs text-[#A39A8C] font-medium">{statusMsg}</div>
          </div>
          <div className="text-center hidden sm:block opacity-75">
            <div className="text-xs font-mono text-[#787064] mb-1">ACE</div>
            <div className="text-sm text-[#A39A8C]">Lowest (1)</div>
          </div>
        </div>

        {/* Streak card history */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-4 border-t border-[#24211D]">
          {chain.length === 0 ? (
            <span className="text-xs text-[#787064] mx-auto">Card streak trail will appear here</span>
          ) : (
            chain.map((entry, idx) => (
              <div key={`${entry.card.id}-${idx}`} className="flex flex-col items-center gap-1 shrink-0">
                <CardView card={entry.card} size="sm" />
                <span
                  className={`text-[10px] font-mono tabular-nums ${
                    entry.stepMult === 0 ? 'text-[#E55B4D]' : 'text-[#E5A93C]'
                  }`}
                >
                  {idx === 0 ? 'Start' : entry.stepMult === 0 ? 'Miss' : `${entry.stepMult.toFixed(2)}×`}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
