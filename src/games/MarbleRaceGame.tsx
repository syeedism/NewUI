import { useEffect, useRef, useState } from 'react';
import type { GameComponentProps } from '../types/gameProps';
import { MARBLE_COLORS, generateMarbleWinner } from '../engine/mathExtended';
import { BetPanel, FieldLabel } from '../components/BetPanel';
import { sound } from '../utils/audio';

export function MarbleRaceGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [pick, setPick] = useState<number>(0);
  const [racing, setRacing] = useState(false);
  const [winner, setWinner] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const positionsRef = useRef([0, 0, 0, 0]);
  const rafRef = useRef(0);

  const drawTrack = (positions: number[]) => {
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

    const padL = 68;
    const padR = 54;
    const trackW = w - padL - padR;
    const laneH = h / 5;

    // Finish line
    const fx = padL + trackW;
    ctx.strokeStyle = '#E5A93C';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(fx, 24);
    ctx.lineTo(fx, h - 24);
    ctx.stroke();
    ctx.setLineDash([]);

    MARBLE_COLORS.forEach((m, i) => {
      const cy = laneH * (i + 1);
      // Track groove
      ctx.fillStyle = '#1E1B17';
      ctx.strokeStyle = pick === i ? m.hex : '#2D2922';
      ctx.lineWidth = pick === i ? 2 : 1;
      ctx.beginPath();
      ctx.roundRect(padL - 12, cy - 18, trackW + 24, 36, 18);
      ctx.fill();
      ctx.stroke();

      // Label
      ctx.fillStyle = m.hex;
      ctx.font = '600 12px "DM Sans", sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(m.name, padL - 20, cy);

      // Marble
      const mx = padL + Math.min(1, positions[i]) * trackW;
      const grad = ctx.createRadialGradient(mx - 4, cy - 4, 2, mx, cy, 14);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.35, m.hex);
      grad.addColorStop(1, m.dark);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(mx, cy, 13, 0, Math.PI * 2);
      ctx.fill();
    });
  };

  useEffect(() => {
    drawTrack(positionsRef.current);
    return () => cancelAnimationFrame(rafRef.current);
  }, [pick]);

  const startRace = () => {
    if (racing || betAmount <= 0 || betAmount > balance) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    const { winner: winId, order } = generateMarbleWinner(seeds.serverSeed, seeds.clientSeed, seeds.nonce);
    setRacing(true);
    setWinner(null);
    positionsRef.current = [0, 0, 0, 0];
    sound.click();

    const finishTimes: Record<number, number> = {};
    order.forEach((id, rank) => {
      finishTimes[id] = 2.6 + rank * 0.28;
    });

    const startT = performance.now();
    const maxDur = 3.5;

    const loop = (now: number) => {
      const elapsed = (now - startT) / 1000;
      const nextPos = [0, 1, 2, 3].map((id) => {
        const p = Math.min(1, elapsed / finishTimes[id]);
        const wobble = p < 1 ? Math.sin(elapsed * (6 + id) + id) * 0.03 * (1 - p) : 0;
        return Math.max(0, Math.min(1, p + wobble));
      });
      positionsRef.current = nextPos;
      drawTrack(nextPos);

      if (elapsed < maxDur && nextPos[winId] < 1) {
        rafRef.current = requestAnimationFrame(loop);
      } else {
        setRacing(false);
        setWinner(winId);
        const won = winId === pick;
        if (won) sound.bigWin();
        else sound.lose();
        const payout = won ? Math.round(betAmount * 3.96 * 100) / 100 : 0;
        settleBet({
          game: 'marblerace',
          betAmount,
          payout,
          multiplier: won ? 3.96 : 0,
          won,
          summary: `${MARBLE_COLORS[winId].name} won (picked ${MARBLE_COLORS[pick].name})`,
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
        disabled={racing}
        primaryLabel={racing ? 'Racing...' : `Race ${MARBLE_COLORS[pick].name} (3.96×)`}
        onPrimaryClick={startRace}
        primaryDisabled={racing || betAmount <= 0 || betAmount > balance}
        profitPreview={betAmount * 2.96}
        footerNote="99.0% RTP · Four metallic marbles race down the chute. Exact winner pays 3.96×."
      >
        <div>
          <FieldLabel label="Pick Your Marble" />
          <div className="grid grid-cols-2 gap-2">
            {MARBLE_COLORS.map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={racing}
                onClick={() => setPick(m.id)}
                className={`py-2.5 px-3 rounded-lg border flex items-center gap-2 text-xs font-semibold cursor-pointer transition-colors ${
                  pick === m.id
                    ? 'bg-[#2A2621] border-[#E5A93C] text-[#F4F0E8]'
                    : 'bg-[#1D1B17] border-[#302C26] text-[#A39A8C] hover:text-[#F4F0E8]'
                }`}
              >
                <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: m.hex }} />
                {m.name}
              </button>
            ))}
          </div>
        </div>
      </BetPanel>

      <div className="flex-1 flex flex-col p-4 sm:p-6 gap-4 min-w-0 justify-center">
        <div className="w-full h-[360px] rounded-xl overflow-hidden border border-[#26221D]">
          <canvas ref={canvasRef} data-testid="marble-canvas" className="w-full h-full block" />
        </div>
        <div className="text-center text-sm font-medium text-[#A39A8C]">
          {winner !== null ? (
            <span className={winner === pick ? 'text-[#2EC486]' : 'text-[#E55B4D]'}>
              {MARBLE_COLORS[winner].name} crossed first — {winner === pick ? 'Won 3.96×!' : 'Better luck next race'}
            </span>
          ) : (
            'Pick a marble and launch the race'
          )}
        </div>
      </div>
    </div>
  );
}
