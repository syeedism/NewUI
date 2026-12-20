import { useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import type { GameComponentProps } from '../types/gameProps';
import {
  calcDiceChanceFromMultiplier,
  calcDiceMultiplier,
  formatMultiplier,
  isDiceWin,
  rollDice,
} from '../engine/math';
import { BetPanel, FieldLabel } from '../components/BetPanel';
import { sound } from '../utils/audio';

export function DiceGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [target, setTarget] = useState(50.5);
  const [mode, setMode] = useState<'over' | 'under'>('over');
  const [lastRoll, setLastRoll] = useState<{ val: number; won: boolean } | null>(null);
  const [history, setHistory] = useState<{ val: number; won: boolean }[]>([
    { val: 68.42, won: true },
    { val: 21.15, won: false },
    { val: 84.9, won: true },
  ]);
  const [rolling, setRolling] = useState(false);

  const winChance = mode === 'over' ? 100 - target : target;
  const clampedChance = Math.min(98, Math.max(0.01, Math.round(winChance * 100) / 100));
  const multiplier = calcDiceMultiplier(clampedChance);

  const handleMultiplierChange = (val: number) => {
    const chance = calcDiceChanceFromMultiplier(val);
    setTarget(mode === 'over' ? Math.round((100 - chance) * 100) / 100 : chance);
  };

  const handleChanceChange = (val: number) => {
    const c = Math.min(98, Math.max(0.01, val));
    setTarget(mode === 'over' ? Math.round((100 - c) * 100) / 100 : c);
  };

  const handleRoll = () => {
    if (rolling || betAmount <= 0 || betAmount > balance) return;
    if (!placeWager(betAmount)) return;
    setRolling(true);
    const seeds = nextNonce();
    const outcome = rollDice(seeds.serverSeed, seeds.clientSeed, seeds.nonce);
    const won = isDiceWin(outcome, target, mode);
    sound.tick(won ? 1.2 : 0.8);

    setTimeout(() => {
      setLastRoll({ val: outcome, won });
      setHistory((prev) => [{ val: outcome, won }, ...prev.slice(0, 11)]);
      setRolling(false);
      if (won) sound.win();
      else sound.lose();

      const payout = won ? Math.round(betAmount * multiplier * 100) / 100 : 0;
      settleBet({
        game: 'dice',
        betAmount,
        payout,
        multiplier: won ? multiplier : 0,
        won,
        summary: `Rolled ${outcome.toFixed(2)} (${mode === 'over' ? '>' : '<'} ${target.toFixed(2)})`,
        nonce: seeds.nonce,
        clientSeed: seeds.clientSeed,
        serverSeedHash: seeds.serverSeedHash,
      });
    }, 160);
  };

  const gradient =
    mode === 'over'
      ? `linear-gradient(to right, #E55B4D 0%, #E55B4D ${target}%, #2EC486 ${target}%, #2EC486 100%)`
      : `linear-gradient(to right, #2EC486 0%, #2EC486 ${target}%, #E55B4D ${target}%, #E55B4D 100%)`;

  return (
    <div className="flex flex-col-reverse flex-1 min-h-[540px] rounded-xl overflow-hidden border border-[#2B2722] bg-[#14120F]">
      <BetPanel
        balance={balance}
        betAmount={betAmount}
        onBetAmountChange={setBetAmount}
        primaryLabel={rolling ? 'Rolling...' : 'Roll Dice'}
        onPrimaryClick={handleRoll}
        primaryDisabled={rolling || betAmount <= 0 || betAmount > balance}
        profitPreview={betAmount * (multiplier - 1)}
        footerNote="99.0% RTP · Roll 0.00 to 100.00 using provably fair HMAC-SHA256 extraction."
      >
        <div>
          <FieldLabel label="Direction" />
          <button
            type="button"
            onClick={() => {
              const nextMode = mode === 'over' ? 'under' : 'over';
              setMode(nextMode);
              setTarget(Math.round((100 - target) * 100) / 100);
            }}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg bg-[#12100E] border border-[#302C26] hover:border-[#E5A93C] text-sm font-medium text-[#F4F0E8] cursor-pointer transition-colors"
          >
            <span>{mode === 'over' ? `Roll Over ${target.toFixed(2)}` : `Roll Under ${target.toFixed(2)}`}</span>
            <ArrowLeftRight className="w-4 h-4 text-[#E5A93C]" />
          </button>
        </div>
      </BetPanel>

      <div className="flex-1 flex flex-col justify-between p-5 sm:p-8 gap-8 min-w-0">
        {/* Recent roll history */}
        <div className="flex items-center justify-end gap-1.5 overflow-x-auto">
          {history.map((h, i) => (
            <span
              key={i}
              className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold tabular-nums shrink-0 ${
                h.won ? 'bg-[#2EC486]/15 text-[#2EC486]' : 'bg-[#24211D] text-[#8F877B]'
              }`}
            >
              {h.val.toFixed(2)}
            </span>
          ))}
        </div>

        {/* Center Roll Slider */}
        <div className="w-full max-w-2xl mx-auto flex flex-col gap-10">
          <div className="text-center">
            <div
              className={`font-display font-bold text-6xl sm:text-7xl tabular-nums transition-colors ${
                lastRoll ? (lastRoll.won ? 'text-[#2EC486]' : 'text-[#E55B4D]') : 'text-[#F4F0E8]'
              }`}
            >
              {lastRoll ? lastRoll.val.toFixed(2) : '50.00'}
            </div>
            <div className="text-xs text-[#8F877B] mt-2">
              {lastRoll
                ? lastRoll.won
                  ? `Won ${formatMultiplier(multiplier)}`
                  : 'Missed target — try again'
                : 'Adjust the slider or multiplier below'}
            </div>
          </div>

          <div className="relative pt-12 pb-6 px-3 rounded-xl bg-[#1A1815] border border-[#2B2722]">
            {/* Result marker pin */}
            {lastRoll && (
              <div
                className="absolute top-2 -translate-x-1/2 transition-all duration-200 ease-out pointer-events-none"
                style={{ left: `calc(${lastRoll.val}% * 0.96 + 2%)` }}
              >
                <div
                  className={`px-2 py-0.5 rounded text-xs font-mono font-bold tabular-nums shadow-md ${
                    lastRoll.won ? 'bg-[#2EC486] text-[#0E1612]' : 'bg-[#E55B4D] text-[#F4F0E8]'
                  }`}
                >
                  {lastRoll.val.toFixed(2)}
                </div>
              </div>
            )}

            <input
              type="range"
              min={2}
              max={98}
              step={0.5}
              value={target}
              aria-label="Dice target slider"
              onChange={(e) => setTarget(parseFloat(e.target.value))}
              className="aurum-slider w-full rounded-full"
              style={{ background: gradient }}
            />

            <div className="flex justify-between text-[11px] font-mono text-[#787064] mt-3 tabular-nums">
              <span>0</span>
              <span>25</span>
              <span>50</span>
              <span>75</span>
              <span>100</span>
            </div>
          </div>
        </div>

        {/* Bottom 3-column linked stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-[#1A1815] border border-[#2B2722]">
          <div>
            <label className="text-xs text-[#A39A8C] block mb-1.5">Multiplier</label>
            <div className="flex items-center rounded-lg bg-[#12100E] border border-[#302C26] focus-within:border-[#E5A93C] px-3 py-2">
              <input
                type="number"
                min={1.01}
                max={9900}
                step={0.01}
                value={Number(multiplier.toFixed(4))}
                onChange={(e) => handleMultiplierChange(parseFloat(e.target.value) || 2)}
                className="flex-1 min-w-0 bg-transparent text-sm font-mono font-semibold text-[#F4F0E8] tabular-nums outline-none"
              />
              <span className="text-xs font-mono text-[#E5A93C]">×</span>
            </div>
          </div>

          <div>
            <label className="text-xs text-[#A39A8C] block mb-1.5">
              {mode === 'over' ? 'Roll Over' : 'Roll Under'}
            </label>
            <div className="flex items-center rounded-lg bg-[#12100E] border border-[#302C26] px-3 py-2">
              <input
                type="number"
                min={2}
                max={98}
                step={0.5}
                value={target}
                onChange={(e) => setTarget(Math.min(98, Math.max(2, parseFloat(e.target.value) || 50)))}
                className="flex-1 min-w-0 bg-transparent text-sm font-mono font-semibold text-[#F4F0E8] tabular-nums outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs text-[#A39A8C] block mb-1.5">Win Chance</label>
            <div className="flex items-center rounded-lg bg-[#12100E] border border-[#302C26] focus-within:border-[#E5A93C] px-3 py-2">
              <input
                type="number"
                min={0.01}
                max={98}
                step={0.5}
                value={clampedChance}
                onChange={(e) => handleChanceChange(parseFloat(e.target.value) || 50)}
                className="flex-1 min-w-0 bg-transparent text-sm font-mono font-semibold text-[#F4F0E8] tabular-nums outline-none"
              />
              <span className="text-xs font-mono text-[#A39A8C]">%</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
