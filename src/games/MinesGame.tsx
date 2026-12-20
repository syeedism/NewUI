import { useState } from 'react';
import { Bomb, Gem } from 'lucide-react';
import type { GameComponentProps } from '../types/gameProps';
import {
  calcMinesMultiplier,
  formatMoney,
  formatMultiplier,
  generateMinePositions,
} from '../engine/math';
import { BetPanel, FieldLabel } from '../components/BetPanel';
import { sound } from '../utils/audio';

export function MinesGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [mineCount, setMineCount] = useState(3);
  const [active, setActive] = useState(false);
  const [minePositions, setMinePositions] = useState<number[]>([]);
  const [revealed, setRevealed] = useState<number[]>([]);
  const [hitMine, setHitMine] = useState<number | null>(null);
  const [roundMeta, setRoundMeta] = useState<{
    amount: number;
    nonce: number;
    clientSeed: string;
    serverSeedHash: string;
    mines: number;
  } | null>(null);

  const safeFound = revealed.filter((idx) => !minePositions.includes(idx)).length;
  const currentMult = calcMinesMultiplier(roundMeta ? roundMeta.mines : mineCount, safeFound);
  const nextMult = calcMinesMultiplier(roundMeta ? roundMeta.mines : mineCount, safeFound + 1);
  const roundEnded = !active && revealed.length > 0;

  const startRound = () => {
    if (active || betAmount <= 0 || betAmount > balance) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    const mines = generateMinePositions(mineCount, seeds.serverSeed, seeds.clientSeed, seeds.nonce);
    setMinePositions(mines);
    setRevealed([]);
    setHitMine(null);
    setActive(true);
    setRoundMeta({
      amount: betAmount,
      nonce: seeds.nonce,
      clientSeed: seeds.clientSeed,
      serverSeedHash: seeds.serverSeedHash,
      mines: mineCount,
    });
    sound.click();
  };

  const revealTile = (idx: number) => {
    if (!active || !roundMeta || revealed.includes(idx)) return;
    const nextRevealed = [...revealed, idx];
    setRevealed(nextRevealed);

    if (minePositions.includes(idx)) {
      setHitMine(idx);
      setActive(false);
      sound.crash();
      settleBet({
        game: 'mines',
        betAmount: roundMeta.amount,
        payout: 0,
        multiplier: 0,
        won: false,
        summary: `Hit mine after ${safeFound} gems (${roundMeta.mines} mines)`,
        nonce: roundMeta.nonce,
        clientSeed: roundMeta.clientSeed,
        serverSeedHash: roundMeta.serverSeedHash,
      });
      return;
    }

    const newSafe = safeFound + 1;
    sound.gem(newSafe);
    if (newSafe >= 25 - roundMeta.mines) {
      const m = calcMinesMultiplier(roundMeta.mines, newSafe);
      const payout = Math.round(roundMeta.amount * m * 100) / 100;
      setActive(false);
      sound.bigWin();
      settleBet({
        game: 'mines',
        betAmount: roundMeta.amount,
        payout,
        multiplier: m,
        won: true,
        summary: `Cleared all ${newSafe} gems (${roundMeta.mines} mines)`,
        nonce: roundMeta.nonce,
        clientSeed: roundMeta.clientSeed,
        serverSeedHash: roundMeta.serverSeedHash,
      });
    }
  };

  const pickRandom = () => {
    if (!active) return;
    const hidden = Array.from({ length: 25 }, (_, i) => i).filter((i) => !revealed.includes(i));
    if (hidden.length === 0) return;
    revealTile(hidden[Math.floor(Math.random() * hidden.length)]);
  };

  const cashout = () => {
    if (!active || !roundMeta || safeFound === 0) return;
    const payout = Math.round(roundMeta.amount * currentMult * 100) / 100;
    setActive(false);
    sound.cashout();
    settleBet({
      game: 'mines',
      betAmount: roundMeta.amount,
      payout,
      multiplier: currentMult,
      won: true,
      summary: `Cashed ${safeFound} gems at ${formatMultiplier(currentMult)}`,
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
            ? safeFound > 0
              ? `Cashout ${formatMoney(roundMeta!.amount * currentMult)}`
              : 'Pick a Tile'
            : 'Start Round'
        }
        primaryVariant={active && safeFound > 0 ? 'jade' : active ? 'muted' : 'gold'}
        onPrimaryClick={active ? cashout : startRound}
        primaryDisabled={active ? safeFound === 0 : betAmount <= 0 || betAmount > balance}
        secondaryAction={
          active
            ? { label: 'Pick Random Tile', onClick: pickRandom }
            : undefined
        }
        profitPreview={active ? roundMeta!.amount * (currentMult - 1) : betAmount * (nextMult - 1)}
        footerNote="99.0% RTP · Combinatorial payouts compound with every gem revealed."
      >
        <div>
          <FieldLabel label="Mines" right={`${mineCount} · ${25 - mineCount} gems`} />
          <select
            disabled={active}
            value={mineCount}
            onChange={(e) => setMineCount(parseInt(e.target.value, 10))}
            className="w-full rounded-lg bg-[#12100E] border border-[#302C26] px-3 py-2.5 text-sm font-mono font-semibold text-[#F4F0E8] outline-none focus:border-[#E5A93C] disabled:opacity-50"
          >
            {Array.from({ length: 24 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? 'Mine' : 'Mines'}
              </option>
            ))}
          </select>
        </div>

        {active && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="rounded-lg bg-[#12100E] border border-[#2B2722] p-2.5">
              <div className="text-[11px] text-[#8F877B]">Current</div>
              <div className="font-mono font-semibold text-sm text-[#E5A93C] tabular-nums">
                {formatMultiplier(currentMult)}
              </div>
            </div>
            <div className="rounded-lg bg-[#12100E] border border-[#2B2722] p-2.5">
              <div className="text-[11px] text-[#8F877B]">Next Tile</div>
              <div className="font-mono font-semibold text-sm text-[#2EC486] tabular-nums">
                {formatMultiplier(nextMult)}
              </div>
            </div>
          </div>
        )}
      </BetPanel>

      <div className="flex-1 flex flex-col items-center justify-center p-5 sm:p-8 min-w-0">
        <div className="grid grid-cols-5 gap-2.5 sm:gap-3 w-full max-w-[440px] aspect-square">
          {Array.from({ length: 25 }, (_, idx) => {
            const isRevealed = revealed.includes(idx);
            const isMine = minePositions.includes(idx);
            const showEndReveal = roundEnded && !isRevealed;
            const showGem = (isRevealed && !isMine) || (showEndReveal && !isMine);
            const showMine = (isRevealed && isMine) || (showEndReveal && isMine);

            return (
              <button
                key={idx}
                type="button"
                disabled={!active || isRevealed}
                onClick={() => revealTile(idx)}
                aria-label={`Tile ${idx + 1}`}
                className={`rounded-xl flex items-center justify-center border transition-all duration-150 ${
                  isRevealed && !isMine
                    ? 'bg-[#1C2A24] border-[#2EC486]/50 scale-[0.98] animate-aurum-pop'
                    : isRevealed && isMine
                    ? 'bg-[#361B18] border-[#E55B4D] animate-aurum-shake'
                    : showEndReveal
                    ? 'bg-[#171512] border-[#25221D] opacity-55'
                    : active
                    ? 'bg-[#24211D] hover:bg-[#2F2A24] border-[#38332C] hover:-translate-y-0.5 cursor-pointer shadow-[0_4px_0_#110F0D]'
                    : 'bg-[#1D1B17] border-[#2B2722]'
                }`}
              >
                {showGem && (
                  <Gem
                    className={`w-7 h-7 sm:w-8 sm:h-8 ${
                      isRevealed ? 'text-[#E5A93C] drop-shadow-[0_0_8px_rgba(229,169,60,0.45)]' : 'text-[#8F8268]'
                    }`}
                  />
                )}
                {showMine && (
                  <Bomb
                    className={`w-7 h-7 sm:w-8 sm:h-8 ${
                      hitMine === idx ? 'text-[#E55B4D]' : 'text-[#A36A63]'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-4 text-xs text-[#8F877B] h-5">
          {active
            ? `${safeFound} gem${safeFound === 1 ? '' : 's'} found · Next tile pays ${formatMultiplier(nextMult)}`
            : roundEnded
            ? hitMine !== null
              ? 'Mine triggered — start a new round to try again'
              : `Cashed out at ${formatMultiplier(currentMult)}`
            : 'Choose mine count and press Start Round'}
        </div>
      </div>
    </div>
  );
}
