import { useState } from 'react';
import { Flame, Check } from 'lucide-react';
import type { GameComponentProps } from '../types/gameProps';
import { formatMoney, formatMultiplier } from '../engine/math';
import { calcRussianMultiplier, generateBulletChambers } from '../engine/mathExtended';
import { BetPanel, FieldLabel, SegmentedControl } from '../components/BetPanel';
import { sound } from '../utils/audio';

export function RussianRouletteGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [bullets, setBullets] = useState<number>(1);
  const [active, setActive] = useState(false);
  const [loaded, setLoaded] = useState<number[]>([]);
  const [fired, setFired] = useState<number[]>([]);
  const [rotDeg, setRotDeg] = useState(0);
  const [dead, setDead] = useState(false);
  const [roundMeta, setRoundMeta] = useState<{
    amount: number;
    bullets: number;
    nonce: number;
    clientSeed: string;
    serverSeedHash: string;
  } | null>(null);

  const curBullets = roundMeta ? roundMeta.bullets : bullets;
  const survived = fired.filter((i) => !loaded.includes(i)).length;
  const currentMult = calcRussianMultiplier(curBullets, survived);
  const nextMult = calcRussianMultiplier(curBullets, Math.min(6 - curBullets, survived + 1));

  const startRound = () => {
    if (active || betAmount <= 0 || betAmount > balance) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    setLoaded(generateBulletChambers(bullets, seeds.serverSeed, seeds.clientSeed, seeds.nonce));
    setFired([]);
    setDead(false);
    setActive(true);
    setRotDeg((r) => r + 360);
    setRoundMeta({
      amount: betAmount,
      bullets,
      nonce: seeds.nonce,
      clientSeed: seeds.clientSeed,
      serverSeedHash: seeds.serverSeedHash,
    });
    sound.tick(1.3);
  };

  const pullTrigger = () => {
    if (!active || !roundMeta) return;
    const nextIdx = fired.length;
    if (nextIdx >= 6) return;
    setRotDeg((r) => r + 60);
    const nextFired = [...fired, nextIdx];
    setFired(nextFired);

    if (loaded.includes(nextIdx)) {
      setDead(true);
      setActive(false);
      sound.crash();
      settleBet({
        game: 'russian',
        betAmount: roundMeta.amount,
        payout: 0,
        multiplier: 0,
        won: false,
        summary: `Chamber ${nextIdx + 1} fired (${roundMeta.bullets} loaded)`,
        nonce: roundMeta.nonce,
        clientSeed: roundMeta.clientSeed,
        serverSeedHash: roundMeta.serverSeedHash,
      });
      return;
    }

    const s = nextFired.length;
    sound.tick(1.5 + s * 0.1);
    if (s >= 6 - roundMeta.bullets) {
      const m = calcRussianMultiplier(roundMeta.bullets, s);
      const payout = Math.round(roundMeta.amount * m * 100) / 100;
      setActive(false);
      sound.bigWin();
      settleBet({
        game: 'russian',
        betAmount: roundMeta.amount,
        payout,
        multiplier: m,
        won: true,
        summary: `Cleared all ${s} safe chambers (${formatMultiplier(m)})`,
        nonce: roundMeta.nonce,
        clientSeed: roundMeta.clientSeed,
        serverSeedHash: roundMeta.serverSeedHash,
      });
    }
  };

  const cashout = () => {
    if (!active || !roundMeta || survived === 0) return;
    const payout = Math.round(roundMeta.amount * currentMult * 100) / 100;
    setActive(false);
    sound.cashout();
    settleBet({
      game: 'russian',
      betAmount: roundMeta.amount,
      payout,
      multiplier: currentMult,
      won: true,
      summary: `Cashed after ${survived} clicks (${formatMultiplier(currentMult)})`,
      nonce: roundMeta.nonce,
      clientSeed: roundMeta.clientSeed,
      serverSeedHash: roundMeta.serverSeedHash,
    });
  };

  const ended = !active && fired.length > 0;

  return (
    <div className="flex flex-col-reverse flex-1 min-h-[540px] rounded-xl overflow-hidden border border-[#2B2722] bg-[#14120F]">
      <BetPanel
        balance={balance}
        betAmount={betAmount}
        onBetAmountChange={setBetAmount}
        disabled={active}
        primaryLabel={
          active
            ? survived > 0
              ? `Cashout ${formatMoney(roundMeta!.amount * currentMult)}`
              : 'Pull Trigger'
            : 'Spin Cylinder'
        }
        primaryVariant={active && survived > 0 ? 'jade' : 'gold'}
        onPrimaryClick={active ? (survived > 0 ? cashout : pullTrigger) : startRound}
        primaryDisabled={!active && (betAmount <= 0 || betAmount > balance)}
        secondaryAction={
          active ? { label: `Pull Trigger → ${formatMultiplier(nextMult)}`, onClick: pullTrigger } : undefined
        }
        profitPreview={active ? roundMeta!.amount * Math.max(0, currentMult - 1) : betAmount * (nextMult - 1)}
        footerNote="99.0% RTP · Load 1–5 rounds into a 6-chamber cylinder. Pull step by step or cash out."
      >
        <div>
          <FieldLabel label="Loaded Rounds" right={`${6 - bullets} safe`} />
          <SegmentedControl
            disabled={active}
            value={bullets}
            onChange={(v) => setBullets(v)}
            options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: String(n) }))}
          />
        </div>
      </BetPanel>

      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 gap-8 min-w-0">
        {/* Cylinder */}
        <div className="relative">
          <div className="absolute -top-4 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[8px] border-r-[8px] border-t-[12px] border-l-transparent border-r-transparent border-t-[#E5A93C] z-20" />
          <div
            className={`w-64 h-64 sm:w-72 sm:h-72 rounded-full bg-gradient-to-br from-[#353029] via-[#221F1B] to-[#151310] border-4 border-[#E5A93C]/70 shadow-2xl relative transition-transform duration-500 ease-out ${
              dead ? 'animate-aurum-shake border-[#E55B4D]' : ''
            }`}
            style={{ transform: `rotate(-${rotDeg}deg)` }}
          >
            {Array.from({ length: 6 }, (_, i) => {
              const ang = (i * Math.PI) / 3 - Math.PI / 2;
              const cx = 50 + Math.cos(ang) * 31;
              const cy = 50 + Math.sin(ang) * 31;
              const isFired = fired.includes(i);
              const isLive = loaded.includes(i);
              const reveal = ended || isFired;
              return (
                <div
                  key={i}
                  style={{ left: `${cx}%`, top: `${cy}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 flex items-center justify-center ${
                    reveal && isLive
                      ? 'bg-[#361B18] border-[#E55B4D] text-[#E55B4D]'
                      : isFired
                      ? 'bg-[#1D2B24] border-[#2EC486] text-[#2EC486]'
                      : 'bg-[#11100E] border-[#433D34]'
                  }`}
                >
                  {reveal && isLive && <Flame className="w-6 h-6" />}
                  {isFired && !isLive && <Check className="w-6 h-6" />}
                </div>
              );
            })}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#E5A93C] border-2 border-[#FCE3A1]" />
          </div>
        </div>

        <div className="text-center">
          <div className={`font-display font-bold text-3xl tabular-nums ${dead ? 'text-[#E55B4D]' : 'text-[#F4F0E8]'}`}>
            {dead ? 'BANG!' : formatMultiplier(currentMult)}
          </div>
          <div className="text-xs text-[#8F877B] mt-1">
            {active
              ? `${survived} safe pull${survived === 1 ? '' : 's'} · Next chamber pays ${formatMultiplier(nextMult)}`
              : 'Spin the cylinder to start a round'}
          </div>
        </div>
      </div>
    </div>
  );
}
