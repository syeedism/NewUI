import { useState } from 'react';
import { Gem } from 'lucide-react';
import type { GameComponentProps } from '../types/gameProps';
import {
  drawKenoNumbers,
  formatMoney,
  getKenoMultipliers,
  type KenoRisk,
} from '../engine/math';
import { BetPanel, FieldLabel, SegmentedControl } from '../components/BetPanel';
import { sound } from '../utils/audio';

export function KenoGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [risk, setRisk] = useState<KenoRisk>('classic');
  const [picks, setPicks] = useState<number[]>([3, 7, 14, 22, 31]);
  const [drawn, setDrawn] = useState<number[]>([]);
  const [drawing, setDrawing] = useState(false);

  const toggleNumber = (n: number) => {
    if (drawing) return;
    setDrawn([]);
    setPicks((prev) => {
      if (prev.includes(n)) return prev.filter((x) => x !== n);
      if (prev.length >= 10) return prev;
      sound.tick(1 + prev.length * 0.05);
      return [...prev, n];
    });
  };

  const autoPick = () => {
    if (drawing) return;
    setDrawn([]);
    const pool = Array.from({ length: 40 }, (_, i) => i + 1);
    const count = picks.length > 0 ? picks.length : 6;
    const chosen: number[] = [];
    for (let i = 0; i < count; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      chosen.push(pool.splice(idx, 1)[0]);
    }
    setPicks(chosen);
    sound.click();
  };

  const handlePlay = () => {
    if (drawing || picks.length === 0 || betAmount <= 0 || betAmount > balance) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    const targetDraw = drawKenoNumbers(seeds.serverSeed, seeds.clientSeed, seeds.nonce);
    setDrawing(true);
    setDrawn([]);

    targetDraw.forEach((num, idx) => {
      setTimeout(() => {
        setDrawn((prev) => [...prev, num]);
        const isHit = picks.includes(num);
        if (isHit) sound.gem(idx % 7 + 1);
        else sound.tick(0.75);

        if (idx === targetDraw.length - 1) {
          const hits = targetDraw.filter((x) => picks.includes(x)).length;
          const multTable = getKenoMultipliers(risk, picks.length);
          const mult = multTable[hits] ?? 0;
          const payout = Math.round(betAmount * mult * 100) / 100;
          setDrawing(false);
          if (mult >= 1.5) sound.win();
          else if (mult === 0) sound.lose();
          settleBet({
            game: 'keno',
            betAmount,
            payout,
            multiplier: mult,
            won: mult >= 1,
            summary: `${hits}/${picks.length} hits (${risk} risk)`,
            nonce: seeds.nonce,
            clientSeed: seeds.clientSeed,
            serverSeedHash: seeds.serverSeedHash,
          });
        }
      }, idx * 80);
    });
  };

  const hitsCount = drawn.filter((x) => picks.includes(x)).length;
  const multTable = picks.length > 0 ? getKenoMultipliers(risk, picks.length) : [];
  const lastMult = drawn.length === 10 && picks.length > 0 ? multTable[hitsCount] ?? 0 : 0;

  return (
    <div className="flex flex-col-reverse flex-1 min-h-[540px] rounded-xl overflow-hidden border border-[#2B2722] bg-[#14120F]">
      <BetPanel
        balance={balance}
        betAmount={betAmount}
        onBetAmountChange={setBetAmount}
        disabled={drawing}
        primaryLabel={drawing ? 'Drawing...' : 'Draw Numbers'}
        onPrimaryClick={handlePlay}
        primaryDisabled={drawing || picks.length === 0 || betAmount <= 0 || betAmount > balance}
        secondaryAction={{ label: 'Auto Pick', onClick: autoPick, disabled: drawing }}
        footerNote="99.0% RTP · Select 1–10 tiles. Ten unique numbers are drawn provably fairly."
      >
        <div>
          <FieldLabel label="Risk" />
          <SegmentedControl
            disabled={drawing}
            value={risk}
            onChange={(v) => setRisk(v)}
            options={[
              { value: 'low', label: 'Low' },
              { value: 'classic', label: 'Classic' },
              { value: 'medium', label: 'Med' },
              { value: 'high', label: 'High' },
            ]}
          />
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#A39A8C]">Selected ({picks.length}/10)</span>
          <button
            type="button"
            disabled={drawing}
            onClick={() => {
              setPicks([]);
              setDrawn([]);
            }}
            className="text-[#E5A93C] hover:underline cursor-pointer disabled:opacity-40"
          >
            Clear
          </button>
        </div>
      </BetPanel>

      <div className="flex-1 flex flex-col justify-center p-5 sm:p-7 gap-5 min-w-0">
        <div className="grid grid-cols-8 gap-2 sm:gap-2.5 max-w-xl w-full mx-auto">
          {Array.from({ length: 40 }, (_, i) => {
            const num = i + 1;
            const isPicked = picks.includes(num);
            const isDrawn = drawn.includes(num);
            const isHit = isPicked && isDrawn;

            return (
              <button
                key={num}
                type="button"
                disabled={drawing}
                onClick={() => toggleNumber(num)}
                className={`aspect-square rounded-lg font-mono font-semibold text-sm sm:text-base tabular-nums flex items-center justify-center relative border transition-all cursor-pointer ${
                  isHit
                    ? 'bg-[#2EC486] border-[#6DE7B2] text-[#0E1612] scale-[1.04] animate-aurum-pop'
                    : isPicked
                    ? 'bg-[#E5A93C] border-[#F4C364] text-[#11100E]'
                    : isDrawn
                    ? 'bg-[#1D1816] border-[#E55B4D]/60 text-[#E55B4D]'
                    : 'bg-[#23201C] hover:bg-[#2E2A25] border-[#302C26] text-[#D5CEC2]'
                }`}
              >
                {isHit ? <Gem className="w-4 h-4 sm:w-5 sm:h-5" /> : num}
              </button>
            );
          })}
        </div>

        {/* Payout row */}
        {picks.length > 0 && (
          <div className="flex items-stretch gap-1.5 overflow-x-auto max-w-xl w-full mx-auto pb-1">
            {multTable.map((m, h) => {
              const active = drawn.length === 10 && h === hitsCount;
              return (
                <div
                  key={h}
                  className={`flex-1 min-w-[46px] rounded-lg border px-1.5 py-2 text-center transition-colors ${
                    active
                      ? 'bg-[#2EC486]/20 border-[#2EC486] text-[#2EC486]'
                      : 'bg-[#1A1815] border-[#2B2722] text-[#D5CEC2]'
                  }`}
                >
                  <div className="text-[11px] font-mono font-bold tabular-nums">{m}×</div>
                  <div className="text-[10px] text-[#8F877B] tabular-nums">{h} hit</div>
                </div>
              );
            })}
          </div>
        )}

        {drawn.length === 10 && (
          <div className="text-center text-xs text-[#A39A8C]">
            {hitsCount} hits · {lastMult > 0 ? `Paid ${formatMoney(betAmount * lastMult)} (${lastMult}×)` : 'No payout this draw'}
          </div>
        )}
      </div>
    </div>
  );
}
