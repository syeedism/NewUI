import { useEffect, useRef, useState } from 'react';
import type { GameComponentProps } from '../types/gameProps';
import {
  DARTS_TABLES,
  type ArcadeDifficulty,
  throwDartOutcome,
} from '../engine/mathExtended';
import { BetPanel, FieldLabel, SegmentedControl } from '../components/BetPanel';
import { sound } from '../utils/audio';

export function DartsGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [difficulty, setDifficulty] = useState<ArcadeDifficulty>('medium');
  const [throwing, setThrowing] = useState(false);
  const [lastHit, setLastHit] = useState<{ label: string; mult: number; r: number; a: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const bands = DARTS_TABLES[difficulty];

  const drawBoard = (hit?: { r: number; a: number; animProgress?: number }) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const size = Math.max(240, Math.min(rect.width, rect.height));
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
    const maxR = size * 0.44;

    // Outer frame
    ctx.fillStyle = '#1E1B17';
    ctx.beginPath();
    ctx.arc(cx, cy, maxR + 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3D372E';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Draw concentric bands largest to smallest
    for (const b of bands) {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * b.maxRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#14120F';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Ring crosshair lines
    ctx.strokeStyle = 'rgba(244,240,232,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - maxR, cy);
    ctx.lineTo(cx + maxR, cy);
    ctx.moveTo(cx, cy - maxR);
    ctx.lineTo(cx, cy + maxR);
    ctx.stroke();

    // Dart hit marker
    if (hit) {
      const p = hit.animProgress ?? 1;
      const hx = cx + Math.cos(hit.a) * (maxR * hit.r);
      const hy = cy + Math.sin(hit.a) * (maxR * hit.r);
      const tailOffset = (1 - p) * 140;

      // Impact ring
      if (p >= 1) {
        ctx.strokeStyle = '#F4F0E8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(hx, hy, 10, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Dart shaft
      ctx.strokeStyle = '#F4F0E8';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + 34 + tailOffset, hy - 34 - tailOffset);
      ctx.stroke();

      // Fletching
      ctx.fillStyle = '#E55B4D';
      ctx.beginPath();
      ctx.arc(hx + 34 + tailOffset, hy - 34 - tailOffset, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Tip
      ctx.fillStyle = '#E5A93C';
      ctx.beginPath();
      ctx.arc(hx, hy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  useEffect(() => {
    drawBoard(lastHit || undefined);
  }, [difficulty, lastHit]);

  const handleThrow = () => {
    if (throwing || betAmount <= 0 || betAmount > balance) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    const res = throwDartOutcome(difficulty, seeds.serverSeed, seeds.clientSeed, seeds.nonce);
    setThrowing(true);
    sound.click();

    const start = performance.now();
    const dur = 260;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      drawBoard({ r: res.radius, a: res.angle, animProgress: p });
      if (p < 1) {
        requestAnimationFrame(step);
      } else {
        setThrowing(false);
        setLastHit({ label: res.band.label, mult: res.band.multiplier, r: res.radius, a: res.angle });
        if (res.band.multiplier >= 1.5) sound.win();
        else if (res.band.multiplier === 0) sound.lose();
        else sound.tick(1);
        const payout = Math.round(betAmount * res.band.multiplier * 100) / 100;
        settleBet({
          game: 'darts',
          betAmount,
          payout,
          multiplier: res.band.multiplier,
          won: res.band.multiplier >= 1,
          summary: `${res.band.label} (${res.band.multiplier}×)`,
          nonce: seeds.nonce,
          clientSeed: seeds.clientSeed,
          serverSeedHash: seeds.serverSeedHash,
        });
      }
    };
    requestAnimationFrame(step);
  };

  return (
    <div className="flex flex-col-reverse flex-1 min-h-[540px] rounded-xl overflow-hidden border border-[#2B2722] bg-[#14120F]">
      <BetPanel
        balance={balance}
        betAmount={betAmount}
        onBetAmountChange={setBetAmount}
        disabled={throwing}
        primaryLabel={throwing ? 'Throwing...' : 'Throw Dart'}
        onPrimaryClick={handleThrow}
        primaryDisabled={throwing || betAmount <= 0 || betAmount > balance}
        profitPreview={betAmount * (Math.max(...bands.map((b) => b.multiplier)) - 1)}
        footerNote="99.0% RTP · Hit the gold bullseye ring for peak multipliers."
      >
        <div>
          <FieldLabel label="Difficulty" />
          <SegmentedControl
            disabled={throwing}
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

      <div className="flex-1 flex flex-col items-center justify-between p-5 sm:p-8 gap-5 min-w-0">
        <div className="w-full max-w-[340px] aspect-square">
          <canvas ref={canvasRef} data-testid="darts-canvas" className="w-full h-full block" />
        </div>

        <div className="text-center">
          <div className="font-display font-bold text-2xl text-[#F4F0E8]">
            {lastHit ? `${lastHit.label} · ${lastHit.mult}×` : 'Aim for the Bullseye'}
          </div>
        </div>

        <div className="grid grid-cols-5 gap-2 w-full max-w-lg">
          {bands.map((b) => {
            const active = lastHit?.label === b.label;
            return (
              <div
                key={b.label}
                className={`rounded-lg border p-2 text-center ${
                  active ? 'border-[#E5A93C] bg-[#26221C]' : 'border-[#2B2722] bg-[#1A1815]'
                }`}
              >
                <div className="w-3 h-3 rounded-full mx-auto mb-1" style={{ backgroundColor: b.color }} />
                <div className="font-mono text-xs font-bold text-[#F4F0E8] tabular-nums">{b.multiplier}×</div>
                <div className="text-[10px] text-[#8F877B]">{b.label}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
