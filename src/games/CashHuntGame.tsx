import { useState } from 'react';
import { Crosshair } from 'lucide-react';
import type { GameComponentProps } from '../types/gameProps';
import { CASH_HUNT_EXACT_25, generateCashHuntBoard } from '../engine/mathExtended';
import { BetPanel } from '../components/BetPanel';
import { sound } from '../utils/audio';

export function CashHuntGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [phase, setPhase] = useState<'preview' | 'aim' | 'done'>('preview');
  const [board, setBoard] = useState<number[]>(CASH_HUNT_EXACT_25);
  const [picked, setPicked] = useState<number | null>(null);
  const [roundMeta, setRoundMeta] = useState<{
    amount: number;
    nonce: number;
    clientSeed: string;
    serverSeedHash: string;
  } | null>(null);

  const startShuffle = () => {
    if (phase === 'aim' || betAmount <= 0 || betAmount > balance) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    setBoard(generateCashHuntBoard(seeds.serverSeed, seeds.clientSeed, seeds.nonce));
    setPicked(null);
    setPhase('aim');
    setRoundMeta({
      amount: betAmount,
      nonce: seeds.nonce,
      clientSeed: seeds.clientSeed,
      serverSeedHash: seeds.serverSeedHash,
    });
    sound.click();
  };

  const fireAt = (idx: number) => {
    if (phase !== 'aim' || !roundMeta) return;
    const mult = board[idx];
    setPicked(idx);
    setPhase('done');
    if (mult >= 1.5) sound.bigWin();
    else if (mult >= 1) sound.win();
    else sound.lose();
    const payout = Math.round(roundMeta.amount * mult * 100) / 100;
    settleBet({
      game: 'cashhunt',
      betAmount: roundMeta.amount,
      payout,
      multiplier: mult,
      won: mult >= 1,
      summary: `Shot target #${idx + 1} (${mult}×)`,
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
        disabled={phase === 'aim'}
        primaryLabel={phase === 'aim' ? 'Pick a Target' : 'Shuffle & Arm'}
        primaryVariant={phase === 'aim' ? 'muted' : 'gold'}
        onPrimaryClick={startShuffle}
        primaryDisabled={phase === 'aim' || betAmount <= 0 || betAmount > balance}
        profitPreview={betAmount * (5.8 - 1)}
        footerNote="99.0% RTP · All 25 multipliers (0.1×–5.8×) shuffle behind brass targets. Fire at one to reveal."
      />

      <div className="flex-1 flex flex-col items-center justify-center p-5 sm:p-8 gap-5 min-w-0">
        <div className="grid grid-cols-5 gap-2.5 sm:gap-3 w-full max-w-[440px]">
          {board.map((val, idx) => {
            const isPicked = picked === idx;
            const showVal = phase !== 'aim';
            return (
              <button
                key={idx}
                type="button"
                disabled={phase !== 'aim'}
                onClick={() => fireAt(idx)}
                className={`aspect-square rounded-xl border flex items-center justify-center font-mono font-bold text-sm tabular-nums transition-all ${
                  isPicked
                    ? 'bg-[#E5A93C] border-[#FBE3A6] text-[#11100E] scale-[1.06] animate-aurum-pop'
                    : showVal
                    ? val >= 2
                      ? 'bg-[#1D2B24] border-[#2EC486]/40 text-[#2EC486] opacity-80'
                      : 'bg-[#1D1B17] border-[#2B2722] text-[#A39A8C] opacity-75'
                    : 'bg-[#25211C] hover:bg-[#322C24] border-[#3D372E] hover:border-[#E5A93C] text-[#E5A93C] cursor-crosshair'
                }`}
              >
                {showVal ? `${val}×` : <Crosshair className="w-5 h-5 opacity-70" />}
              </button>
            );
          })}
        </div>
        <div className="text-xs text-[#8F877B]">
          {phase === 'aim'
            ? 'Select any brass target to reveal its hidden multiplier'
            : phase === 'done' && picked !== null
            ? `Hit ${board[picked]}× on target #${picked + 1}`
            : 'All 25 values shown before shuffling'}
        </div>
      </div>
    </div>
  );
}
