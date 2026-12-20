import { useEffect, useRef, useState } from 'react';
import type { GameComponentProps } from '../types/gameProps';
import { calcLimboWinChance, rollLimbo } from '../engine/math';
import { BetPanel, FieldLabel } from '../components/BetPanel';
import { sound } from '../utils/audio';

export function LimboGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [target, setTarget] = useState(2.0);
  const [displayVal, setDisplayVal] = useState(1.0);
  const [status, setStatus] = useState<'idle' | 'rolling' | 'won' | 'lost'>('idle');
  const [history, setHistory] = useState<{ val: number; won: boolean }[]>([
    { val: 3.12, won: true },
    { val: 1.41, won: false },
    { val: 7.84, won: true },
  ]);
  const rafRef = useRef<number>(0);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  const winChance = calcLimboWinChance(target);

  const handlePlay = () => {
    if (status === 'rolling' || betAmount <= 0 || betAmount > balance || target < 1.01) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    const rolled = rollLimbo(seeds.serverSeed, seeds.clientSeed, seeds.nonce);
    const won = rolled >= target;
    setStatus('rolling');
    sound.click();

    const start = performance.now();
    const duration = 260;

    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayVal(1 + (rolled - 1) * eased);
      if (p < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setDisplayVal(rolled);
        setStatus(won ? 'won' : 'lost');
        setHistory((prev) => [{ val: rolled, won }, ...prev.slice(0, 11)]);
        if (won) sound.win();
        else sound.lose();
        const payout = won ? Math.round(betAmount * target * 100) / 100 : 0;
        settleBet({
          game: 'limbo',
          betAmount,
          payout,
          multiplier: won ? target : 0,
          won,
          summary: `Rolled ${rolled.toFixed(2)}× vs target ${target.toFixed(2)}×`,
          nonce: seeds.nonce,
          clientSeed: seeds.clientSeed,
          serverSeedHash: seeds.serverSeedHash,
        });
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  return (
    <div className="flex flex-col-reverse flex-1 min-h-[540px] rounded-xl overflow-hidden border border-[#2B2722] bg-[#14120F]">
      <BetPanel
        balance={balance}
        betAmount={betAmount}
        onBetAmountChange={setBetAmount}
        primaryLabel={status === 'rolling' ? 'Rolling...' : 'Play Limbo'}
        onPrimaryClick={handlePlay}
        primaryDisabled={status === 'rolling' || betAmount <= 0 || betAmount > balance || target < 1.01}
        profitPreview={betAmount * (Math.max(1.01, target) - 1)}
        footerNote="99.0% RTP · Hit or exceed your target multiplier to collect."
      >
        <div>
          <FieldLabel label="Target Multiplier" />
          <div className="flex items-center rounded-lg bg-[#12100E] border border-[#302C26] focus-within:border-[#E5A93C] px-3 py-2">
            <input
              type="number"
              min={1.01}
              max={1000000}
              step={0.1}
              value={target}
              onChange={(e) => setTarget(Math.max(1.01, Math.min(1_000_000, parseFloat(e.target.value) || 1.01)))}
              className="flex-1 min-w-0 bg-transparent text-sm font-mono font-semibold text-[#F4F0E8] tabular-nums outline-none"
            />
            <span className="text-xs font-mono text-[#E5A93C]">×</span>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {[1.5, 2, 5, 10].map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setTarget(v)}
              className="py-1.5 rounded-md bg-[#23201C] hover:bg-[#2E2A25] text-xs font-mono text-[#C9C1B4] border border-[#302C26] cursor-pointer"
            >
              {v}×
            </button>
          ))}
        </div>
      </BetPanel>

      <div className="flex-1 flex flex-col justify-between p-5 sm:p-8 min-w-0">
        <div className="flex items-center justify-end gap-1.5 overflow-x-auto">
          {history.map((h, idx) => (
            <span
              key={idx}
              className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold tabular-nums shrink-0 ${
                h.won ? 'bg-[#2EC486]/15 text-[#2EC486]' : 'bg-[#24211D] text-[#8F877B]'
              }`}
            >
              {h.val.toFixed(2)}×
            </span>
          ))}
        </div>

        <div className="flex flex-col items-center justify-center my-auto py-12">
          <div
            className={`font-display font-bold text-7xl sm:text-9xl tabular-nums tracking-tight transition-colors ${
              status === 'won'
                ? 'text-[#2EC486] animate-aurum-pop'
                : status === 'lost'
                ? 'text-[#E55B4D] animate-aurum-shake'
                : 'text-[#F4F0E8]'
            }`}
          >
            {displayVal.toFixed(2)}×
          </div>
          <div className="text-sm text-[#8F877B] mt-3">
            {status === 'won'
              ? `Cleared target ${target.toFixed(2)}×`
              : status === 'lost'
              ? `Below target ${target.toFixed(2)}×`
              : 'Press Play to roll the multiplier'}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-[#1A1815] border border-[#2B2722]">
          <div>
            <div className="text-xs text-[#A39A8C] mb-1">Target Multiplier</div>
            <div className="font-mono font-semibold text-base text-[#E5A93C] tabular-nums">{target.toFixed(2)}×</div>
          </div>
          <div>
            <div className="text-xs text-[#A39A8C] mb-1">Win Chance</div>
            <div className="font-mono font-semibold text-base text-[#F4F0E8] tabular-nums">{winChance.toFixed(4)}%</div>
          </div>
        </div>
      </div>
    </div>
  );
}
