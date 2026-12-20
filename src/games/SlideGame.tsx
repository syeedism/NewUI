import { useState } from 'react';
import type { GameComponentProps } from '../types/gameProps';
import { calcLimboWinChance, rollLimbo } from '../engine/math';
import { BetPanel, FieldLabel } from '../components/BetPanel';
import { sound } from '../utils/audio';

const TILE_W = 104;
const LAND_IDX = 26;

export function SlideGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [target, setTarget] = useState(2.0);
  const [sliding, setSliding] = useState(false);
  const [offsetX, setOffsetX] = useState(0);
  const [strip, setStrip] = useState<number[]>(() =>
    Array.from({ length: 34 }, (_, i) => [1.24, 2.85, 1.07, 4.12, 1.66, 9.4, 1.48][i % 7])
  );
  const [lastOutcome, setLastOutcome] = useState<{ val: number; won: boolean } | null>(null);
  const [history, setHistory] = useState<number[]>([3.4, 1.15, 2.08, 7.62, 1.54]);

  const handleSlide = () => {
    if (sliding || betAmount <= 0 || betAmount > balance || target < 1.01) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    const rolled = rollLimbo(seeds.serverSeed, seeds.clientSeed, seeds.nonce);
    const won = rolled >= target;

    const newStrip = Array.from({ length: 34 }, (_, i) => {
      if (i === LAND_IDX) return rolled;
      const r = Math.random();
      return Math.min(500, Math.max(1.0, Math.floor((0.99 / Math.max(0.01, 1 - r)) * 100) / 100));
    });
    setStrip(newStrip);
    setSliding(false);
    setOffsetX(0);
    setLastOutcome(null);
    sound.click();

    requestAnimationFrame(() => {
      setSliding(true);
      const jitter = (Math.random() - 0.5) * 44;
      setOffsetX(LAND_IDX * TILE_W + TILE_W / 2 + jitter);
    });

    setTimeout(() => {
      setSliding(false);
      setLastOutcome({ val: rolled, won });
      setHistory((prev) => [rolled, ...prev.slice(0, 10)]);
      if (won) sound.win();
      else sound.lose();
      const payout = won ? Math.round(betAmount * target * 100) / 100 : 0;
      settleBet({
        game: 'slide',
        betAmount,
        payout,
        multiplier: won ? target : 0,
        won,
        summary: `Slid to ${rolled.toFixed(2)}× (target ${target.toFixed(2)}×)`,
        nonce: seeds.nonce,
        clientSeed: seeds.clientSeed,
        serverSeedHash: seeds.serverSeedHash,
      });
    }, 2200);
  };

  return (
    <div className="flex flex-col-reverse flex-1 min-h-[540px] rounded-xl overflow-hidden border border-[#2B2722] bg-[#14120F]">
      <BetPanel
        balance={balance}
        betAmount={betAmount}
        onBetAmountChange={setBetAmount}
        disabled={sliding}
        primaryLabel={sliding ? 'Sliding...' : 'Spin Slide'}
        onPrimaryClick={handleSlide}
        primaryDisabled={sliding || betAmount <= 0 || betAmount > balance}
        profitPreview={betAmount * (target - 1)}
        footerNote="99.0% RTP · Watch the multiplier tape scroll to rest under the brass needle."
      >
        <div>
          <FieldLabel label="Target Multiplier" right={`${calcLimboWinChance(target).toFixed(2)}% chance`} />
          <input
            type="number"
            min={1.01}
            step={0.1}
            disabled={sliding}
            value={target}
            onChange={(e) => setTarget(Math.max(1.01, parseFloat(e.target.value) || 2))}
            className="w-full rounded-lg bg-[#12100E] border border-[#302C26] px-3 py-2 text-sm font-mono font-semibold text-[#F4F0E8] outline-none focus:border-[#E5A93C]"
          />
        </div>
      </BetPanel>

      <div className="flex-1 flex flex-col justify-between p-5 sm:p-8 gap-6 min-w-0">
        <div className="flex items-center justify-end gap-1.5 overflow-x-auto">
          {history.map((h, i) => (
            <span
              key={i}
              className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold tabular-nums shrink-0 ${
                h >= 2 ? 'bg-[#2EC486]/15 text-[#2EC486]' : 'bg-[#24211D] text-[#8F877B]'
              }`}
            >
              {h.toFixed(2)}×
            </span>
          ))}
        </div>

        {/* Tape Viewport */}
        <div className="my-auto flex flex-col gap-6">
          <div className="relative h-44 rounded-xl bg-[#11100E] border border-[#2B2722] overflow-hidden flex items-center">
            {/* Center needle */}
            <div className="absolute left-1/2 -translate-x-1/2 top-0 bottom-0 w-0.5 bg-[#E5A93C] z-20 pointer-events-none" />
            <div className="absolute left-1/2 -translate-x-1/2 top-0 w-0 h-0 border-l-[7px] border-r-[7px] border-t-[10px] border-l-transparent border-r-transparent border-t-[#E5A93C] z-20" />

            <div
              className="flex items-center h-full will-change-transform"
              style={{
                paddingLeft: '50%',
                transform: `translateX(-${offsetX}px)`,
                transition: sliding ? 'transform 2.15s cubic-bezier(0.12, 0.85, 0.18, 1)' : 'none',
              }}
            >
              {strip.map((val, idx) => {
                const isWinner = val >= target;
                return (
                  <div
                    key={idx}
                    className="shrink-0 px-1.5"
                    style={{ width: TILE_W }}
                  >
                    <div
                      className={`h-28 rounded-xl border flex flex-col items-center justify-center ${
                        isWinner
                          ? 'bg-[#1D2B24] border-[#2EC486]/50 text-[#2EC486]'
                          : 'bg-[#1D1B17] border-[#302C26] text-[#D5CEC2]'
                      }`}
                    >
                      <span className="font-mono font-bold text-base tabular-nums">
                        {val >= 100 ? `${val.toFixed(0)}×` : `${val.toFixed(2)}×`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="text-center">
            <div
              className={`font-display font-bold text-4xl tabular-nums ${
                lastOutcome ? (lastOutcome.won ? 'text-[#2EC486]' : 'text-[#E55B4D]') : 'text-[#F4F0E8]'
              }`}
            >
              {lastOutcome ? `${lastOutcome.val.toFixed(2)}×` : `${target.toFixed(2)}×`}
            </div>
            <div className="text-xs text-[#8F877B] mt-1">
              {lastOutcome
                ? lastOutcome.won
                  ? `Won ${target.toFixed(2)}×`
                  : 'Below target multiplier'
                : 'Target marker'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
