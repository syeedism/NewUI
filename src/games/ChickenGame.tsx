import { useState } from 'react';
import { Car, Check } from 'lucide-react';
import type { GameComponentProps } from '../types/gameProps';
import { formatMoney, formatMultiplier } from '../engine/math';
import {
  CHICKEN_CONFIG,
  type ArcadeDifficulty,
  calcChickenMultiplier,
  generateChickenCrashStep,
} from '../engine/mathExtended';
import { BetPanel, FieldLabel, SegmentedControl } from '../components/BetPanel';
import { sound } from '../utils/audio';

export function ChickenGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [difficulty, setDifficulty] = useState<ArcadeDifficulty>('medium');
  const [active, setActive] = useState(false);
  const [lane, setLane] = useState(0); // 0 = start curb
  const [crashStep, setCrashStep] = useState(99);
  const [hit, setHit] = useState(false);
  const [roundMeta, setRoundMeta] = useState<{
    amount: number;
    diff: ArcadeDifficulty;
    nonce: number;
    clientSeed: string;
    serverSeedHash: string;
  } | null>(null);

  const curDiff = roundMeta ? roundMeta.diff : difficulty;
  const cfg = CHICKEN_CONFIG[curDiff];
  const currentMult = calcChickenMultiplier(curDiff, lane);
  const nextMult = calcChickenMultiplier(curDiff, Math.min(cfg.lanes, lane + 1));

  const startRound = () => {
    if (active || betAmount <= 0 || betAmount > balance) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    const cs = generateChickenCrashStep(difficulty, seeds.serverSeed, seeds.clientSeed, seeds.nonce);
    setCrashStep(cs);
    setLane(0);
    setHit(false);
    setActive(true);
    setRoundMeta({
      amount: betAmount,
      diff: difficulty,
      nonce: seeds.nonce,
      clientSeed: seeds.clientSeed,
      serverSeedHash: seeds.serverSeedHash,
    });
    sound.click();
  };

  const hopForward = () => {
    if (!active || !roundMeta) return;
    const nextLane = lane + 1;
    setLane(nextLane);

    if (nextLane >= crashStep) {
      setHit(true);
      setActive(false);
      sound.crash();
      settleBet({
        game: 'chicken',
        betAmount: roundMeta.amount,
        payout: 0,
        multiplier: 0,
        won: false,
        summary: `Hit on lane ${nextLane} (${roundMeta.diff})`,
        nonce: roundMeta.nonce,
        clientSeed: roundMeta.clientSeed,
        serverSeedHash: roundMeta.serverSeedHash,
      });
      return;
    }

    sound.gem(Math.min(7, nextLane));
    if (nextLane >= cfg.lanes) {
      const m = calcChickenMultiplier(roundMeta.diff, cfg.lanes);
      const payout = Math.round(roundMeta.amount * m * 100) / 100;
      setActive(false);
      sound.bigWin();
      settleBet({
        game: 'chicken',
        betAmount: roundMeta.amount,
        payout,
        multiplier: m,
        won: true,
        summary: `Crossed all ${cfg.lanes} lanes (${formatMultiplier(m)})`,
        nonce: roundMeta.nonce,
        clientSeed: roundMeta.clientSeed,
        serverSeedHash: roundMeta.serverSeedHash,
      });
    }
  };

  const cashout = () => {
    if (!active || !roundMeta || lane === 0) return;
    const payout = Math.round(roundMeta.amount * currentMult * 100) / 100;
    setActive(false);
    sound.cashout();
    settleBet({
      game: 'chicken',
      betAmount: roundMeta.amount,
      payout,
      multiplier: currentMult,
      won: true,
      summary: `Cashed lane ${lane} at ${formatMultiplier(currentMult)}`,
      nonce: roundMeta.nonce,
      clientSeed: roundMeta.clientSeed,
      serverSeedHash: roundMeta.serverSeedHash,
    });
  };

  // Show a sliding window of 7 lanes for crisp visual focus
  const windowStart = Math.max(0, lane - 2);
  const visibleLanes = Array.from({ length: 7 }, (_, i) => windowStart + i + 1).filter(
    (l) => l <= cfg.lanes
  );

  return (
    <div className="flex flex-col-reverse flex-1 min-h-[540px] rounded-xl overflow-hidden border border-[#2B2722] bg-[#14120F]">
      <BetPanel
        balance={balance}
        betAmount={betAmount}
        onBetAmountChange={setBetAmount}
        disabled={active}
        primaryLabel={
          active
            ? lane > 0
              ? `Cashout ${formatMoney(roundMeta!.amount * currentMult)}`
              : 'Hop Lane 1'
            : 'Start Crossing'
        }
        primaryVariant={active && lane > 0 ? 'jade' : 'gold'}
        onPrimaryClick={active ? (lane > 0 ? cashout : hopForward) : startRound}
        primaryDisabled={!active && (betAmount <= 0 || betAmount > balance)}
        secondaryAction={
          active
            ? {
                label: `Hop Forward → ${formatMultiplier(nextMult)}`,
                onClick: hopForward,
              }
            : undefined
        }
        profitPreview={active ? roundMeta!.amount * Math.max(0, currentMult - 1) : betAmount * (nextMult - 1)}
        footerNote="99.0% RTP · Cross each lane safely to compound your payout. Cash out before traffic hits."
      >
        <div>
          <FieldLabel label="Difficulty" right={`${Math.round(cfg.surviveProb * 100)}% safe/lane`} />
          <SegmentedControl
            disabled={active}
            value={difficulty}
            onChange={(v) => setDifficulty(v)}
            options={[
              { value: 'easy', label: 'Easy' },
              { value: 'medium', label: 'Med' },
              { value: 'hard', label: 'Hard' },
              { value: 'expert', label: 'Expert' },
            ]}
          />
        </div>
      </BetPanel>

      <div className="flex-1 flex flex-col justify-between p-5 sm:p-8 gap-6 min-w-0">
        <div className="flex items-center justify-between text-xs text-[#A39A8C]">
          <span>
            Lane <strong className="text-[#F4F0E8] font-mono">{lane}</strong> / {cfg.lanes}
          </span>
          <span className="font-mono text-base font-bold text-[#E5A93C] tabular-nums">
            {lane > 0 ? formatMultiplier(currentMult) : '1.00×'}
          </span>
        </div>

        {/* Road lanes */}
        <div className="flex-1 flex items-stretch gap-2.5 sm:gap-3 min-h-[290px] overflow-x-auto pb-2">
          {/* Start curb */}
          {windowStart === 0 && (
            <div className="w-20 shrink-0 rounded-xl bg-[#1F1C18] border border-[#353029] flex flex-col items-center justify-center p-2">
              <div
                className={`w-11 h-11 rounded-full flex items-center justify-center font-display font-bold text-sm transition-transform ${
                  lane === 0
                    ? 'bg-[#E5A93C] text-[#11100E] shadow-[0_0_18px_rgba(229,169,60,0.4)] scale-105'
                    : 'bg-[#2A2621] text-[#787064]'
                }`}
              >
                {lane === 0 ? 'GO' : <Check className="w-5 h-5 text-[#2EC486]" />}
              </div>
              <span className="text-[10px] text-[#787064] mt-3">Start</span>
            </div>
          )}

          {visibleLanes.map((l) => {
            const mult = calcChickenMultiplier(curDiff, l);
            const passed = l < lane || (l === lane && !hit);
            const isHere = l === lane;
            const isCrashHere = hit && l === lane;
            const isNext = active && l === lane + 1;

            return (
              <button
                key={l}
                type="button"
                disabled={!isNext}
                onClick={hopForward}
                className={`flex-1 min-w-[76px] rounded-xl border flex flex-col items-center justify-between py-5 px-2 relative overflow-hidden transition-all ${
                  isCrashHere
                    ? 'bg-[#361B18] border-[#E55B4D] animate-aurum-shake'
                    : isHere
                    ? 'bg-[#1D2B24] border-[#2EC486]'
                    : isNext
                    ? 'bg-[#23201C] hover:bg-[#2E2922] border-[#E5A93C]/70 cursor-pointer'
                    : passed
                    ? 'bg-[#1B221E] border-[#2A3A31]'
                    : 'bg-[#1A1815] border-[#2B2722]'
                }`}
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(to bottom, transparent 0px, transparent 22px, rgba(255,255,255,0.04) 22px, rgba(255,255,255,0.04) 36px)',
                }}
              >
                <span className="text-[10px] font-mono text-[#787064]">#{l}</span>

                {isCrashHere ? (
                  <div className="flex flex-col items-center gap-1 text-[#E55B4D]">
                    <Car className="w-8 h-8" />
                    <span className="text-[10px] font-bold">HIT</span>
                  </div>
                ) : isHere ? (
                  <div className="w-12 h-12 rounded-full bg-[#E5A93C] text-[#11100E] flex items-center justify-center font-display font-bold shadow-[0_0_20px_rgba(229,169,60,0.45)] animate-aurum-pop">
                    🐥
                  </div>
                ) : passed ? (
                  <Check className="w-5 h-5 text-[#2EC486]" />
                ) : (
                  <div className="w-9 h-9 rounded-full border border-dashed border-[#433D34]" />
                )}

                <span
                  className={`font-mono text-xs font-bold tabular-nums ${
                    isNext ? 'text-[#E5A93C]' : passed ? 'text-[#2EC486]' : 'text-[#A39A8C]'
                  }`}
                >
                  {formatMultiplier(mult)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="text-center text-xs text-[#8F877B]">
          {active
            ? `Click Lane ${lane + 1} or Hop Forward to advance · Next pays ${formatMultiplier(nextMult)}`
            : hit
            ? 'Collision on lane — start a new crossing to play again'
            : lane > 0
            ? `Safe cashout at ${formatMultiplier(currentMult)}`
            : 'Choose difficulty and start crossing'}
        </div>
      </div>
    </div>
  );
}
