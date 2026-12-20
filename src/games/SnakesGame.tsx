import { useState } from 'react';
import { Skull } from 'lucide-react';
import type { GameComponentProps } from '../types/gameProps';
import { formatMoney, formatMultiplier } from '../engine/math';
import {
  SNAKES_CONFIG,
  type ArcadeDifficulty,
  rollTwoDice,
} from '../engine/mathExtended';
import { BetPanel, FieldLabel, SegmentedControl } from '../components/BetPanel';
import { sound } from '../utils/audio';

// Map 12 tiles around a 4x4 perimeter loop (clockwise)
const LOOP_COORDS = [
  [0, 0], [0, 1], [0, 2], [0, 3],
  [1, 3], [2, 3], [3, 3], [3, 2],
  [3, 1], [3, 0], [2, 0], [1, 0],
];

export function SnakesGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [difficulty, setDifficulty] = useState<ArcadeDifficulty>('medium');
  const [active, setActive] = useState(false);
  const [pos, setPos] = useState(0);
  const [dice, setDice] = useState<[number, number]>([1, 1]);
  const [mult, setMult] = useState(1);
  const [busted, setBusted] = useState(false);
  const [rolls, setRolls] = useState(0);
  const [roundMeta, setRoundMeta] = useState<{
    amount: number;
    diff: ArcadeDifficulty;
    serverSeed: string;
    serverSeedHash: string;
    clientSeed: string;
    nonce: number;
  } | null>(null);

  const curDiff = roundMeta ? roundMeta.diff : difficulty;
  const cfg = SNAKES_CONFIG[curDiff];

  const startRound = () => {
    if (active || betAmount <= 0 || betAmount > balance) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    setRoundMeta({ amount: betAmount, diff: difficulty, ...seeds });
    setPos(0);
    setMult(1);
    setRolls(0);
    setBusted(false);
    setActive(true);
    sound.click();
  };

  const rollDiceStep = () => {
    if (!active || !roundMeta) return;
    const [d1, d2] = rollTwoDice(roundMeta.serverSeed, roundMeta.clientSeed, roundMeta.nonce, rolls);
    setDice([d1, d2]);
    setRolls((r) => r + 1);
    const nextPos = (pos + d1 + d2) % 12;
    setPos(nextPos);
    sound.tick(1.1);

    if (cfg.snakes.includes(nextPos)) {
      setBusted(true);
      setActive(false);
      setMult(0);
      sound.crash();
      settleBet({
        game: 'snakes',
        betAmount: roundMeta.amount,
        payout: 0,
        multiplier: 0,
        won: false,
        summary: `Hit snake on tile ${nextPos} (rolled ${d1 + d2})`,
        nonce: roundMeta.nonce,
        clientSeed: roundMeta.clientSeed,
        serverSeedHash: roundMeta.serverSeedHash,
      });
      return;
    }

    const tileMult = cfg.multipliers[nextPos] ?? 1.0;
    const nextTotal = Math.round(mult * tileMult * 100) / 100;
    setMult(nextTotal);
    sound.gem(Math.min(7, rolls + 1));
  };

  const cashout = () => {
    if (!active || !roundMeta || rolls === 0) return;
    const payout = Math.round(roundMeta.amount * mult * 100) / 100;
    setActive(false);
    sound.cashout();
    settleBet({
      game: 'snakes',
      betAmount: roundMeta.amount,
      payout,
      multiplier: mult,
      won: true,
      summary: `Cashed ${rolls} rolls at ${formatMultiplier(mult)}`,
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
            ? rolls > 0
              ? `Cashout ${formatMoney(roundMeta!.amount * mult)}`
              : 'Roll Dice'
            : 'Start Snakes'
        }
        primaryVariant={active && rolls > 0 ? 'jade' : 'gold'}
        onPrimaryClick={active ? (rolls > 0 ? cashout : rollDiceStep) : startRound}
        primaryDisabled={!active && (betAmount <= 0 || betAmount > balance)}
        secondaryAction={active ? { label: 'Roll Twin Dice', onClick: rollDiceStep } : undefined}
        footerNote="99.0% RTP · Roll 2D6 clockwise around the 12-tile loop. Dodge snakes to compound multipliers."
      >
        <div>
          <FieldLabel label="Difficulty" right={`${cfg.snakes.length} snakes`} />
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

      <div className="flex-1 flex items-center justify-center p-5 sm:p-8 min-w-0">
        <div className="grid grid-cols-4 grid-rows-4 gap-2.5 w-full max-w-[420px] aspect-square relative">
          {/* Center Dice Display */}
          <div className="col-start-2 col-span-2 row-start-2 row-span-2 rounded-xl bg-[#1A1815] border border-[#2B2722] flex flex-col items-center justify-center gap-3 p-4">
            <div className="flex items-center gap-3">
              {dice.map((d, i) => (
                <div
                  key={i}
                  className="w-14 h-14 rounded-xl bg-[#F4F0E8] text-[#11100E] font-display font-bold text-2xl flex items-center justify-center shadow-lg"
                >
                  {d}
                </div>
              ))}
            </div>
            <div
              className={`font-mono font-bold text-xl tabular-nums ${
                busted ? 'text-[#E55B4D]' : 'text-[#E5A93C]'
              }`}
            >
              {busted ? 'SNAKE!' : formatMultiplier(mult)}
            </div>
            <span className="text-[11px] text-[#8F877B]">Total roll: {dice[0] + dice[1]}</span>
          </div>

          {/* 12 Perimeter Tiles */}
          {LOOP_COORDS.map(([r, c], idx) => {
            const isSnake = cfg.snakes.includes(idx);
            const isStart = idx === 0;
            const isHere = pos === idx;
            const tMult = cfg.multipliers[idx];

            return (
              <div
                key={idx}
                style={{ gridRowStart: r + 1, gridColumnStart: c + 1 }}
                className={`rounded-xl border flex flex-col items-center justify-center p-1 relative transition-all ${
                  isHere && busted
                    ? 'bg-[#361B18] border-[#E55B4D] animate-aurum-shake'
                    : isHere
                    ? 'bg-[#E5A93C]/20 border-[#E5A93C] scale-[1.03]'
                    : isSnake
                    ? 'bg-[#2A1917] border-[#4A2622]'
                    : isStart
                    ? 'bg-[#1F1C18] border-[#433D34]'
                    : 'bg-[#1D1B17] border-[#2B2722]'
                }`}
              >
                {isSnake ? (
                  <Skull className="w-5 h-5 text-[#E55B4D]" />
                ) : isStart ? (
                  <span className="font-display font-bold text-xs text-[#E5A93C]">START</span>
                ) : (
                  <span className="font-mono font-semibold text-xs text-[#2EC486] tabular-nums">
                    {tMult}×
                  </span>
                )}
                {isHere && !busted && (
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E5A93C] absolute top-1.5 right-1.5" />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
