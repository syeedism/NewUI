import { useState } from 'react';
import { Crown, Shield } from 'lucide-react';
import type { GameComponentProps } from '../types/gameProps';
import {
  calcCoinflipMultiplier,
  flipCoinOutcome,
  formatMoney,
  formatMultiplier,
} from '../engine/math';
import { BetPanel, FieldLabel } from '../components/BetPanel';
import { sound } from '../utils/audio';

export function CoinflipGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [active, setActive] = useState(false);
  const [flipping, setFlipping] = useState(false);
  const [face, setFace] = useState<'heads' | 'tails'>('heads');
  const [spinDeg, setSpinDeg] = useState(0);
  const [streak, setStreak] = useState<('heads' | 'tails')[]>([]);
  const [roundMeta, setRoundMeta] = useState<{
    amount: number;
    serverSeed: string;
    serverSeedHash: string;
    clientSeed: string;
    nonce: number;
  } | null>(null);
  const [resultText, setResultText] = useState('Choose Heads or Tails to begin a streak');

  const currentMult = calcCoinflipMultiplier(streak.length);
  const nextMult = calcCoinflipMultiplier(streak.length + 1);

  const flip = (choice: 'heads' | 'tails') => {
    if (flipping) return;
    let meta = roundMeta;
    let step = streak.length;

    if (!active) {
      if (betAmount <= 0 || betAmount > balance) return;
      if (!placeWager(betAmount)) return;
      const seeds = nextNonce();
      meta = { amount: betAmount, ...seeds };
      setRoundMeta(meta);
      setStreak([]);
      step = 0;
      setActive(true);
    }

    if (!meta) return;
    const outcome = flipCoinOutcome(meta.serverSeed, meta.clientSeed, meta.nonce, step);
    const won = outcome === choice;

    setFlipping(true);
    sound.coinFlip();
    const baseSpins = 1440;
    const targetMod = outcome === 'heads' ? 0 : 180;
    setSpinDeg((prev) => {
      const aligned = Math.ceil(prev / 360) * 360;
      return aligned + baseSpins + targetMod;
    });

    setTimeout(() => {
      setFace(outcome);
      setFlipping(false);
      if (won) {
        const nextStreak = [...streak, outcome];
        setStreak(nextStreak);
        const m = calcCoinflipMultiplier(nextStreak.length);
        setResultText(`Landed ${outcome.toUpperCase()} · Streak ${nextStreak.length} (${formatMultiplier(m)})`);
        sound.gem(Math.min(7, nextStreak.length));
      } else {
        setActive(false);
        setResultText(`Landed ${outcome.toUpperCase()} — streak ended`);
        sound.lose();
        settleBet({
          game: 'coinflip',
          betAmount: meta!.amount,
          payout: 0,
          multiplier: 0,
          won: false,
          summary: `Missed on ${outcome} after ${step} wins`,
          nonce: meta!.nonce,
          clientSeed: meta!.clientSeed,
          serverSeedHash: meta!.serverSeedHash,
        });
      }
    }, 680);
  };

  const cashout = () => {
    if (!active || !roundMeta || streak.length === 0 || flipping) return;
    const payout = Math.round(roundMeta.amount * currentMult * 100) / 100;
    setActive(false);
    sound.cashout();
    setResultText(`Cashed out ${formatMoney(payout)} (${formatMultiplier(currentMult)})`);
    settleBet({
      game: 'coinflip',
      betAmount: roundMeta.amount,
      payout,
      multiplier: currentMult,
      won: true,
      summary: `${streak.length}-win streak (${formatMultiplier(currentMult)})`,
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
            ? streak.length > 0
              ? `Cashout ${formatMoney(roundMeta!.amount * currentMult)}`
              : 'Pick Side'
            : 'Start & Flip Heads'
        }
        primaryVariant={active && streak.length > 0 ? 'jade' : active ? 'muted' : 'gold'}
        onPrimaryClick={active ? cashout : () => flip('heads')}
        primaryDisabled={flipping || (active ? streak.length === 0 : betAmount <= 0 || betAmount > balance)}
        profitPreview={active ? roundMeta!.amount * Math.max(0, currentMult - 1) : betAmount * (nextMult - 1)}
        footerNote="99.0% RTP · Chain consecutive flips to compound 1.98× → 3.96× → 7.92× and beyond."
      >
        <div>
          <FieldLabel label="Call Side" right={`Next ${formatMultiplier(nextMult)}`} />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={flipping || (!active && (betAmount <= 0 || betAmount > balance))}
              onClick={() => flip('heads')}
              className="py-3 rounded-lg bg-[#E5A93C]/15 hover:bg-[#E5A93C]/25 border border-[#E5A93C]/50 text-[#F4F0E8] text-xs font-semibold flex flex-col items-center gap-1 cursor-pointer disabled:opacity-45"
            >
              <Crown className="w-5 h-5 text-[#E5A93C]" />
              Heads
            </button>
            <button
              type="button"
              disabled={flipping || (!active && (betAmount <= 0 || betAmount > balance))}
              onClick={() => flip('tails')}
              className="py-3 rounded-lg bg-[#23201C] hover:bg-[#2E2A25] border border-[#433D34] text-[#F4F0E8] text-xs font-semibold flex flex-col items-center gap-1 cursor-pointer disabled:opacity-45"
            >
              <Shield className="w-5 h-5 text-[#D5CEC2]" />
              Tails
            </button>
          </div>
        </div>
      </BetPanel>

      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 gap-8 min-w-0">
        <div className="perspective-1000 flex flex-col items-center gap-6">
          <div
            className="w-44 h-44 sm:w-52 sm:h-52 relative preserve-3d transition-transform duration-[680ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ transform: `rotateY(${spinDeg}deg)` }}
          >
            {/* Heads */}
            <div className="absolute inset-0 rounded-full backface-hidden bg-gradient-to-br from-[#F7D079] via-[#E5A93C] to-[#9E6B15] border-[6px] border-[#FCE3A1] shadow-[0_14px_38px_rgba(229,169,60,0.28)] flex flex-col items-center justify-center">
              <Crown className="w-16 h-16 text-[#11100E]" />
              <span className="font-display font-bold text-sm tracking-wider text-[#11100E] mt-1">HEADS</span>
            </div>
            {/* Tails */}
            <div
              className="absolute inset-0 rounded-full backface-hidden bg-gradient-to-br from-[#3A342D] via-[#26221D] to-[#171512] border-[6px] border-[#E5A93C] shadow-[0_14px_38px_rgba(0,0,0,0.65)] flex flex-col items-center justify-center"
              style={{ transform: 'rotateY(180deg)' }}
            >
              <Shield className="w-16 h-16 text-[#E5A93C]" />
              <span className="font-display font-bold text-sm tracking-wider text-[#F4F0E8] mt-1">TAILS</span>
            </div>
          </div>

          <div className="text-center">
            <div className="font-display font-bold text-3xl text-[#F4F0E8] tabular-nums">
              {streak.length > 0 ? formatMultiplier(currentMult) : face.toUpperCase()}
            </div>
            <div className="text-xs text-[#A39A8C] mt-1">{resultText}</div>
          </div>
        </div>

        {/* Streak trail */}
        <div className="flex items-center gap-2 overflow-x-auto max-w-full pb-1">
          {streak.map((s, i) => (
            <div
              key={i}
              className="px-3 py-1.5 rounded-lg bg-[#2EC486]/15 border border-[#2EC486]/40 text-xs font-mono text-[#2EC486] shrink-0"
            >
              {s === 'heads' ? 'H' : 'T'} · {formatMultiplier(calcCoinflipMultiplier(i + 1))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
