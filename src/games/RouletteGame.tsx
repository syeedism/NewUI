import { useEffect, useRef, useState } from 'react';
import type { GameComponentProps } from '../types/gameProps';
import {
  ROULETTE_WHEEL_ORDER,
  type RouletteBetKey,
  calcRouletteBetReturn,
  formatMoney,
  getRouletteColor,
  spinRouletteOutcome,
} from '../engine/math';
import { BetPanel, FieldLabel } from '../components/BetPanel';
import { sound } from '../utils/audio';

const CHIPS = [5, 10, 25, 100, 500];

export function RouletteGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [chipVal, setChipVal] = useState(25);
  const [bets, setBets] = useState<Partial<Record<RouletteBetKey, number>>>({});
  const [spinning, setSpinning] = useState(false);
  const [lastResult, setLastResult] = useState<number | null>(null);
  const [history, setHistory] = useState<number[]>([17, 0, 32, 4, 21]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rotRef = useRef(0);
  const ballAngleRef = useRef(0);
  const ballRadRef = useRef(0.84);
  const rafRef = useRef(0);

  const totalStaked = Object.values(bets).reduce<number>((a, b) => a + (b ?? 0), 0);

  const addChip = (key: RouletteBetKey) => {
    if (spinning) return;
    if (totalStaked + chipVal > balance) return;
    sound.chip();
    setBets((prev) => ({ ...prev, [key]: (prev[key] || 0) + chipVal }));
  };

  const drawWheel = (wRot: number, bAngle: number, bRadNorm: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const size = Math.max(200, Math.min(rect.width, rect.height));
    if (canvas.width !== Math.floor(rect.width * dpr) || canvas.height !== Math.floor(rect.height * dpr)) {
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const rOuter = size * 0.46;
    const rPockets = rOuter * 0.86;
    const rInner = rOuter * 0.54;
    const arc = (Math.PI * 2) / 37;

    // Wood rim
    ctx.fillStyle = '#3B2516';
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#E5A93C';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Pockets
    for (let i = 0; i < 37; i++) {
      const num = ROULETTE_WHEEL_ORDER[i];
      const col = getRouletteColor(num);
      const a0 = wRot + i * arc - Math.PI / 2 - arc / 2;
      const a1 = a0 + arc;
      ctx.fillStyle = col === 'green' ? '#2EC486' : col === 'red' ? '#C43B30' : '#1E1C19';
      ctx.beginPath();
      ctx.arc(cx, cy, rPockets, a0, a1);
      ctx.arc(cx, cy, rInner, a1, a0, true);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#E5A93C';
      ctx.lineWidth = 0.5;
      ctx.stroke();
    }

    // Inner brass hub
    ctx.fillStyle = '#181512';
    ctx.beginPath();
    ctx.arc(cx, cy, rInner, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#B88022';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Ball
    const bx = cx + Math.cos(bAngle - Math.PI / 2) * (rOuter * bRadNorm);
    const by = cy + Math.sin(bAngle - Math.PI / 2) * (rOuter * bRadNorm);
    ctx.fillStyle = '#F7F3EB';
    ctx.beginPath();
    ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
    ctx.fill();
  };

  useEffect(() => {
    drawWheel(rotRef.current, ballAngleRef.current, ballRadRef.current);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  const handleSpin = () => {
    if (spinning || totalStaked <= 0 || totalStaked > balance) return;
    if (!placeWager(totalStaked)) return;
    const seeds = nextNonce();
    const resultNum = spinRouletteOutcome(seeds.serverSeed, seeds.clientSeed, seeds.nonce);
    const pocketIdx = ROULETTE_WHEEL_ORDER.indexOf(resultNum);
    const arc = (Math.PI * 2) / 37;

    const startW = rotRef.current;
    const targetW = startW + Math.PI * 2 * 3;
    const startB = ballAngleRef.current;
    const targetB = targetW + pocketIdx * arc - Math.PI * 2 * 5;
    const startT = performance.now();
    const duration = 2700;

    setSpinning(true);
    setLastResult(null);
    sound.click();

    const loop = (now: number) => {
      const p = Math.min(1, (now - startT) / duration);
      const easeW = 1 - Math.pow(1 - p, 2.5);
      const easeB = 1 - Math.pow(1 - p, 3.6);
      const curW = startW + (targetW - startW) * easeW;
      const curB = startB + (targetB - startB) * easeB;
      const rad = 0.84 - Math.pow(Math.max(0, (p - 0.3) / 0.7), 2) * 0.22;

      rotRef.current = curW;
      ballAngleRef.current = curB;
      ballRadRef.current = rad;
      drawWheel(curW, curB, rad);

      if (p < 1) {
        rafRef.current = requestAnimationFrame(loop);
      } else {
        setSpinning(false);
        setLastResult(resultNum);
        setHistory((prev) => [resultNum, ...prev.slice(0, 9)]);
        let totalReturn = 0;
        for (const [k, amt] of Object.entries(bets)) {
          if (amt) totalReturn += calcRouletteBetReturn(k as RouletteBetKey, amt, resultNum);
        }
        const mult = totalStaked > 0 ? Math.round((totalReturn / totalStaked) * 100) / 100 : 0;
        if (totalReturn > 0) sound.win();
        else sound.lose();
        settleBet({
          game: 'roulette',
          betAmount: totalStaked,
          payout: totalReturn,
          multiplier: mult,
          won: totalReturn > 0,
          summary: `Landed ${resultNum} (${getRouletteColor(resultNum)})`,
          nonce: seeds.nonce,
          clientSeed: seeds.clientSeed,
          serverSeedHash: seeds.serverSeedHash,
        });
      }
    };
    rafRef.current = requestAnimationFrame(loop);
  };

  const renderBadge = (key: RouletteBetKey) => {
    const val = bets[key];
    if (!val) return null;
    return (
      <span className="ml-1 px-1 py-0.2 rounded bg-[#E5A93C] text-[#11100E] text-[9px] font-mono font-bold">
        {val >= 1000 ? `${Math.round(val / 1000)}k` : val}
      </span>
    );
  };

  return (
    <div className="flex flex-col-reverse flex-1 min-h-[560px] rounded-xl overflow-hidden border border-[#2B2722] bg-[#14120F]">
      <BetPanel
        balance={balance}
        betAmount={totalStaked || chipVal}
        onBetAmountChange={(v) => setChipVal(Math.max(1, v))}
        disabled={spinning}
        primaryLabel={spinning ? 'Spinning...' : `Spin (${formatMoney(totalStaked)})`}
        onPrimaryClick={handleSpin}
        primaryDisabled={spinning || totalStaked <= 0 || totalStaked > balance}
        secondaryAction={{
          label: 'Clear Board',
          onClick: () => setBets({}),
          disabled: spinning || totalStaked === 0,
        }}
        footerNote="97.3% RTP · Single-zero European wheel. Click any number or outside zone to stack chips."
      >
        <div>
          <FieldLabel label="Chip Value" right={`Board ${formatMoney(totalStaked)}`} />
          <div className="grid grid-cols-5 gap-1.5">
            {CHIPS.map((c) => (
              <button
                key={c}
                type="button"
                disabled={spinning}
                onClick={() => setChipVal(c)}
                className={`py-2 rounded-lg text-xs font-mono font-bold border cursor-pointer transition-colors ${
                  chipVal === c
                    ? 'bg-[#E5A93C] border-[#F7D079] text-[#11100E]'
                    : 'bg-[#23201C] border-[#302C26] text-[#D5CEC2] hover:bg-[#2E2A25]'
                }`}
              >
                ${c}
              </button>
            ))}
          </div>
        </div>
      </BetPanel>

      <div className="flex-1 flex flex-col items-center justify-between p-4 sm:p-6 gap-5 min-w-0">
        <div className="w-full flex items-center justify-between gap-4">
          <div className="relative w-44 h-44 sm:w-52 sm:h-52 shrink-0">
            <canvas ref={canvasRef} data-testid="roulette-canvas" className="w-full h-full block" />
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span
                className={`font-display font-bold text-3xl tabular-nums ${
                  lastResult === null
                    ? 'text-[#F4F0E8]'
                    : getRouletteColor(lastResult) === 'green'
                    ? 'text-[#2EC486]'
                    : getRouletteColor(lastResult) === 'red'
                    ? 'text-[#E55B4D]'
                    : 'text-[#F4F0E8]'
                }`}
              >
                {lastResult !== null ? lastResult : '—'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {history.map((h, i) => {
              const col = getRouletteColor(h);
              return (
                <span
                  key={i}
                  className={`w-8 h-8 rounded-md text-xs font-mono font-bold flex items-center justify-center ${
                    col === 'green'
                      ? 'bg-[#2EC486] text-[#0E1612]'
                      : col === 'red'
                      ? 'bg-[#C43B30] text-[#F4F0E8]'
                      : 'bg-[#26231F] text-[#F4F0E8] border border-[#3B362E]'
                  }`}
                >
                  {h}
                </span>
              );
            })}
          </div>
        </div>

        {/* Clickable Board */}
        <div className="w-full max-w-2xl overflow-x-auto">
          <div className="min-w-[520px] flex flex-col gap-1.5">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => addChip('n:0')}
                className="w-12 rounded-md bg-[#2EC486]/20 hover:bg-[#2EC486]/35 border border-[#2EC486]/50 text-[#2EC486] font-mono font-bold text-xs flex flex-col items-center justify-center cursor-pointer"
              >
                <span>0</span>
                {renderBadge('n:0')}
              </button>
              <div className="flex-1 grid grid-cols-12 gap-1">
                {[3, 2, 1].flatMap((rowStart) =>
                  Array.from({ length: 12 }, (_, col) => rowStart + col * 3)
                ).map((num) => {
                  const c = getRouletteColor(num);
                  const key = `n:${num}` as RouletteBetKey;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => addChip(key)}
                      className={`h-10 rounded text-xs font-mono font-bold flex flex-col items-center justify-center border cursor-pointer transition-colors ${
                        c === 'red'
                          ? 'bg-[#A6352C]/80 hover:bg-[#C43B30] border-[#C44B41]/60 text-[#F4F0E8]'
                          : 'bg-[#23201C] hover:bg-[#2E2A25] border-[#353029] text-[#F4F0E8]'
                      }`}
                    >
                      <span>{num}</span>
                      {bets[key] && (
                        <span className="text-[9px] text-[#E5A93C] leading-none">${bets[key]}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 pl-[54px]">
              {(['dozen1', 'dozen2', 'dozen3'] as const).map((k, i) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => addChip(k)}
                  className="py-2 rounded bg-[#1F1C18] hover:bg-[#2B2721] border border-[#302C26] text-xs font-medium text-[#D5CEC2] cursor-pointer"
                >
                  {i === 0 ? '1–12' : i === 1 ? '13–24' : '25–36'}
                  {renderBadge(k)}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-6 gap-1.5 pl-[54px]">
              {(
                [
                  ['low', '1–18'],
                  ['even', 'Even'],
                  ['red', 'Red'],
                  ['black', 'Black'],
                  ['odd', 'Odd'],
                  ['high', '19–36'],
                ] as [RouletteBetKey, string][]
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => addChip(k)}
                  className={`py-2 rounded border text-xs font-medium cursor-pointer ${
                    k === 'red'
                      ? 'bg-[#A6352C]/75 hover:bg-[#C43B30] border-[#C44B41]/50 text-[#F4F0E8]'
                      : k === 'black'
                      ? 'bg-[#171512] hover:bg-[#26231F] border-[#38332C] text-[#F4F0E8]'
                      : 'bg-[#1F1C18] hover:bg-[#2B2721] border-[#302C26] text-[#D5CEC2]'
                  }`}
                >
                  {label}
                  {renderBadge(k)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
