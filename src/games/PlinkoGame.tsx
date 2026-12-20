import { useEffect, useRef, useState } from 'react';
import type { GameComponentProps } from '../types/gameProps';
import {
  PLINKO_MULTIPLIERS,
  PLINKO_ROWS,
  type PlinkoRisk,
  generatePlinkoPath,
} from '../engine/math';
import { BetPanel, FieldLabel, SegmentedControl } from '../components/BetPanel';
import { sound } from '../utils/audio';

interface ActiveBall {
  id: number;
  directions: number[];
  bucket: number;
  progress: number; // 0..rows
  rows: number;
  risk: PlinkoRisk;
  betAmount: number;
  nonce: number;
  clientSeed: string;
  serverSeedHash: string;
  lastRowSound: number;
}

export function PlinkoGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [rows, setRows] = useState<number>(12);
  const [risk, setRisk] = useState<PlinkoRisk>('medium');
  const [history, setHistory] = useState<number[]>([2.0, 0.6, 4.0, 1.1, 11.0]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ballsRef = useRef<ActiveBall[]>([]);
  const pegPulseRef = useRef<Map<string, number>>(new Map());
  const bucketBounceRef = useRef<Map<number, number>>(new Map());
  const rafRef = useRef<number>(0);
  const nextIdRef = useRef(1);

  const settleRef = useRef(settleBet);
  settleRef.current = settleBet;

  const mults = PLINKO_MULTIPLIERS[risk][rows];

  const getBucketColor = (m: number) => {
    if (m >= 10) return { bg: '#E55B4D', ink: '#140C0B' };
    if (m >= 3) return { bg: '#E58A3C', ink: '#140E0A' };
    if (m >= 1.5) return { bg: '#E5A93C', ink: '#11100E' };
    if (m >= 1) return { bg: '#C69745', ink: '#11100E' };
    return { bg: '#2B2722', ink: '#D5CEC2' };
  };

  useEffect(() => {
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(300, Math.floor(rect.width));
        const h = Math.max(280, Math.floor(rect.height));
        if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
          canvas.width = w * dpr;
          canvas.height = h * dpr;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.fillStyle = '#14120F';
          ctx.fillRect(0, 0, w, h);

          const padX = 28;
          const padTop = 28;
          const padBot = 54;
          const numBottomCols = rows + 2;
          const spacingX = Math.min((w - padX * 2) / numBottomCols, (h - padTop - padBot) / (rows + 0.5));
          const spacingY = (h - padTop - padBot) / rows;
          const cx = w / 2;

          // Decay pulses
          for (const [k, v] of pegPulseRef.current.entries()) {
            const nv = v - dt * 3.5;
            if (nv <= 0) pegPulseRef.current.delete(k);
            else pegPulseRef.current.set(k, nv);
          }
          for (const [k, v] of bucketBounceRef.current.entries()) {
            const nv = v - dt * 5;
            if (nv <= 0) bucketBounceRef.current.delete(k);
            else bucketBounceRef.current.set(k, nv);
          }

          // Draw pegs
          const pegR = Math.max(2.6, Math.min(5, spacingX * 0.12));
          for (let r = 0; r < rows; r++) {
            const pegsInRow = r + 3;
            const y = padTop + r * spacingY;
            for (let c = 0; c < pegsInRow; c++) {
              const x = cx + (c - (pegsInRow - 1) / 2) * spacingX;
              const pulse = pegPulseRef.current.get(`${r}-${c}`) || 0;
              if (pulse > 0) {
                ctx.fillStyle = `rgba(229,169,60,${pulse * 0.45})`;
                ctx.beginPath();
                ctx.arc(x, y, pegR + 6 * pulse, 0, Math.PI * 2);
                ctx.fill();
              }
              ctx.fillStyle = pulse > 0 ? '#F4C364' : '#655C4F';
              ctx.beginPath();
              ctx.arc(x, y, pegR, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Draw buckets
          const curMults = PLINKO_MULTIPLIERS[risk][rows];
          const bCount = curMults.length;
          const bw = spacingX * 0.92;
          const bh = 32;
          const by = padTop + rows * spacingY + 6;
          ctx.font = `700 ${bCount > 13 ? 9 : 10}px "JetBrains Mono", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';

          for (let i = 0; i < bCount; i++) {
            const bx = cx + (i - (bCount - 1) / 2) * spacingX - bw / 2;
            const bounce = bucketBounceRef.current.get(i) || 0;
            const offset = Math.sin(bounce * Math.PI) * 5;
            const col = getBucketColor(curMults[i]);
            ctx.fillStyle = col.bg;
            ctx.beginPath();
            ctx.roundRect(bx, by + offset, bw, bh, 5);
            ctx.fill();

            ctx.fillStyle = col.ink;
            const label = curMults[i] >= 100 ? `${curMults[i]}` : `${curMults[i]}×`;
            ctx.fillText(label, bx + bw / 2, by + offset + bh / 2 + 0.5);
          }

          // Update & draw balls
          const speed = 5.4; // rows per second
          const remaining: ActiveBall[] = [];
          const ballR = Math.max(4.5, Math.min(8.5, spacingX * 0.22));

          for (const ball of ballsRef.current) {
            ball.progress += dt * speed;
            const rowIdx = Math.floor(ball.progress);
            const frac = ball.progress - rowIdx;

            if (rowIdx > ball.lastRowSound && rowIdx <= ball.rows) {
              ball.lastRowSound = rowIdx;
              const sumSoFar = ball.directions.slice(0, rowIdx).reduce((a, b) => a + b, 0);
              const pegCol = sumSoFar + 1;
              pegPulseRef.current.set(`${rowIdx - 1}-${pegCol}`, 1);
              sound.pegHit(Math.abs(sumSoFar - rowIdx / 2) / Math.max(1, rowIdx / 2));
            }

            if (ball.progress >= ball.rows) {
              const bMults = PLINKO_MULTIPLIERS[ball.risk][ball.rows];
              const mult = bMults[ball.bucket] ?? 0;
              const payout = Math.round(ball.betAmount * mult * 100) / 100;
              bucketBounceRef.current.set(ball.bucket, 1);
              sound.bucketLand(mult);
              setHistory((prev) => [mult, ...prev.slice(0, 9)]);
              settleRef.current({
                game: 'plinko',
                betAmount: ball.betAmount,
                payout,
                multiplier: mult,
                won: mult >= 1,
                summary: `${ball.rows} rows · ${ball.risk} risk · ${mult}×`,
                nonce: ball.nonce,
                clientSeed: ball.clientSeed,
                serverSeedHash: ball.serverSeedHash,
              });
              continue;
            }

            const prevSum = ball.directions.slice(0, rowIdx).reduce((a, b) => a + b, 0);
            const dir = ball.directions[rowIdx] ?? 0;
            const curX = cx + (prevSum - rowIdx / 2) * spacingX;
            const nextX = cx + (prevSum + dir - (rowIdx + 1) / 2) * spacingX;
            const x = curX + (nextX - curX) * frac;
            // Parabolic hop arc between pegs
            const yBase = padTop + rowIdx * spacingY + frac * spacingY;
            const hop = Math.sin(frac * Math.PI) * spacingY * 0.24;
            const y = yBase - hop;

            ctx.fillStyle = '#F5C76B';
            ctx.beginPath();
            ctx.arc(x, y, ballR, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#9E6E19';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            remaining.push(ball);
          }
          ballsRef.current = remaining;
        }
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [rows, risk]);

  const handleDrop = () => {
    if (betAmount <= 0 || betAmount > balance) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    const { directions, bucket } = generatePlinkoPath(rows, seeds.serverSeed, seeds.clientSeed, seeds.nonce);
    ballsRef.current.push({
      id: nextIdRef.current++,
      directions,
      bucket,
      progress: 0,
      rows,
      risk,
      betAmount,
      nonce: seeds.nonce,
      clientSeed: seeds.clientSeed,
      serverSeedHash: seeds.serverSeedHash,
      lastRowSound: 0,
    });
    sound.click();
  };

  return (
    <div className="flex flex-col-reverse flex-1 min-h-[560px] rounded-xl overflow-hidden border border-[#2B2722] bg-[#14120F]">
      <BetPanel
        balance={balance}
        betAmount={betAmount}
        onBetAmountChange={setBetAmount}
        primaryLabel="Drop Ball"
        onPrimaryClick={handleDrop}
        primaryDisabled={betAmount <= 0 || betAmount > balance}
        profitPreview={betAmount * (Math.max(...mults) - 1)}
        footerNote="99.0% RTP · Multi-ball drops supported. Click rapidly to launch a brass cascade."
      >
        <div className="grid grid-cols-1 sm:grid-cols-[1.35fr_0.9fr] gap-3">
          <div>
            <FieldLabel label="Risk Profile" />
            <SegmentedControl
              value={risk}
              onChange={(v) => setRisk(v)}
              options={[
                { value: 'low', label: 'Low' },
                { value: 'medium', label: 'Medium' },
                { value: 'high', label: 'High' },
              ]}
            />
          </div>
          <div>
            <FieldLabel label="Rows" right={`${rows} · ${Math.max(...mults)}×`} />
            <select
              value={rows}
              onChange={(e) => setRows(parseInt(e.target.value, 10))}
              className="w-full rounded-lg bg-[#12100E] border border-[#302C26] px-3 py-2 text-sm font-mono font-semibold text-[#F4F0E8] outline-none focus:border-[#E5A93C]"
            >
              {PLINKO_ROWS.map((r) => (
                <option key={r} value={r}>
                  {r} Rows
                </option>
              ))}
            </select>
          </div>
        </div>
      </BetPanel>

      <div className="flex-1 flex flex-col p-4 sm:p-5 gap-3 min-w-0">
        <div className="flex items-center justify-end gap-1.5 overflow-x-auto pb-1">
          {history.map((m, idx) => (
            <span
              key={idx}
              className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold tabular-nums shrink-0 ${
                m >= 3
                  ? 'bg-[#E5A93C]/20 text-[#E5A93C]'
                  : m >= 1
                  ? 'bg-[#2EC486]/15 text-[#2EC486]'
                  : 'bg-[#24211D] text-[#8F877B]'
              }`}
            >
              {m}×
            </span>
          ))}
        </div>
        <div className="relative w-full h-[380px] sm:h-[430px] rounded-xl overflow-hidden border border-[#26221D] bg-[#14120F]">
          <canvas ref={canvasRef} data-testid="plinko-canvas" className="absolute inset-0 w-full h-full block" />
        </div>
      </div>
    </div>
  );
}
