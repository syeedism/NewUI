import { useState } from 'react';
import { Crown, Bomb } from 'lucide-react';
import type { GameComponentProps } from '../types/gameProps';
import { formatMoney, formatMultiplier } from '../engine/math';
import { calcMolesMultiplier, generateMoleTraps } from '../engine/mathExtended';
import { BetPanel, FieldLabel, SegmentedControl } from '../components/BetPanel';
import { sound } from '../utils/audio';

export function MolesGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [trapsCount, setTrapsCount] = useState(2);
  const [active, setActive] = useState(false);
  const [traps, setTraps] = useState<number[]>([]);
  const [opened, setOpened] = useState<number[]>([]);
  const [hitTrap, setHitTrap] = useState<number | null>(null);
  const [roundMeta, setRoundMeta] = useState<{
    amount: number;
    traps: number;
    nonce: number;
    clientSeed: string;
    serverSeedHash: string;
  } | null>(null);

  const curTraps = roundMeta ? roundMeta.traps : trapsCount;
  const safeOpened = opened.filter((i) => !traps.includes(i)).length;
  const currentMult = calcMolesMultiplier(curTraps, safeOpened);
  const nextMult = calcMolesMultiplier(curTraps, Math.min(9 - curTraps, safeOpened + 1));

  const startRound = () => {
    if (active || betAmount <= 0 || betAmount > balance) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    setTraps(generateMoleTraps(trapsCount, seeds.serverSeed, seeds.clientSeed, seeds.nonce));
    setOpened([]);
    setHitTrap(null);
    setActive(true);
    setRoundMeta({
      amount: betAmount,
      traps: trapsCount,
      nonce: seeds.nonce,
      clientSeed: seeds.clientSeed,
      serverSeedHash: seeds.serverSeedHash,
    });
    sound.click();
  };

  const whack = (idx: number) => {
    if (!active || !roundMeta || opened.includes(idx)) return;
    const next = [...opened, idx];
    setOpened(next);

    if (traps.includes(idx)) {
      setHitTrap(idx);
      setActive(false);
      sound.crash();
      settleBet({
        game: 'moles',
        betAmount: roundMeta.amount,
        payout: 0,
        multiplier: 0,
        won: false,
        summary: `Trap hatch hit after ${safeOpened} gold`,
        nonce: roundMeta.nonce,
        clientSeed: roundMeta.clientSeed,
        serverSeedHash: roundMeta.serverSeedHash,
      });
      return;
    }

    const ns = safeOpened + 1;
    sound.gem(Math.min(7, ns));
    if (ns >= 9 - roundMeta.traps) {
      const m = calcMolesMultiplier(roundMeta.traps, ns);
      const payout = Math.round(roundMeta.amount * m * 100) / 100;
      setActive(false);
      sound.bigWin();
      settleBet({
        game: 'moles',
        betAmount: roundMeta.amount,
        payout,
        multiplier: m,
        won: true,
        summary: `Cleared all ${ns} gold hatches (${formatMultiplier(m)})`,
        nonce: roundMeta.nonce,
        clientSeed: roundMeta.clientSeed,
        serverSeedHash: roundMeta.serverSeedHash,
      });
    }
  };

  const cashout = () => {
    if (!active || !roundMeta || safeOpened === 0) return;
    const payout = Math.round(roundMeta.amount * currentMult * 100) / 100;
    setActive(false);
    sound.cashout();
    settleBet({
      game: 'moles',
      betAmount: roundMeta.amount,
      payout,
      multiplier: currentMult,
      won: true,
      summary: `Cashed ${safeOpened} hatches at ${formatMultiplier(currentMult)}`,
      nonce: roundMeta.nonce,
      clientSeed: roundMeta.clientSeed,
      serverSeedHash: roundMeta.serverSeedHash,
    });
  };

  const ended = !active && opened.length > 0;

  return (
    <div className="flex flex-col-reverse flex-1 min-h-[540px] rounded-xl overflow-hidden border border-[#2B2722] bg-[#14120F]">
      <BetPanel
        balance={balance}
        betAmount={betAmount}
        onBetAmountChange={setBetAmount}
        disabled={active}
        primaryLabel={
          active
            ? safeOpened > 0
              ? `Cashout ${formatMoney(roundMeta!.amount * currentMult)}`
              : 'Pick a Hatch'
            : 'Start Round'
        }
        primaryVariant={active && safeOpened > 0 ? 'jade' : active ? 'muted' : 'gold'}
        onPrimaryClick={active ? cashout : startRound}
        primaryDisabled={active ? safeOpened === 0 : betAmount <= 0 || betAmount > balance}
        profitPreview={active ? roundMeta!.amount * Math.max(0, currentMult - 1) : betAmount * (nextMult - 1)}
        footerNote="99.0% RTP · Lift 3×3 bronze hatches for sovereign gold while avoiding hidden traps."
      >
        <div>
          <FieldLabel label="Hidden Traps" right={`${9 - trapsCount} safe`} />
          <SegmentedControl
            disabled={active}
            value={trapsCount}
            onChange={(v) => setTrapsCount(v)}
            options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: String(n) }))}
          />
        </div>
      </BetPanel>

      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 gap-6 min-w-0">
        <div className="grid grid-cols-3 gap-4 sm:gap-5 w-full max-w-[380px]">
          {Array.from({ length: 9 }, (_, i) => {
            const isOpen = opened.includes(i);
            const isTrap = traps.includes(i);
            const revealEnd = ended && !isOpen;
            return (
              <button
                key={i}
                type="button"
                disabled={!active || isOpen}
                onClick={() => whack(i)}
                className={`aspect-square rounded-2xl border-2 flex flex-col items-center justify-center relative transition-all ${
                  isOpen && !isTrap
                    ? 'bg-[#1D2B24] border-[#2EC486] animate-aurum-pop'
                    : isOpen && isTrap
                    ? 'bg-[#361B18] border-[#E55B4D] animate-aurum-shake'
                    : revealEnd
                    ? 'bg-[#181613] border-[#26221D] opacity-55'
                    : active
                    ? 'bg-[#25211C] hover:bg-[#302B24] border-[#433D34] cursor-pointer shadow-[0_6px_0_#0D0C0A]'
                    : 'bg-[#1E1B17] border-[#2B2722]'
                }`}
              >
                {((isOpen && !isTrap) || (revealEnd && !isTrap)) && (
                  <Crown className={`w-10 h-10 ${isOpen ? 'text-[#E5A93C]' : 'text-[#786E5C]'}`} />
                )}
                {((isOpen && isTrap) || (revealEnd && isTrap)) && (
                  <Bomb className={`w-10 h-10 ${hitTrap === i ? 'text-[#E55B4D]' : 'text-[#8C5B55]'}`} />
                )}
                {!isOpen && !revealEnd && (
                  <div className="w-12 h-4 rounded-full bg-[#0E0D0B] border border-[#38332C]" />
                )}
              </button>
            );
          })}
        </div>
        <div className="text-xs text-[#8F877B]">
          {active ? `Current ${formatMultiplier(currentMult)} · Next hatch ${formatMultiplier(nextMult)}` : 'Press Start Round to open hatches'}
        </div>
      </div>
    </div>
  );
}
