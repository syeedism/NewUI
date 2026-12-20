import { useEffect, useRef, useState } from 'react';
import type { GameComponentProps } from '../types/gameProps';
import {
  WHEEL_SEGMENTS_LIST,
  WHEEL_TABLES,
  type WheelRisk,
  type WheelSegments,
  spinWheelOutcome,
} from '../engine/math';
import { BetPanel, FieldLabel, SegmentedControl } from '../components/BetPanel';
import { sound } from '../utils/audio';

function segColor(mult: number): string {
  if (mult === 0) return '#26231F';
  if (mult >= 10) return '#E55B4D';
  if (mult >= 3) return '#E5A93C';
  if (mult >= 1.8) return '#2EC486';
  if (mult >= 1.4) return '#C69745';
  return '#7D7466';
}

export function WheelGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [risk, setRisk] = useState<WheelRisk>('medium');
  const [segments, setSegments] = useState<WheelSegments>(20);
  const [spinning, setSpinning] = useState(false);
  const [lastMult, setLastMult] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const angleRef = useRef(0);
  const rafRef = useRef(0);

  const table = WHEEL_TABLES[risk][segments];
  const uniqueMults = Array.from(new Set(table)).sort((a, b) => a - b);

  const drawWheel = (rot: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const size = Math.max(260, Math.min(rect.width, rect.height));
    if (canvas.width !== rect.width * dpr || canvas.height !== rect.height * dpr) {
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    const cx = rect.width / 2;
    const cy = rect.height / 2 + 8;
    const outerR = size * 0.44;
    const innerR = outerR * 0.72;
    const segs = WHEEL_TABLES[risk][segments];
    const arc = (Math.PI * 2) / segs.length;

    // Outer ring shadow
    ctx.fillStyle = '#1E1B17';
    ctx.beginPath();
    ctx.arc(cx, cy, outerR + 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3B352C';
    ctx.lineWidth = 2;
    ctx.stroke();

    for (let i = 0; i < segs.length; i++) {
      const start = rot + i * arc - Math.PI / 2 - arc / 2;
      const end = start + arc;
      ctx.fillStyle = segColor(segs[i]);
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, start, end);
      ctx.arc(cx, cy, innerR, end, start, true);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#14120F';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Center hub
    ctx.fillStyle = '#171512';
    ctx.beginPath();
    ctx.arc(cx, cy, innerR - 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#302C26';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Pointer flapper at top
    ctx.fillStyle = '#F4F0E8';
    ctx.strokeStyle = '#E5A93C';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR + 10);
    ctx.lineTo(cx - 10, cy - outerR - 14);
    ctx.lineTo(cx + 10, cy - outerR - 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  useEffect(() => {
    drawWheel(angleRef.current);
    return () => cancelAnimationFrame(rafRef.current);
  }, [risk, segments]);

  const handleSpin = () => {
    if (spinning || betAmount <= 0 || betAmount > balance) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    const winIdx = spinWheelOutcome(segments, seeds.serverSeed, seeds.clientSeed, seeds.nonce);
    const mult = table[winIdx];
    const arc = (Math.PI * 2) / segments;
    const targetRot =
      Math.ceil(angleRef.current / (Math.PI * 2)) * Math.PI * 2 +
      Math.PI * 2 * 5 -
      winIdx * arc;

    const startRot = angleRef.current;
    const startTime = performance.now();
    const duration = 2600;
    let lastTickIdx = -1;
    setSpinning(true);
    setLastMult(null);
    sound.click();

    const loop = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3.6);
      const cur = startRot + (targetRot - startRot) * eased;
      angleRef.current = cur;
      const tickIdx = Math.floor(cur / arc);
      if (tickIdx !== lastTickIdx) {
        lastTickIdx = tickIdx;
        sound.tick(0.95);
      }
      drawWheel(cur);

      if (t < 1) {
        rafRef.current = requestAnimationFrame(loop);
      } else {
        setSpinning(false);
        setLastMult(mult);
        if (mult >= 1.5) sound.win();
        else if (mult === 0) sound.lose();
        const payout = Math.round(betAmount * mult * 100) / 100;
        settleBet({
          game: 'wheel',
          betAmount,
          payout,
          multiplier: mult,
          won: mult >= 1,
          summary: `${segments} seg · ${risk} · landed ${mult}×`,
          nonce: seeds.nonce,
          clientSeed: seeds.clientSeed,
          serverSeedHash: seeds.serverSeedHash,
        });
      }
    };
    rafRef.current = requestAnimationFrame(loop);
  };

  return (
    <div className="flex flex-col-reverse flex-1 min-h-[540px] rounded-xl overflow-hidden border border-[#2B2722] bg-[#14120F]">
      <BetPanel
        balance={balance}
        betAmount={betAmount}
        onBetAmountChange={setBetAmount}
        disabled={spinning}
        primaryLabel={spinning ? 'Spinning...' : 'Spin Wheel'}
        onPrimaryClick={handleSpin}
        primaryDisabled={spinning || betAmount <= 0 || betAmount > balance}
        profitPreview={betAmount * (Math.max(...table) - 1)}
        footerNote="99.0% RTP · Choose segment count and risk volatility for exact calibrated wheels."
      >
        <div>
          <FieldLabel label="Risk" />
          <SegmentedControl
            disabled={spinning}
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
          <FieldLabel label="Segments" />
          <SegmentedControl
            disabled={spinning}
            value={segments}
            onChange={(v) => setSegments(v)}
            options={WHEEL_SEGMENTS_LIST.map((s) => ({ value: s, label: String(s) }))}
          />
        </div>
      </BetPanel>

      <div className="flex-1 flex flex-col items-center justify-between p-5 sm:p-8 gap-4 min-w-0">
        <div className="relative w-full max-w-[380px] aspect-square flex items-center justify-center">
          <canvas ref={canvasRef} data-testid="wheel-canvas" className="w-full h-full block" />
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pt-3">
            <span
              className={`font-display font-bold text-4xl sm:text-5xl tabular-nums ${
                lastMult === null
                  ? 'text-[#F4F0E8]'
                  : lastMult >= 1
                  ? 'text-[#2EC486] animate-aurum-pop'
                  : 'text-[#8F877B]'
              }`}
            >
              {lastMult !== null ? `${lastMult}×` : '—'}
            </span>
            <span className="text-xs text-[#787064] mt-1">{spinning ? 'Spinning...' : 'Multiplier'}</span>
          </div>
        </div>

        {/* Multiplier Legend */}
        <div className="flex flex-wrap items-center justify-center gap-2 max-w-xl">
          {uniqueMults.map((m) => {
            const count = table.filter((x) => x === m).length;
            const active = lastMult === m;
            return (
              <div
                key={m}
                className={`px-3 py-2 rounded-lg border text-center min-w-[70px] transition-colors ${
                  active ? 'border-[#E5A93C] bg-[#26221C]' : 'border-[#2B2722] bg-[#1A1815]'
                }`}
              >
                <div className="flex items-center justify-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: segColor(m) }} />
                  <span className="font-mono text-xs font-bold text-[#F4F0E8] tabular-nums">{m}×</span>
                </div>
                <div className="text-[10px] text-[#8F877B] font-mono tabular-nums mt-0.5">
                  {((count / segments) * 100).toFixed(0)}%
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
