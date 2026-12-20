import { useState } from 'react';
import { ShieldCheck, Skull } from 'lucide-react';
import type { GameComponentProps } from '../types/gameProps';
import {
  TOWER_CONFIG,
  type TowerDifficulty,
  calcTowerMultiplier,
  formatMoney,
  formatMultiplier,
  generateTowerBoard,
} from '../engine/math';
import { BetPanel, FieldLabel, SegmentedControl } from '../components/BetPanel';
import { sound } from '../utils/audio';

export function TowerGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [difficulty, setDifficulty] = useState<TowerDifficulty>('medium');
  const [active, setActive] = useState(false);
  const [board, setBoard] = useState<number[][]>([]);
  const [picks, setPicks] = useState<number[]>([]);
  const [bustedAt, setBustedAt] = useState<{ row: number; col: number } | null>(null);
  const [roundMeta, setRoundMeta] = useState<{
    amount: number;
    diff: TowerDifficulty;
    nonce: number;
    clientSeed: string;
    serverSeedHash: string;
  } | null>(null);

  const curDiff = roundMeta ? roundMeta.diff : difficulty;
  const cfg = TOWER_CONFIG[curDiff];
  const clearedRows = bustedAt ? bustedAt.row : picks.length;
  const currentMult = calcTowerMultiplier(curDiff, clearedRows);
  const nextMult = calcTowerMultiplier(curDiff, Math.min(cfg.rows, clearedRows + 1));

  const startRound = () => {
    if (active || betAmount <= 0 || betAmount > balance) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    setBoard(generateTowerBoard(difficulty, seeds.serverSeed, seeds.clientSeed, seeds.nonce));
    setPicks([]);
    setBustedAt(null);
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

  const pickCell = (row: number, col: number) => {
    if (!active || !roundMeta || row !== picks.length) return;
    const isTrap = board[row][col] === 1;
    if (isTrap) {
      setBustedAt({ row, col });
      setActive(false);
      sound.crash();
      settleBet({
        game: 'tower',
        betAmount: roundMeta.amount,
        payout: 0,
        multiplier: 0,
        won: false,
        summary: `Trap on row ${row + 1} (${roundMeta.diff})`,
        nonce: roundMeta.nonce,
        clientSeed: roundMeta.clientSeed,
        serverSeedHash: roundMeta.serverSeedHash,
      });
      return;
    }

    const nextPicks = [...picks, col];
    setPicks(nextPicks);
    sound.gem(nextPicks.length);

    if (nextPicks.length === cfg.rows) {
      const m = calcTowerMultiplier(roundMeta.diff, cfg.rows);
      const payout = Math.round(roundMeta.amount * m * 100) / 100;
      setActive(false);
      sound.bigWin();
      settleBet({
        game: 'tower',
        betAmount: roundMeta.amount,
        payout,
        multiplier: m,
        won: true,
        summary: `Reached top (${cfg.rows} rows · ${formatMultiplier(m)})`,
        nonce: roundMeta.nonce,
        clientSeed: roundMeta.clientSeed,
        serverSeedHash: roundMeta.serverSeedHash,
      });
    }
  };

  const cashout = () => {
    if (!active || !roundMeta || picks.length === 0) return;
    const m = calcTowerMultiplier(roundMeta.diff, picks.length);
    const payout = Math.round(roundMeta.amount * m * 100) / 100;
    setActive(false);
    sound.cashout();
    settleBet({
      game: 'tower',
      betAmount: roundMeta.amount,
      payout,
      multiplier: m,
      won: true,
      summary: `Cashed row ${picks.length} at ${formatMultiplier(m)}`,
      nonce: roundMeta.nonce,
      clientSeed: roundMeta.clientSeed,
      serverSeedHash: roundMeta.serverSeedHash,
    });
  };

  const ended = !active && board.length > 0;

  return (
    <div className="flex flex-col-reverse flex-1 min-h-[560px] rounded-xl overflow-hidden border border-[#2B2722] bg-[#14120F]">
      <BetPanel
        balance={balance}
        betAmount={betAmount}
        onBetAmountChange={setBetAmount}
        disabled={active}
        primaryLabel={
          active
            ? picks.length > 0
              ? `Cashout ${formatMoney(roundMeta!.amount * currentMult)}`
              : 'Pick Row 1'
            : 'Start Climb'
        }
        primaryVariant={active && picks.length > 0 ? 'jade' : active ? 'muted' : 'gold'}
        onPrimaryClick={active ? cashout : startRound}
        primaryDisabled={active ? picks.length === 0 : betAmount <= 0 || betAmount > balance}
        profitPreview={active ? roundMeta!.amount * (currentMult - 1) : betAmount * (nextMult - 1)}
        footerNote="99.0% RTP · Climb nine tiers from the bottom up. Higher tiers compound payouts exponentially."
      >
        <div>
          <FieldLabel label="Difficulty" right={`${cfg.cols - cfg.traps}/${cfg.cols} safe`} />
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

      <div className="flex-1 flex flex-col items-center justify-center p-5 sm:p-8 min-w-0">
        <div className="w-full max-w-md flex flex-col-reverse gap-2">
          {Array.from({ length: cfg.rows }, (_, rowIdx) => {
            const isCurrent = active && rowIdx === picks.length;
            const rowMult = calcTowerMultiplier(curDiff, rowIdx + 1);
            const chosenCol = picks[rowIdx];

            return (
              <div key={rowIdx} className="flex items-center gap-3">
                <span
                  className={`w-16 text-right font-mono text-xs tabular-nums shrink-0 ${
                    isCurrent ? 'text-[#E5A93C] font-bold' : rowIdx < picks.length ? 'text-[#2EC486]' : 'text-[#787064]'
                  }`}
                >
                  {formatMultiplier(rowMult)}
                </span>
                <div
                  className="flex-1 grid gap-2"
                  style={{ gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))` }}
                >
                  {Array.from({ length: cfg.cols }, (_, colIdx) => {
                    const isPickedSafe = chosenCol === colIdx;
                    const isBustedCell = bustedAt?.row === rowIdx && bustedAt?.col === colIdx;
                    const isTrap = board[rowIdx]?.[colIdx] === 1;
                    const showReveal = ended && !isPickedSafe && !isBustedCell;

                    return (
                      <button
                        key={colIdx}
                        type="button"
                        disabled={!isCurrent}
                        onClick={() => pickCell(rowIdx, colIdx)}
                        className={`h-11 rounded-lg border flex items-center justify-center transition-all ${
                          isPickedSafe
                            ? 'bg-[#1C2A24] border-[#2EC486] text-[#2EC486] animate-aurum-pop'
                            : isBustedCell
                            ? 'bg-[#361B18] border-[#E55B4D] text-[#E55B4D] animate-aurum-shake'
                            : showReveal
                            ? 'bg-[#171512] border-[#25221D] opacity-55'
                            : isCurrent
                            ? 'bg-[#2A2620] hover:bg-[#352F27] border-[#E5A93C]/70 cursor-pointer shadow-[0_3px_0_#110F0D]'
                            : 'bg-[#1D1B17] border-[#2A2621]'
                        }`}
                      >
                        {(isPickedSafe || (showReveal && !isTrap)) && (
                          <ShieldCheck className={`w-5 h-5 ${isPickedSafe ? 'text-[#E5A93C]' : 'text-[#786E5C]'}`} />
                        )}
                        {(isBustedCell || (showReveal && isTrap)) && (
                          <Skull className={`w-5 h-5 ${isBustedCell ? 'text-[#E55B4D]' : 'text-[#8C5B55]'}`} />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
