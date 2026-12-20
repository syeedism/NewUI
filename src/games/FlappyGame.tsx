import { useEffect, useRef, useState } from 'react';
import type { GameComponentProps } from '../types/gameProps';
import { formatMoney, formatMultiplier } from '../engine/math';
import {
  FLAPPY_CONFIG,
  type ArcadeDifficulty,
  calcFlappyMultiplier,
  generateFlappyCrashGate,
} from '../engine/mathExtended';
import { BetPanel, FieldLabel, SegmentedControl } from '../components/BetPanel';
import { sound } from '../utils/audio';

export function FlappyGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [difficulty, setDifficulty] = useState<ArcadeDifficulty>('medium');
  const [phase, setPhase] = useState<'idle' | 'flying' | 'crashed' | 'cashed'>('idle');
  const [gatesPassed, setGatesPassed] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef(0);
  const crashGateRef = useRef(99);
  const gateRef = useRef(0);
  const activeBetRef = useRef<{
    amount: number;
    diff: ArcadeDifficulty;
    nonce: number;
    clientSeed: string;
    serverSeedHash: string;
    settled: boolean;
  } | null>(null);

  const curDiff = activeBetRef.current ? activeBetRef.current.diff : difficulty;
  const currentMult = calcFlappyMultiplier(curDiff, gatesPassed);

  const drawScene = (progress: number, crashed: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(260, Math.floor(rect.height));
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#14120F';
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal grid
    ctx.strokeStyle = '#201D19';
    ctx.lineWidth = 1;
    for (let y = 40; y < h; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const birdX = w * 0.24;
    const gateSpacing = 175;
    const gapSize = 110;

    // Gates
    const startGate = Math.floor(progress);
    for (let g = startGate - 1; g <= startGate + 5; g++) {
      if (g < 1) continue;
      const gx = birdX + (g - progress) * gateSpacing;
      if (gx < -60 || gx > w + 60) continue;
      const centerOffset = Math.sin(g * 1.7) * (h * 0.16);
      const gapY = h / 2 + centerOffset;
      const isCrashGate = g === crashGateRef.current;

      ctx.fillStyle = isCrashGate && crashed ? '#5A221C' : '#2C261F';
      ctx.strokeStyle = isCrashGate && crashed ? '#E55B4D' : '#E5A93C';
      ctx.lineWidth = 2;

      // Top pillar
      ctx.fillRect(gx - 18, 0, 36, Math.max(0, gapY - gapSize / 2));
      ctx.strokeRect(gx - 18, 0, 36, Math.max(0, gapY - gapSize / 2));
      // Bottom pillar
      ctx.fillRect(gx - 18, gapY + gapSize / 2, 36, h);
      ctx.strokeRect(gx - 18, gapY + gapSize / 2, 36, h);

      ctx.fillStyle = '#A39A8C';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(formatMultiplier(calcFlappyMultiplier(curDiff, g)), gx, gapY - gapSize / 2 - 10);
    }

    // Bird position smoothly threads gap center (or dips on crash)
    const nextGate = Math.max(1, Math.round(progress));
    const birdY = h / 2 + Math.sin(progress * 1.7) * (h * 0.16) + (crashed ? 32 : Math.sin(progress * Math.PI * 2) * 14);
    ctx.save();
    ctx.translate(birdX, birdY);
    ctx.rotate(crashed ? 0.65 : Math.cos(progress * Math.PI * 2) * 0.18);
    ctx.fillStyle = crashed ? '#E55B4D' : '#E5A93C';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#11100E';
    ctx.beginPath();
    ctx.arc(6, -4, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E55B4D';
    ctx.beginPath();
    ctx.moveTo(14, -2);
    ctx.lineTo(24, 2);
    ctx.lineTo(14, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    void nextGate;
  };

  useEffect(() => {
    drawScene(0, false);
    return () => cancelAnimationFrame(rafRef.current);
  }, [difficulty]);

  const startFlight = () => {
    if (phase === 'flying' || betAmount <= 0 || betAmount > balance) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    crashGateRef.current = generateFlappyCrashGate(difficulty, seeds.serverSeed, seeds.clientSeed, seeds.nonce);
    gateRef.current = 0;
    setGatesPassed(0);
    setPhase('flying');
    activeBetRef.current = {
      amount: betAmount,
      diff: difficulty,
      nonce: seeds.nonce,
      clientSeed: seeds.clientSeed,
      serverSeedHash: seeds.serverSeedHash,
      settled: false,
    };
    sound.click();

    const startT = performance.now();
    const speed = 1.05; // gates per second

    const loop = (now: number) => {
      const progress = ((now - startT) / 1000) * speed;
      const cleared = Math.floor(progress);

      if (progress >= crashGateRef.current - 0.15) {
        setPhase('crashed');
        sound.crash();
        drawScene(crashGateRef.current - 0.15, true);
        const bet = activeBetRef.current;
        if (bet && !bet.settled) {
          bet.settled = true;
          settleBet({
            game: 'flappy',
            betAmount: bet.amount,
            payout: 0,
            multiplier: 0,
            won: false,
            summary: `Hit pillar at gate ${crashGateRef.current}`,
            nonce: bet.nonce,
            clientSeed: bet.clientSeed,
            serverSeedHash: bet.serverSeedHash,
          });
        }
        return;
      }

      if (cleared > gateRef.current) {
        gateRef.current = cleared;
        setGatesPassed(cleared);
        sound.gem(Math.min(7, cleared));
      }
      drawScene(progress, false);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
  };

  const cashout = () => {
    const bet = activeBetRef.current;
    if (phase !== 'flying' || !bet || bet.settled || gateRef.current === 0) return;
    bet.settled = true;
    cancelAnimationFrame(rafRef.current);
    const m = calcFlappyMultiplier(bet.diff, gateRef.current);
    const payout = Math.round(bet.amount * m * 100) / 100;
    setPhase('cashed');
    sound.cashout();
    settleBet({
      game: 'flappy',
      betAmount: bet.amount,
      payout,
      multiplier: m,
      won: true,
      summary: `Cleared ${gateRef.current} gates (${formatMultiplier(m)})`,
      nonce: bet.nonce,
      clientSeed: bet.clientSeed,
      serverSeedHash: bet.serverSeedHash,
    });
  };

  return (
    <div className="flex flex-col-reverse flex-1 min-h-[540px] rounded-xl overflow-hidden border border-[#2B2722] bg-[#14120F]">
      <BetPanel
        balance={balance}
        betAmount={betAmount}
        onBetAmountChange={setBetAmount}
        disabled={phase === 'flying'}
        primaryLabel={
          phase === 'flying'
            ? gatesPassed > 0
              ? `Cashout ${formatMoney(betAmount * currentMult)}`
              : 'Threading Gate 1...'
            : 'Launch Flight'
        }
        primaryVariant={phase === 'flying' && gatesPassed > 0 ? 'jade' : phase === 'flying' ? 'muted' : 'gold'}
        onPrimaryClick={phase === 'flying' ? cashout : startFlight}
        primaryDisabled={phase === 'flying' ? gatesPassed === 0 : betAmount <= 0 || betAmount > balance}
        footerNote="99.0% RTP · Thread brass pillars to multiply your stake. Cash out before impact."
      >
        <div>
          <FieldLabel label="Difficulty" right={`${Math.round(FLAPPY_CONFIG[difficulty].surviveProb * 100)}% / gate`} />
          <SegmentedControl
            disabled={phase === 'flying'}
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

      <div className="flex-1 flex flex-col p-4 sm:p-5 gap-3 min-w-0">
        <div className="relative w-full h-[360px] sm:h-[400px] rounded-xl overflow-hidden border border-[#26221D]">
          <canvas ref={canvasRef} data-testid="flappy-canvas" className="absolute inset-0 w-full h-full block" />
          <div className="absolute top-4 left-4 pointer-events-none">
            <div
              className={`font-display font-bold text-4xl tabular-nums ${
                phase === 'crashed'
                  ? 'text-[#E55B4D]'
                  : phase === 'cashed'
                  ? 'text-[#2EC486]'
                  : 'text-[#F4F0E8]'
              }`}
            >
              {gatesPassed > 0 ? formatMultiplier(currentMult) : '1.00×'}
            </div>
            <div className="text-xs text-[#A39A8C]">Gates cleared: {gatesPassed}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
