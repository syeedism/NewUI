import { useState } from 'react';
import type { GameComponentProps } from '../types/gameProps';
import { calcLimboWinChance, rollLimbo } from '../engine/math';
import { BetPanel, FieldLabel } from '../components/BetPanel';
import { sound } from '../utils/audio';

export function BlitzGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [target, setTarget] = useState(2.5);
  const [fillPct, setFillPct] = useState(0);
  const [result, setResult] = useState<{ val: number; won: boolean } | null>(null);
  const [history, setHistory] = useState<{ val: number; won: boolean }[]>([]);
  const [running, setRunning] = useState(false);

  const fireBlitz = () => {
    if (running || betAmount <= 0 || betAmount > balance || target < 1.01) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    const rolled = rollLimbo(seeds.serverSeed, seeds.clientSeed, seeds.nonce);
    const won = rolled >= target;
    setRunning(true);
    setFillPct(0);
    sound.click();

    const targetRatio = Math.min(100, (rolled / (target * 1.4)) * 100);
    requestAnimationFrame(() => setFillPct(targetRatio));

    setTimeout(() => {
      setRunning(false);
      setResult({ val: rolled, won });
      setHistory((prev) => [{ val: rolled, won }, ...prev.slice(0, 11)]);
      if (won) sound.win();
      else sound.lose();
      const payout = won ? Math.round(betAmount * target * 100) / 100 : 0;
      settleBet({
        game: 'blitz',
        betAmount,
        payout,
        multiplier: won ? target : 0,
        won,
        summary: `Blitz ${rolled.toFixed(2)}× vs ${target.toFixed(2)}×`,
        nonce: seeds.nonce,
        clientSeed: seeds.clientSeed,
        serverSeedHash: seeds.serverSeedHash,
      });
    }, 180);
  };

  const targetMarkerPct = Math.min(92, (target / (target * 1.4)) * 100);

  return (
    <div className="flex flex-col-reverse flex-1 min-h-[540px] rounded-xl overflow-hidden border border-[#2B2722] bg-[#14120F]">
      <BetPanel
        balance={balance}
        betAmount={betAmount}
        onBetAmountChange={setBetAmount}
        primaryLabel="Trigger Blitz"
        onPrimaryClick={fireBlitz}
        primaryDisabled={running || betAmount <= 0 || betAmount > balance}
        profitPreview={betAmount * (target - 1)}
        footerNote="99.0% RTP · Ultra-rapid 180ms surge meter built for high-tempo rounds."
      >
        <div>
          <FieldLabel label="Target Multiplier" right={`${calcLimboWinChance(target).toFixed(2)}%`} />
          <input
            type="number"
            min={1.01}
            step={0.1}
            value={target}
            onChange={(e) => setTarget(Math.max(1.01, parseFloat(e.target.value) || 2))}
            className="w-full rounded-lg bg-[#12100E] border border-[#302C26] px-3 py-2 text-sm font-mono font-semibold text-[#F4F0E8] outline-none focus:border-[#E5A93C]"
          />
        </div>
      </BetPanel>

      <div className="flex-1 flex flex-col justify-between p-6 sm:p-10 gap-8 min-w-0">
        <div className="flex items-center justify-end gap-1.5 overflow-x-auto">
          {history.map((h, i) => (
            <span
              key={i}
              className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold tabular-nums shrink-0 ${
                h.won ? 'bg-[#2EC486]/15 text-[#2EC486]' : 'bg-[#24211D] text-[#8F877B]'
              }`}
            >
              {h.val.toFixed(2)}×
            </span>
          ))}
        </div>

        <div className="my-auto w-full max-w-xl mx-auto flex flex-col gap-6">
          <div className="text-center">
            <div
              className={`font-display font-bold text-6xl sm:text-7xl tabular-nums ${
                result ? (result.won ? 'text-[#2EC486] animate-aurum-pop' : 'text-[#E55B4D]') : 'text-[#F4F0E8]'
              }`}
            >
              {result ? `${result.val.toFixed(2)}×` : `${target.toFixed(2)}×`}
            </div>
          </div>

          <div className="relative h-12 rounded-xl bg-[#1F1C18] border border-[#302C26] overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 transition-all duration-150 ease-out"
              style={{
                width: `${fillPct}%`,
                background: result?.won
                  ? 'linear-gradient(90deg, #1E7E57 0%, #2EC486 100%)'
                  : 'linear-gradient(90deg, #B88022 0%, #E5A93C 100%)',
              }}
            />
            <div
              className="absolute inset-y-0 w-1 bg-[#F4F0E8] z-10"
              style={{ left: `${targetMarkerPct}%` }}
            />
          </div>
          <div className="flex justify-between text-xs font-mono text-[#8F877B]">
            <span>1.00×</span>
            <span>Goal: {target.toFixed(2)}×</span>
            <span>{(target * 1.4).toFixed(1)}×+</span>
          </div>
        </div>
      </div>
    </div>
  );
}
