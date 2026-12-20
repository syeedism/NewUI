import { useState } from 'react';
import { PackageOpen, Sparkles } from 'lucide-react';
import type { GameComponentProps } from '../types/gameProps';
import {
  PACK_TIERS,
  type PackItem,
  type PackTier,
  openPackOutcome,
} from '../engine/mathExtended';
import { BetPanel, FieldLabel, SegmentedControl } from '../components/BetPanel';
import { sound } from '../utils/audio';

export function PacksGame({ balance, nextNonce, placeWager, settleBet }: GameComponentProps) {
  const [betAmount, setBetAmount] = useState(25);
  const [tier, setTier] = useState<PackTier>('gold');
  const [opening, setOpening] = useState(false);
  const [pulled, setPulled] = useState<PackItem | null>(null);

  const items = PACK_TIERS[tier].items;

  const openPack = () => {
    if (opening || betAmount <= 0 || betAmount > balance) return;
    if (!placeWager(betAmount)) return;
    const seeds = nextNonce();
    const res = openPackOutcome(tier, seeds.serverSeed, seeds.clientSeed, seeds.nonce);
    setOpening(true);
    setPulled(null);
    sound.card();

    setTimeout(() => {
      setOpening(false);
      setPulled(res);
      if (res.multiplier >= 3) sound.bigWin();
      else if (res.multiplier >= 1) sound.win();
      else sound.lose();
      const payout = Math.round(betAmount * res.multiplier * 100) / 100;
      settleBet({
        game: 'packs',
        betAmount,
        payout,
        multiplier: res.multiplier,
        won: res.multiplier >= 1,
        summary: `${PACK_TIERS[tier].label} pack → ${res.name} (${res.multiplier}×)`,
        nonce: seeds.nonce,
        clientSeed: seeds.clientSeed,
        serverSeedHash: seeds.serverSeedHash,
      });
    }, 480);
  };

  return (
    <div className="flex flex-col-reverse flex-1 min-h-[540px] rounded-xl overflow-hidden border border-[#2B2722] bg-[#14120F]">
      <BetPanel
        balance={balance}
        betAmount={betAmount}
        onBetAmountChange={setBetAmount}
        disabled={opening}
        primaryLabel={opening ? 'Opening...' : `Open ${PACK_TIERS[tier].label} Pack`}
        onPrimaryClick={openPack}
        primaryDisabled={opening || betAmount <= 0 || betAmount > balance}
        profitPreview={betAmount * (Math.max(...items.map((i) => i.multiplier)) - 1)}
        footerNote="99.0% RTP · Tear sealed foil packs across four tiers for calibrated artifact rarities."
      >
        <div>
          <FieldLabel label="Pack Tier" />
          <SegmentedControl
            disabled={opening}
            value={tier}
            onChange={(v) => {
              setTier(v);
              setPulled(null);
            }}
            options={[
              { value: 'bronze', label: 'Bronze' },
              { value: 'silver', label: 'Silver' },
              { value: 'gold', label: 'Gold' },
              { value: 'obsidian', label: 'Obsidian' },
            ]}
          />
        </div>
      </BetPanel>

      <div className="flex-1 flex flex-col items-center justify-between p-6 sm:p-10 gap-8 min-w-0">
        <div className="my-auto flex flex-col items-center">
          {pulled && !opening ? (
            <div
              className="w-56 h-72 rounded-2xl border-2 p-5 flex flex-col items-center justify-between text-center bg-[#1C1A16] shadow-2xl animate-aurum-pop"
              style={{ borderColor: pulled.color }}
            >
              <span
                className="text-[11px] font-medium uppercase tracking-widest"
                style={{ color: pulled.color }}
              >
                {pulled.rarity}
              </span>
              <Sparkles className="w-16 h-16" style={{ color: pulled.color }} />
              <div>
                <div className="font-display font-bold text-lg text-[#F4F0E8]">{pulled.name}</div>
                <div className="font-mono font-bold text-2xl mt-1 tabular-nums" style={{ color: pulled.color }}>
                  {pulled.multiplier}×
                </div>
              </div>
            </div>
          ) : (
            <div
              className={`w-56 h-72 rounded-2xl border-2 border-[#E5A93C]/70 bg-gradient-to-br from-[#2B261E] via-[#1D1A16] to-[#12100E] flex flex-col items-center justify-center gap-4 shadow-2xl ${
                opening ? 'animate-aurum-shake' : ''
              }`}
            >
              <PackageOpen className="w-16 h-16 text-[#E5A93C]" />
              <div className="font-display font-bold text-lg text-[#F4F0E8]">{PACK_TIERS[tier].label} Pack</div>
              <div className="text-xs text-[#8F877B]">{opening ? 'Tearing foil seal...' : 'Sealed & ready'}</div>
            </div>
          )}
        </div>

        {/* Tier Loot Table */}
        <div className="grid grid-cols-5 gap-2 w-full max-w-xl">
          {items.map((item) => {
            const active = pulled?.name === item.name;
            return (
              <div
                key={item.name}
                className={`rounded-lg border p-2.5 text-center transition-colors ${
                  active ? 'bg-[#26221C] border-[#E5A93C]' : 'bg-[#1A1815] border-[#2B2722]'
                }`}
              >
                <div className="font-mono text-xs font-bold tabular-nums" style={{ color: item.color }}>
                  {item.multiplier}×
                </div>
                <div className="text-[10px] text-[#A39A8C] truncate mt-0.5">{item.name}</div>
                <div className="text-[10px] font-mono text-[#787064] tabular-nums">
                  {(item.probability * 100).toFixed(1)}%
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
