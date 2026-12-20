import { X, Wallet, RotateCcw, Plus } from 'lucide-react';
import { formatMoney } from '../engine/math';

export function WalletModal({
  open,
  onClose,
  balance,
  totalWagered,
  totalWon,
  totalBets,
  onAddFunds,
  onResetBankroll,
  allowFreeRefills = true,
  startingBalance = 10000,
}: {
  open: boolean;
  onClose: () => void;
  balance: number;
  totalWagered: number;
  totalWon: number;
  totalBets: number;
  onAddFunds: (amount: number) => void;
  onResetBankroll: () => void;
  allowFreeRefills?: boolean;
  startingBalance?: number;
}) {
  if (!open) return null;

  const netProfit = totalWon - totalWagered;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Play Wallet"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl bg-[#1A1815] border border-[#353029] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#2B2722]">
          <div className="flex items-center gap-2.5">
            <Wallet className="w-5 h-5 text-[#E5A93C]" />
            <h2 className="font-display font-semibold text-base text-[#F4F0E8]">Play Wallet</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wallet modal"
            className="p-1.5 rounded-md text-[#A39A8C] hover:text-[#F4F0E8] hover:bg-[#26221D] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-5">
          <div className="rounded-lg bg-[#12100E] border border-[#2B2722] p-4 flex flex-col gap-1">
            <span className="text-xs text-[#A39A8C]">Available Play Balance</span>
            <span className="font-display font-bold text-3xl text-[#F4F0E8] tabular-nums">
              {formatMoney(balance)}
            </span>
            <span className="text-[11px] text-[#787064]">Free virtual credits saved locally on this device.</span>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-lg bg-[#151310] border border-[#26221D] p-3">
              <div className="text-[11px] text-[#8F877B] mb-1">Rounds</div>
              <div className="font-mono font-semibold text-sm text-[#F4F0E8] tabular-nums">{totalBets}</div>
            </div>
            <div className="rounded-lg bg-[#151310] border border-[#26221D] p-3">
              <div className="text-[11px] text-[#8F877B] mb-1">Wagered</div>
              <div className="font-mono font-semibold text-sm text-[#F4F0E8] tabular-nums">
                {formatMoney(totalWagered)}
              </div>
            </div>
            <div className="rounded-lg bg-[#151310] border border-[#26221D] p-3">
              <div className="text-[11px] text-[#8F877B] mb-1">Net P&L</div>
              <div
                className={`font-mono font-semibold text-sm tabular-nums ${
                  netProfit >= 0 ? 'text-[#2EC486]' : 'text-[#E55B4D]'
                }`}
              >
                {netProfit >= 0 ? '+' : ''}
                {formatMoney(netProfit)}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs text-[#A39A8C] font-medium">Top Up Free Credits</span>
            {allowFreeRefills ? (
              <div className="grid grid-cols-3 gap-2">
                {[500, 1000, 5000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => onAddFunds(amt)}
                    className="py-2.5 rounded-lg bg-[#E5A93C] hover:bg-[#F4C364] text-[#11100E] text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />${amt.toLocaleString()}
                  </button>
                ))}
              </div>
            ) : (
              <div className="rounded-lg bg-[#151310] border border-[#2B2722] px-3 py-2.5 text-xs text-[#8F877B]">
                Free wallet refills are currently disabled by the admin.
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onResetBankroll}
            className="w-full py-2.5 rounded-lg bg-[#26221D] hover:bg-[#322D26] border border-[#38332C] text-xs font-medium text-[#D5CEC2] flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Balance to {formatMoney(startingBalance)}
          </button>
        </div>
      </div>
    </div>
  );
}
