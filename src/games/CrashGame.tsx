import { useEffect, useRef, useState } from 'react';
import type { GameComponentProps } from '../types/gameProps';
import {
  crashMultiplierAtElapsed,
  crashMultiplierSmooth,
  formatMoney,
  formatMultiplier,
  generateCrashPoint,
} from '../engine/math';
import { BetPanel, FieldLabel } from '../components/BetPanel';
import { sound } from '../utils/audio';

type Phase = 'idle' | 'flying' | 'crashed' | 'cashed';

export function CrashGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [autoCashout, setAutoCashout] = useState(2.0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [displayMult, setDisplayMult] = useState(1.0);
  const [cashedAt, setCashedAt] = useState<number | null>(null);
  const [crashPoint, setCrashPoint] = useState<number>(1.0);
  const [history, setHistory] = useState<number[]>([2.41, 1.18, 4.82, 1.67, 12.04, 1.09, 3.15, 2.02]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const targetCrashRef = useRef<number>(1.0);
  const activeBetRef = useRef<{
    amount: number;
    nonce: number;
    clientSeed: string;
    serverSeedHash: string;
    autoCash: number;
    cashed: boolean;
  } | null>(null);
  const particlesRef = useRef<{ x: number; y: number; vx: number; vy: number; life: number; color: string }[]>([]);
  const phaseRef = useRef<Phase>('idle');
  const multRef = useRef<number>(1.0);

  const settleRound = (finalMult: number, won: boolean, crashedAt: number) => {
    const bet = activeBetRef.current;
    if (!bet) return;
    const payout = won ? Math.round(bet.amount * finalMult * 100) / 100 : 0;
    settleBet({
      game: 'crash',
      betAmount: bet.amount,
      payout,
      multiplier: won ? finalMult : 0,
      won,
      summary: won ? `Cashed at ${formatMultiplier(finalMult)} (Crash ${formatMultiplier(crashedAt)})` : `Crashed at ${formatMultiplier(crashedAt)}`,
      nonce: bet.nonce,
      clientSeed: bet.clientSeed,
      serverSeedHash: bet.serverSeedHash,
    });
    activeBetRef.current = null;
  };

  const spawnExplosion = (x: number, y: number) => {
    const arr = particlesRef.current;
    arr.length = 0;
    for (let i = 0; i < 34; i++) {
      const ang = (Math.PI * 2 * i) / 34 + (Math.random() - 0.5) * 0.2;
      const spd = 80 + Math.random() * 240;
      arr.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 1,
        color: i % 3 === 0 ? '#F4C364' : '#E55B4D',
      });
    }
  };

  const drawCanvas = (elapsedSec: number, currentMult: number, st: Phase) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(260, Math.floor(rect.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Background
    ctx.fillStyle = '#14120F';
    ctx.fillRect(0, 0, w, h);

    const padL = 56;
    const padB = 38;
    const padT = 28;
    const padR = 30;
    const gw = w - padL - padR;
    const gh = h - padT - padB;

    const maxT = Math.max(6, elapsedSec * 1.18);
    const maxM = Math.max(2.2, currentMult * 1.25);

    // Grid lines
    ctx.strokeStyle = '#24211D';
    ctx.lineWidth = 1;
    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#787064';

    const ySteps = 4;
    for (let i = 0; i <= ySteps; i++) {
      const mVal = 1 + ((maxM - 1) * i) / ySteps;
      const y = padT + gh - (i / ySteps) * gh;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + gw, y);
      ctx.stroke();
      ctx.textAlign = 'right';
      ctx.fillText(`${mVal.toFixed(1)}×`, padL - 10, y + 4);
    }

    const xSteps = 4;
    for (let i = 0; i <= xSteps; i++) {
      const tVal = (maxT * i) / xSteps;
      const x = padL + (i / xSteps) * gw;
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + gh);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillText(`${tVal.toFixed(0)}s`, x, padT + gh + 20);
    }

    // Axes
    ctx.strokeStyle = '#363129';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + gh);
    ctx.lineTo(padL + gw, padT + gh);
    ctx.stroke();

    // Curve
    if (elapsedSec > 0 || st !== 'idle') {
      const samples = 64;
      const lineColor = st === 'crashed' ? '#E55B4D' : st === 'cashed' ? '#2EC486' : '#E5A93C';
      const fillTop = st === 'crashed' ? 'rgba(229,91,77,0.22)' : st === 'cashed' ? 'rgba(46,196,134,0.22)' : 'rgba(229,169,60,0.24)';

      let endX = padL;
      let endY = padT + gh;

      ctx.beginPath();
      for (let i = 0; i <= samples; i++) {
        const t = (elapsedSec * i) / samples;
        const m = crashMultiplierSmooth(t);
        const px = padL + (t / maxT) * gw;
        const py = padT + gh - ((m - 1) / (maxM - 1)) * gh;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
        endX = px;
        endY = py;
      }
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Area gradient
      ctx.lineTo(endX, padT + gh);
      ctx.lineTo(padL, padT + gh);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, padT, 0, padT + gh);
      grad.addColorStop(0, fillTop);
      grad.addColorStop(1, 'rgba(20,18,15,0)');
      ctx.fillStyle = grad;
      ctx.fill();

      // Head marker / rocket arrow
      if (st !== 'crashed') {
        const prevT = Math.max(0, elapsedSec - 0.12);
        const prevM = crashMultiplierSmooth(prevT);
        const px0 = padL + (prevT / maxT) * gw;
        const py0 = padT + gh - ((prevM - 1) / (maxM - 1)) * gh;
        const angle = Math.atan2(endY - py0, endX - px0);

        ctx.save();
        ctx.translate(endX, endY);
        ctx.rotate(angle);
        ctx.fillStyle = lineColor;
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(-10, -7);
        ctx.lineTo(-5, 0);
        ctx.lineTo(-10, 7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        // Particles
        for (const p of particlesRef.current) {
          if (p.life <= 0) continue;
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3.5 * p.life + 1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }
  };

  useEffect(() => {
    drawCanvas(0, 1, 'idle');
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  const handleStart = () => {
    if (betAmount <= 0 || betAmount > balance) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    const cp = generateCrashPoint(seeds.serverSeed, seeds.clientSeed, seeds.nonce);
    targetCrashRef.current = cp;
    setCrashPoint(cp);
    setCashedAt(null);
    setDisplayMult(1.0);
    multRef.current = 1.0;
    phaseRef.current = 'flying';
    setPhase('flying');
    activeBetRef.current = {
      amount: betAmount,
      nonce: seeds.nonce,
      clientSeed: seeds.clientSeed,
      serverSeedHash: seeds.serverSeedHash,
      autoCash: autoCashout >= 1.01 ? autoCashout : 0,
      cashed: false,
    };
    sound.click();
    startTimeRef.current = performance.now();

    const step = (now: number) => {
      const elapsed = (now - startTimeRef.current) / 1000;
      const m = crashMultiplierAtElapsed(elapsed);
      multRef.current = m;

      const bet = activeBetRef.current;
      // Check auto cashout
      if (bet && !bet.cashed && bet.autoCash >= 1.01 && m >= bet.autoCash && bet.autoCash <= targetCrashRef.current) {
        bet.cashed = true;
        setCashedAt(bet.autoCash);
        setDisplayMult(bet.autoCash);
        phaseRef.current = 'cashed';
        setPhase('cashed');
        sound.cashout();
        settleRound(bet.autoCash, true, targetCrashRef.current);
        setHistory((prev) => [targetCrashRef.current, ...prev.slice(0, 11)]);
        drawCanvas(elapsed, bet.autoCash, 'cashed');
        return;
      }

      // Check crash
      if (m >= targetCrashRef.current) {
        const finalCp = targetCrashRef.current;
        setDisplayMult(finalCp);
        phaseRef.current = 'crashed';
        setPhase('crashed');
        sound.crash();
        const canvas = canvasRef.current;
        if (canvas) {
          const rect = canvas.getBoundingClientRect();
          const padL = 56, padB = 38, padT = 28, padR = 30;
          const gw = rect.width - padL - padR;
          const gh = rect.height - padT - padB;
          const maxT = Math.max(6, elapsed * 1.18);
          const maxM = Math.max(2.2, finalCp * 1.25);
          spawnExplosion(padL + (elapsed / maxT) * gw, padT + gh - ((finalCp - 1) / (maxM - 1)) * gh);
        }
        if (bet && !bet.cashed) {
          settleRound(0, false, finalCp);
        }
        setHistory((prev) => [finalCp, ...prev.slice(0, 11)]);
        // Animate explosion particles briefly
        let last = performance.now();
        const explodeLoop = (t: number) => {
          const dt = Math.min(0.05, (t - last) / 1000);
          last = t;
          let alive = false;
          for (const p of particlesRef.current) {
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.life -= dt * 1.8;
            if (p.life > 0) alive = true;
          }
          drawCanvas(elapsed, finalCp, 'crashed');
          if (alive) rafRef.current = requestAnimationFrame(explodeLoop);
        };
        rafRef.current = requestAnimationFrame(explodeLoop);
        return;
      }

      setDisplayMult(m);
      drawCanvas(elapsed, m, 'flying');
      rafRef.current = requestAnimationFrame(step);
    };

    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(step);
  };

  const handleCashout = () => {
    if (phaseRef.current !== 'flying') return;
    const bet = activeBetRef.current;
    if (!bet || bet.cashed) return;
    bet.cashed = true;
    const m = Math.max(1.01, multRef.current);
    cancelAnimationFrame(rafRef.current);
    setCashedAt(m);
    setDisplayMult(m);
    phaseRef.current = 'cashed';
    setPhase('cashed');
    sound.cashout();
    settleRound(m, true, targetCrashRef.current);
    setHistory((prev) => [targetCrashRef.current, ...prev.slice(0, 11)]);
    const elapsed = (performance.now() - startTimeRef.current) / 1000;
    drawCanvas(elapsed, m, 'cashed');
  };

  const isFlying = phase === 'flying';

  return (
    <div className="flex flex-col-reverse flex-1 min-h-[540px] rounded-xl overflow-hidden border border-[#2B2722] bg-[#14120F]">
      <BetPanel
        balance={balance}
        betAmount={betAmount}
        onBetAmountChange={setBetAmount}
        disabled={isFlying}
        primaryLabel={
          isFlying
            ? `Cashout ${formatMoney(betAmount * displayMult)}`
            : 'Launch Round'
        }
        primaryVariant={isFlying ? 'jade' : 'gold'}
        onPrimaryClick={isFlying ? handleCashout : handleStart}
        primaryDisabled={!isFlying && (betAmount <= 0 || betAmount > balance)}
        profitPreview={autoCashout >= 1.01 ? betAmount * (autoCashout - 1) : undefined}
        footerNote="99.0% RTP · Exponential curve backed by SHA-256 crash points. Cash out manually or set an auto-cashout target."
      >
        <div>
          <FieldLabel label="Auto Cashout (×)" right={autoCashout >= 1.01 ? `${(99 / autoCashout).toFixed(2)}% chance` : 'Off'} />
          <div className="flex items-center rounded-lg bg-[#12100E] border border-[#302C26] focus-within:border-[#E5A93C] px-3 py-2">
            <input
              type="number"
              min={1.01}
              step={0.1}
              disabled={isFlying}
              value={autoCashout}
              onChange={(e) => setAutoCashout(Math.max(0, parseFloat(e.target.value) || 0))}
              className="flex-1 bg-transparent text-sm font-mono font-semibold text-[#F4F0E8] tabular-nums outline-none"
            />
            <span className="text-xs font-mono text-[#E5A93C]">×</span>
          </div>
        </div>
      </BetPanel>

      <div className="flex-1 flex flex-col p-4 sm:p-5 gap-3 min-w-0">
        {/* History ribbon */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {history.map((h, idx) => (
            <span
              key={idx}
              className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold tabular-nums shrink-0 ${
                h >= 2
                  ? 'bg-[#2EC486]/15 text-[#2EC486]'
                  : h >= 1.5
                  ? 'bg-[#E5A93C]/15 text-[#E5A93C]'
                  : 'bg-[#24211D] text-[#A39A8C]'
              }`}
            >
              {h.toFixed(2)}×
            </span>
          ))}
        </div>

        {/* Canvas Stage */}
        <div className="relative w-full h-[340px] sm:h-[390px] lg:h-[410px] rounded-xl overflow-hidden border border-[#26221D] bg-[#14120F]">
          <canvas ref={canvasRef} data-testid="crash-canvas" className="absolute inset-0 w-full h-full block" />
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none pb-8">
            <div
              className={`font-display font-bold text-5xl sm:text-7xl tabular-nums tracking-tight transition-colors ${
                phase === 'crashed'
                  ? 'text-[#E55B4D] animate-aurum-shake'
                  : phase === 'cashed'
                  ? 'text-[#2EC486] animate-aurum-pop'
                  : 'text-[#F4F0E8]'
              }`}
            >
              {displayMult.toFixed(2)}×
            </div>
            <div className="text-xs sm:text-sm font-medium mt-2 text-[#A39A8C]">
              {phase === 'idle' && 'Set your bet and launch the round'}
              {phase === 'flying' && `Current payout ${formatMoney(betAmount * displayMult)}`}
              {phase === 'cashed' && cashedAt !== null && `Cashed out at ${cashedAt.toFixed(2)}× · Round ended ${crashPoint.toFixed(2)}×`}
              {phase === 'crashed' && `Crashed at ${crashPoint.toFixed(2)}×`}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
