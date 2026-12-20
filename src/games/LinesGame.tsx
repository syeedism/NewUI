import { useState } from 'react';
import type { GameComponentProps } from '../types/gameProps';
import { LINES_PAYOUTS, rollLinesOutcome } from '../engine/mathExtended';
import { BetPanel, FieldLabel, SegmentedControl } from '../components/BetPanel';
import { sound } from '../utils/audio';

export function LinesGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [risk, setRisk] = useState<'low' | 'medium' | 'high'>('medium');
  const [bars, setBars] = useState<[number, number, number]>([3, 4, 2]);
  const [lastMult, setLastMult] = useState<number | null>(null);
  const [rolling, setRolling] = useState(false);

  const table = LINES_PAYOUTS[risk];

  const handlePlay = () => {
    if (rolling || betAmount <= 0 || betAmount > balance) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    const res = rollLinesOutcome(risk, seeds.serverSeed, seeds.clientSeed, seeds.nonce);
    setRolling(true);
    sound.click();

    setTimeout(() => {
      setBars(res.bars);
      setLastMult(res.avgMultiplier);
      setRolling(false);
      if (res.avgMultiplier >= 1.2) sound.win();
      else if (res.avgMultiplier < 0.5) sound.lose();
      const payout = Math.round(betAmount * res.avgMultiplier * 100) / 100;
      settleBet({
        game: 'lines',
        betAmount,
        payout,
        multiplier: res.avgMultiplier,
        won: res.avgMultiplier >= 1,
        summary: `Bars [${res.multipliers.map((m) => `${m}×`).join(' / ')}] → ${res.avgMultiplier}×`,
        nonce: seeds.nonce,
        clientSeed: seeds.clientSeed,
        serverSeedHash: seeds.serverSeedHash,
      });
    }, 240);
  };

  return (
    <div className="flex flex-col-reverse flex-1 min-h-[540px] rounded-xl overflow-hidden border border-[#2B2722] bg-[#14120F]">
      <BetPanel
        balance={balance}
        betAmount={betAmount}
        onBetAmountChange={setBetAmount}
        disabled={rolling}
        primaryLabel={rolling ? 'Locking Lines...' : 'Play Lines'}
        onPrimaryClick={handlePlay}
        primaryDisabled={rolling || betAmount <= 0 || betAmount > balance}
        profitPreview={betAmount * (Math.max(...table) - 1)}
        footerNote="99.0% RTP · Three harmonic sliders lock onto multiplier zones; payout equals the trio average."
      >
        <div>
          <FieldLabel label="Volatility" />
          <SegmentedControl
            disabled={rolling}
            value={risk}
            onChange={(v) => setRisk(v)}
            options={[
              { value: 'low', label: 'Low' },
              { value: 'medium', label: 'Medium' },
              { value: 'high', label: 'High' },
            ]}
          />
        </div>
      </BetPanel>

      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 gap-8 min-w-0">
        <div className="flex items-end justify-center gap-10 sm:gap-16 h-64">
          {bars.map((idx, b) => {
            const m = table[idx];
            const pct = ((idx + 0.5) / table.length) * 100;
            return (
              <div key={b} className="flex flex-col items-center gap-3 h-full">
                <div className="w-6 flex-1 rounded-full bg-[#24211D] border border-[#353029] relative overflow-hidden">
                  <div
                    className="absolute bottom-0 left-0 right-0 rounded-full transition-all duration-300 ease-out"
                    style={{
                      height: `${pct}%`,
                      backgroundColor: m >= 1.5 ? '#2EC486' : m >= 1 ? '#E5A93C' : '#6B6358',
                    }}
                  />
                </div>
                <span className="font-mono font-bold text-sm text-[#F4F0E8] tabular-nums">{m}×</span>
              </div>
            );
          })}
        </div>

        <div className="text-center">
          <div
            className={`font-display font-bold text-4xl tabular-nums ${
              lastMult === null ? 'text-[#F4F0E8]' : lastMult >= 1 ? 'text-[#2EC486]' : 'text-[#8F877B]'
            }`}
          >
            {lastMult !== null ? `${lastMult.toFixed(2)}×` : '—'}
          </div>
          <div className="text-xs text-[#8F877B] mt-1">Average Trio Multiplier</div>
        </div>
      </div>
    </div>
  );
}
