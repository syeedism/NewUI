import { Children, ReactNode } from 'react';
import { formatMoney } from '../engine/math';

interface BetPanelProps {
  balance: number;
  betAmount: number;
  onBetAmountChange: (val: number) => void;
  disabled?: boolean;
  children?: ReactNode;
  primaryLabel: string;
  onPrimaryClick: () => void;
  primaryDisabled?: boolean;
  primaryVariant?: 'gold' | 'jade' | 'muted';
  secondaryAction?: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
  };
  profitPreview?: number;
  footerNote?: string;
}

export function BetPanel({
  balance,
  betAmount,
  onBetAmountChange,
  disabled = false,
  children,
  primaryLabel,
  onPrimaryClick,
  primaryDisabled = false,
  primaryVariant = 'gold',
  secondaryAction,
  profitPreview,
  footerNote,
}: BetPanelProps) {
  const safeSet = (val: number) => {
    if (!Number.isFinite(val)) return;
    const clamped = Math.max(0.1, Math.min(Math.max(0.1, balance), Math.round(val * 100) / 100));
    onBetAmountChange(clamped);
  };

  const btnClasses =
    primaryVariant === 'jade'
      ? 'bg-[#2EC486] hover:bg-[#3BD696] text-[#0E1612]'
      : primaryVariant === 'muted'
      ? 'bg-[#2B2722] text-[#8F877B] cursor-not-allowed'
      : 'bg-[#E5A93C] hover:bg-[#F4C364] text-[#11100E]';

  const hasControls = Children.toArray(children).length > 0;

  return (
    <section
      aria-label="Betting controls"
      className="w-full shrink-0 bg-[#1A1815] border-t border-[#2B2722] p-4 sm:p-5 flex flex-col gap-3.5"
    >
      <div
        className={`grid grid-cols-1 gap-4 lg:gap-5 lg:items-end ${
          hasControls
            ? 'lg:grid-cols-[minmax(260px,1.05fr)_minmax(240px,1.15fr)_minmax(220px,0.85fr)]'
            : 'lg:grid-cols-[minmax(280px,1.25fr)_minmax(240px,0.8fr)]'
        }`}
      >
        {/* Bet Amount */}
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex items-center justify-between text-xs text-[#A39A8C]">
            <label htmlFor="bet-amount-input" className="font-medium">
              Bet Amount
            </label>
            <span className="font-mono tabular-nums">{formatMoney(balance)}</span>
          </div>
          <div className="flex items-stretch rounded-lg bg-[#12100E] border border-[#302C26] focus-within:border-[#E5A93C] transition-colors overflow-hidden">
            <span className="flex items-center pl-3 text-sm font-mono text-[#E5A93C] select-none">$</span>
            <input
              id="bet-amount-input"
              type="number"
              min={0.1}
              step={1}
              disabled={disabled}
              value={betAmount}
              onChange={(e) => {
                const raw = parseFloat(e.target.value);
                onBetAmountChange(Number.isFinite(raw) ? Math.max(0, raw) : 0);
              }}
              className="flex-1 min-w-0 bg-transparent px-2 py-2.5 text-sm font-mono font-semibold text-[#F4F0E8] tabular-nums outline-none disabled:opacity-60"
            />
            <div className="flex items-center border-l border-[#2B2722]">
              <button
                type="button"
                disabled={disabled}
                onClick={() => safeSet(betAmount / 2)}
                className="px-2.5 h-full text-xs font-mono font-medium text-[#A39A8C] hover:text-[#F4F0E8] hover:bg-[#23201C] transition-colors disabled:opacity-40 cursor-pointer"
                aria-label="Halve bet"
              >
                ½
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => safeSet(betAmount * 2)}
                className="px-2.5 h-full text-xs font-mono font-medium text-[#A39A8C] hover:text-[#F4F0E8] hover:bg-[#23201C] border-l border-[#2B2722] transition-colors disabled:opacity-40 cursor-pointer"
                aria-label="Double bet"
              >
                2×
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => safeSet(balance)}
                className="px-2.5 h-full text-xs font-medium text-[#A39A8C] hover:text-[#F4F0E8] hover:bg-[#23201C] border-l border-[#2B2722] transition-colors disabled:opacity-40 cursor-pointer"
                aria-label="Max bet"
              >
                Max
              </button>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {[10, 50, 100, 500].map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={disabled || preset > balance}
                onClick={() => safeSet(preset)}
                className="py-1.5 rounded-md bg-[#23201C] hover:bg-[#2E2A25] text-[11px] font-mono text-[#C9C1B4] hover:text-[#F4F0E8] border border-[#302C26] transition-colors disabled:opacity-35 cursor-pointer"
              >
                ${preset}
              </button>
            ))}
          </div>
        </div>

        {/* Game-Specific Controls */}
        {hasControls && (
          <div className="flex flex-col justify-end gap-2.5 min-w-0">
            {children}
          </div>
        )}

        {/* Profit Preview & Actions */}
        <div className="flex flex-col gap-2 min-w-0">
          {profitPreview !== undefined && (
            <div className="flex items-center justify-between text-xs pb-0.5">
              <span className="text-[#A39A8C]">Total Profit on Win</span>
              <span className="font-mono font-semibold text-[#2EC486] tabular-nums">
                +{formatMoney(Math.max(0, profitPreview))}
              </span>
            </div>
          )}

          <button
            type="button"
            disabled={primaryDisabled}
            onClick={onPrimaryClick}
            className={`w-full py-3 px-4 rounded-lg font-display font-semibold text-sm tracking-wide transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${btnClasses}`}
          >
            {primaryLabel}
          </button>

          {secondaryAction && (
            <button
              type="button"
              disabled={secondaryAction.disabled}
              onClick={secondaryAction.onClick}
              className="w-full py-2.5 px-4 rounded-lg font-medium text-xs bg-[#26221D] hover:bg-[#322D26] text-[#F4F0E8] border border-[#38332C] transition-colors disabled:opacity-45 cursor-pointer"
            >
              {secondaryAction.label}
            </button>
          )}
        </div>
      </div>

      {footerNote && (
        <p className="text-[11px] leading-relaxed text-[#787064] pt-2.5 border-t border-[#24211D]">
          {footerNote}
        </p>
      )}
    </section>
  );
}

export function FieldLabel({
  label,
  right,
}: {
  label: string;
  right?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between text-xs text-[#A39A8C] mb-1.5">
      <span className="font-medium">{label}</span>
      {right && <span className="font-mono tabular-nums text-[#F4F0E8]">{right}</span>}
    </div>
  );
}

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  disabled,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (val: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid gap-1 p-1 rounded-lg bg-[#12100E] border border-[#302C26]" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={String(opt.value)}
            type="button"
            disabled={disabled}
            onClick={() => onChange(opt.value)}
            className={`py-1.5 px-2 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer disabled:opacity-45 ${
              active
                ? 'bg-[#2C2823] text-[#F4F0E8] border border-[#433D34]'
                : 'text-[#8F877B] hover:text-[#D5CEC2] border border-transparent'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
