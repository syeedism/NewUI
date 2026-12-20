import type { CardData } from '../types/game';
import { rankLabel } from '../engine/math';

const SUIT_SYMBOL: Record<CardData['suit'], string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

export function CardView({
  card,
  size = 'md',
  className = '',
}: {
  card: CardData;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const isRed = card.suit === 'hearts' || card.suit === 'diamonds';
  const dim =
    size === 'sm'
      ? 'w-14 h-20 rounded-md text-xs'
      : size === 'lg'
      ? 'w-28 h-40 sm:w-32 sm:h-44 rounded-xl text-xl'
      : 'w-20 h-28 sm:w-22 sm:h-32 rounded-lg text-base';

  if (card.faceDown) {
    return (
      <div
        className={`${dim} shrink-0 bg-[#1F1C18] border-2 border-[#E5A93C]/70 shadow-lg flex items-center justify-center relative overflow-hidden animate-aurum-deal ${className}`}
      >
        <div
          className="absolute inset-1.5 rounded border border-[#E5A93C]/30"
          style={{
            backgroundImage:
              'repeating-linear-gradient(45deg, rgba(229,169,60,0.08) 0px, rgba(229,169,60,0.08) 2px, transparent 2px, transparent 8px)',
          }}
        />
        <span className="font-display font-bold text-[#E5A93C] text-lg relative z-10">A</span>
      </div>
    );
  }

  return (
    <div
      className={`${dim} shrink-0 bg-[#F6F2EA] border border-[#D8D0C2] shadow-lg p-2 flex flex-col justify-between relative select-none animate-aurum-deal ${className}`}
    >
      <div className={`flex flex-col leading-none font-display font-bold ${isRed ? 'text-[#C93B2F]' : 'text-[#1A1815]'}`}>
        <span>{rankLabel(card.rank)}</span>
        <span className="text-[0.85em] mt-0.5">{SUIT_SYMBOL[card.suit]}</span>
      </div>
      <div
        className={`absolute inset-0 flex items-center justify-center pointer-events-none ${
          isRed ? 'text-[#C93B2F]' : 'text-[#1A1815]'
        } ${size === 'lg' ? 'text-5xl' : size === 'sm' ? 'text-xl' : 'text-3xl'}`}
      >
        {SUIT_SYMBOL[card.suit]}
      </div>
      <div className={`flex flex-col items-end leading-none font-display font-bold rotate-180 ${isRed ? 'text-[#C93B2F]' : 'text-[#1A1815]'}`}>
        <span>{rankLabel(card.rank)}</span>
      </div>
    </div>
  );
}
