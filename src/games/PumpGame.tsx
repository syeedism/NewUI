import { useState } from 'react';
import type { GameComponentProps } from '../types/gameProps';
import { formatMoney, formatMultiplier } from '../engine/math';
import {
  PUMP_CONFIG,
  type ArcadeDifficulty,
  calcPumpMultiplier,
  generatePumpPopStep,
} from '../engine/mathExtended';
import { BetPanel, FieldLabel, SegmentedControl } from '../components/BetPanel';
import { sound } from '../utils/audio';

export function PumpGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [difficulty, setDifficulty] = useState<ArcadeDifficulty>('medium');
  const [active, setActive] = useState(false);
  const [pumps, setPumps] = useState(0);
  const [popAt, setPopAt] = useState(99);
  const [popped, setPopped] = useState(false);
  const [roundMeta, setRoundMeta] = useState<{
    amount: number;
    diff: ArcadeDifficulty;
    nonce: number;
    clientSeed: string;
    serverSeedHash: string;
  } | null>(null);

  const curDiff = roundMeta ? roundMeta.diff : difficulty;
  const cfg = PUMP_CONFIG[curDiff];
  const currentMult = calcPumpMultiplier(curDiff, pumps);
  const nextMult = calcPumpMultiplier(curDiff, Math.min(cfg.maxPumps, pumps + 1));

  const startRound = () => {
    if (active || betAmount <= 0 || betAmount > balance) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    setPopAt(generatePumpPopStep(difficulty, seeds.serverSeed, seeds.clientSeed, seeds.nonce));
    setPumps(0);
    setPopped(false);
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

  const pumpOnce = () => {
    if (!active || !roundMeta) return;
    const next = pumps + 1;
    setPumps(next);
    if (next >= popAt) {
      setPopped(true);
      setActive(false);
      sound.crash();
      settleBet({
        game: 'pump',
        betAmount: roundMeta.amount,
        payout: 0,
        multiplier: 0,
        won: false,
        summary: `Popped on pump ${next} (${roundMeta.diff})`,
        nonce: roundMeta.nonce,
        clientSeed: roundMeta.clientSeed,
        serverSeedHash: roundMeta.serverSeedHash,
      });
      return;
    }
    sound.gem(Math.min(7, next));
    if (next >= cfg.maxPumps) {
      const m = calcPumpMultiplier(roundMeta.diff, cfg.maxPumps);
      const payout = Math.round(roundMeta.amount * m * 100) / 100;
      setActive(false);
      sound.bigWin();
      settleBet({
        game: 'pump',
        betAmount: roundMeta.amount,
        payout,
        multiplier: m,
        won: true,
        summary: `Max inflation reached (${formatMultiplier(m)})`,
        nonce: roundMeta.nonce,
        clientSeed: roundMeta.clientSeed,
        serverSeedHash: roundMeta.serverSeedHash,
      });
    }
  };

  const cashout = () => {
    if (!active || !roundMeta || pumps === 0) return;
    const payout = Math.round(roundMeta.amount * currentMult * 100) / 100;
    setActive(false);
    sound.cashout();
    settleBet({
      game: 'pump',
      betAmount: roundMeta.amount,
      payout,
      multiplier: currentMult,
      won: true,
      summary: `Cashed pump ${pumps} at ${formatMultiplier(currentMult)}`,
      nonce: roundMeta.nonce,
      clientSeed: roundMeta.clientSeed,
      serverSeedHash: roundMeta.serverSeedHash,
    });
  };

  const scale = 0.72 + Math.min(0.68, (pumps / cfg.maxPumps) * 0.75);
  const pressurePct = Math.min(100, (pumps / cfg.maxPumps) * 100);

  return (
    <div className="flex flex-col-reverse flex-1 min-h-[540px] rounded-xl overflow-hidden border border-[#2B2722] bg-[#14120F]">
      <BetPanel
        balance={balance}
        betAmount={betAmount}
        onBetAmountChange={setBetAmount}
        disabled={active}
        primaryLabel={
          active
            ? pumps > 0
              ? `Cashout ${formatMoney(roundMeta!.amount * currentMult)}`
              : 'Pump Air'
            : 'Start Balloon'
        }
        primaryVariant={active && pumps > 0 ? 'jade' : 'gold'}
        onPrimaryClick={active ? (pumps > 0 ? cashout : pumpOnce) : startRound}
        primaryDisabled={!active && (betAmount <= 0 || betAmount > balance)}
        secondaryAction={
          active
            ? { label: `Pump → ${formatMultiplier(nextMult)}`, onClick: pumpOnce }
            : undefined
        }
        profitPreview={active ? roundMeta!.amount * Math.max(0, currentMult - 1) : betAmount * (nextMult - 1)}
        footerNote="99.0% RTP · Inflate the balloon to build pressure and multiplier. Cash out before it pops."
      >
        <div>
          <FieldLabel label="Difficulty" right={`${cfg.maxPumps} max pumps`} />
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

      <div className="flex-1 flex flex-col items-center justify-between p-6 sm:p-10 gap-6 min-w-0">
        <div className="w-full max-w-sm">
          <div className="flex justify-between text-xs text-[#A39A8C] mb-1.5">
            <span>Pressure</span>
            <span className="font-mono tabular-nums">{pumps} / {cfg.maxPumps}</span>
          </div>
          <div className="h-2.5 rounded-full bg-[#24211D] overflow-hidden">
            <div
              className="h-full transition-all duration-200"
              style={{
                width: `${pressurePct}%`,
                backgroundColor: popped ? '#E55B4D' : pressurePct > 60 ? '#F08A3C' : '#E5A93C',
              }}
            />
          </div>
        </div>

        {/* Balloon Visual */}
        <div className="relative flex flex-col items-center justify-center my-auto h-64">
          {!popped ? (
            <div
              className="transition-transform duration-200 ease-out flex flex-col items-center"
              style={{ transform: `scale(${scale})` }}
            >
              <div
                className={`w-44 h-52 rounded-[50%_50%_48%_48%/54%_54%_46%_46%] flex items-center justify-center border-4 relative shadow-[0_18px_48px_rgba(229,169,60,0.22)] ${
                  pressurePct > 70
                    ? 'bg-gradient-to-br from-[#F4A261] via-[#E55B4D] to-[#9B2C22] border-[#F8C2BA]'
                    : 'bg-gradient-to-br from-[#F7D079] via-[#E5A93C] to-[#9B6A16] border-[#FBE3A6]'
                }`}
              >
                <div className="w-8 h-16 rounded-full bg-white/25 absolute top-6 left-7 -rotate-12" />
                <span className="font-display font-bold text-3xl text-[#11100E] tabular-nums relative z-10">
                  {pumps > 0 ? formatMultiplier(currentMult) : '1.00×'}
                </span>
              </div>
              <div className="w-4 h-3 bg-[#B88022] -mt-1 clip-path" />
              <div className="w-0.5 h-10 bg-[#5C5449]" />
            </div>
          ) : (
            <div className="flex flex-col items-center animate-aurum-pop">
              <div className="font-display font-bold text-6xl text-[#E55B4D]">POP!</div>
              <div className="text-sm text-[#A39A8C] mt-2">Burst on pump {pumps}</div>
            </div>
          )}
        </div>

        {/* Next multiplier strip */}
        <div className="flex items-center gap-2 overflow-x-auto max-w-full pb-1">
          {Array.from({ length: Math.min(8, cfg.maxPumps) }, (_, i) => {
            const pNum = Math.max(1, pumps - 2) + i;
            if (pNum > cfg.maxPumps) return null;
            const m = calcPumpMultiplier(curDiff, pNum);
            const passed = pNum <= pumps && !popped;
            return (
              <div
                key={pNum}
                className={`px-3 py-1.5 rounded-lg border text-xs font-mono tabular-nums shrink-0 ${
                  passed
                    ? 'bg-[#2EC486]/15 border-[#2EC486]/50 text-[#2EC486]'
                    : pNum === pumps + 1 && active
                    ? 'bg-[#E5A93C]/20 border-[#E5A93C] text-[#E5A93C]'
                    : 'bg-[#1A1815] border-[#2B2722] text-[#8F877B]'
                }`}
              >
                {formatMultiplier(m)}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
