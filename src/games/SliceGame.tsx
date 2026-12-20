import { useState } from 'react';
import { Scissors, Bomb } from 'lucide-react';
import type { GameComponentProps } from '../types/gameProps';
import { formatMoney, formatMultiplier } from '../engine/math';
import { calcSliceMultiplier, generateSliceBombs } from '../engine/mathExtended';
import { BetPanel, FieldLabel, SegmentedControl } from '../components/BetPanel';
import { sound } from '../utils/audio';

const TOTAL_ORBS = 12;

export function SliceGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [bombCount, setBombCount] = useState(3);
  const [active, setActive] = useState(false);
  const [bombs, setBombs] = useState<number[]>([]);
  const [sliced, setSliced] = useState<number[]>([]);
  const [hitBomb, setHitBomb] = useState<number | null>(null);
  const [roundMeta, setRoundMeta] = useState<{
    amount: number;
    bombs: number;
    nonce: number;
    clientSeed: string;
    serverSeedHash: string;
  } | null>(null);

  const curBombs = roundMeta ? roundMeta.bombs : bombCount;
  const safeSliced = sliced.filter((i) => !bombs.includes(i)).length;
  const currentMult = calcSliceMultiplier(curBombs, TOTAL_ORBS, safeSliced);
  const nextMult = calcSliceMultiplier(curBombs, TOTAL_ORBS, Math.min(TOTAL_ORBS - curBombs, safeSliced + 1));

  const startRound = () => {
    if (active || betAmount <= 0 || betAmount > balance) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    setBombs(generateSliceBombs(bombCount, TOTAL_ORBS, seeds.serverSeed, seeds.clientSeed, seeds.nonce));
    setSliced([]);
    setHitBomb(null);
    setActive(true);
    setRoundMeta({
      amount: betAmount,
      bombs: bombCount,
      nonce: seeds.nonce,
      clientSeed: seeds.clientSeed,
      serverSeedHash: seeds.serverSeedHash,
    });
    sound.click();
  };

  const sliceOrb = (idx: number) => {
    if (!active || !roundMeta || sliced.includes(idx)) return;
    const next = [...sliced, idx];
    setSliced(next);

    if (bombs.includes(idx)) {
      setHitBomb(idx);
      setActive(false);
      sound.crash();
      settleBet({
        game: 'slice',
        betAmount: roundMeta.amount,
        payout: 0,
        multiplier: 0,
        won: false,
        summary: `Sliced bomb after ${safeSliced} orbs`,
        nonce: roundMeta.nonce,
        clientSeed: roundMeta.clientSeed,
        serverSeedHash: roundMeta.serverSeedHash,
      });
      return;
    }

    const ns = safeSliced + 1;
    sound.gem(Math.min(7, ns));
    if (ns >= TOTAL_ORBS - roundMeta.bombs) {
      const m = calcSliceMultiplier(roundMeta.bombs, TOTAL_ORBS, ns);
      const payout = Math.round(roundMeta.amount * m * 100) / 100;
      setActive(false);
      sound.bigWin();
      settleBet({
        game: 'slice',
        betAmount: roundMeta.amount,
        payout,
        multiplier: m,
        won: true,
        summary: `Sliced all ${ns} safe orbs (${formatMultiplier(m)})`,
        nonce: roundMeta.nonce,
        clientSeed: roundMeta.clientSeed,
        serverSeedHash: roundMeta.serverSeedHash,
      });
    }
  };

  const cashout = () => {
    if (!active || !roundMeta || safeSliced === 0) return;
    const payout = Math.round(roundMeta.amount * currentMult * 100) / 100;
    setActive(false);
    sound.cashout();
    settleBet({
      game: 'slice',
      betAmount: roundMeta.amount,
      payout,
      multiplier: currentMult,
      won: true,
      summary: `Cashed ${safeSliced} orbs at ${formatMultiplier(currentMult)}`,
      nonce: roundMeta.nonce,
      clientSeed: roundMeta.clientSeed,
      serverSeedHash: roundMeta.serverSeedHash,
    });
  };

  const ended = !active && sliced.length > 0;

  return (
    <div className="flex flex-col-reverse flex-1 min-h-[540px] rounded-xl overflow-hidden border border-[#2B2722] bg-[#14120F]">
      <BetPanel
        balance={balance}
        betAmount={betAmount}
        onBetAmountChange={setBetAmount}
        disabled={active}
        primaryLabel={
          active
            ? safeSliced > 0
              ? `Cashout ${formatMoney(roundMeta!.amount * currentMult)}`
              : 'Slice an Orb'
            : 'Start Slice'
        }
        primaryVariant={active && safeSliced > 0 ? 'jade' : active ? 'muted' : 'gold'}
        onPrimaryClick={active ? cashout : startRound}
        primaryDisabled={active ? safeSliced === 0 : betAmount <= 0 || betAmount > balance}
        profitPreview={active ? roundMeta!.amount * Math.max(0, currentMult - 1) : betAmount * (nextMult - 1)}
        footerNote="99.0% RTP · Cleave 12 floating gold-core orbs while dodging cracked bombs."
      >
        <div>
          <FieldLabel label="Hidden Bombs" right={`${TOTAL_ORBS - bombCount} safe`} />
          <SegmentedControl
            disabled={active}
            value={bombCount}
            onChange={(v) => setBombCount(v)}
            options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: String(n) }))}
          />
        </div>
      </BetPanel>

      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 gap-6 min-w-0">
        <div className="grid grid-cols-4 gap-4 sm:gap-5 w-full max-w-[460px]">
          {Array.from({ length: TOTAL_ORBS }, (_, idx) => {
            const isCut = sliced.includes(idx);
            const isBomb = bombs.includes(idx);
            const revealEnd = ended && !isCut;

            return (
              <button
                key={idx}
                type="button"
                disabled={!active || isCut}
                onClick={() => sliceOrb(idx)}
                className={`aspect-square rounded-full border-2 flex items-center justify-center relative transition-all ${
                  isCut && !isBomb
                    ? 'bg-[#1D2B24] border-[#2EC486] scale-95 animate-aurum-pop'
                    : isCut && isBomb
                    ? 'bg-[#361B18] border-[#E55B4D] animate-aurum-shake'
                    : revealEnd
                    ? 'bg-[#191714] border-[#26221D] opacity-50'
                    : active
                    ? 'bg-gradient-to-br from-[#F4C364] via-[#E5A93C] to-[#8C5F15] border-[#FBE3A6] hover:scale-105 cursor-pointer shadow-lg'
                    : 'bg-[#24211D] border-[#353029]'
                }`}
              >
                {isCut && !isBomb && <Scissors className="w-6 h-6 text-[#2EC486]" />}
                {((isCut && isBomb) || (revealEnd && isBomb)) && (
                  <Bomb className={`w-7 h-7 ${hitBomb === idx ? 'text-[#E55B4D]' : 'text-[#8C5B55]'}`} />
                )}
              </button>
            );
          })}
        </div>
        <div className="text-xs text-[#8F877B]">
          {active ? `Current ${formatMultiplier(currentMult)} · Next orb ${formatMultiplier(nextMult)}` : 'Press Start Slice to arm the 12 orbs'}
        </div>
      </div>
    </div>
  );
}
