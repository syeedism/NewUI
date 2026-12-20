import { useState } from 'react';
import { Search, Play } from 'lucide-react';
import type { GameMeta, PlayableGameId } from '../types/game';
import { GAMES_CATALOG, HERO_BANNER_SRC } from '../data/games';
import { GameArtworkSvg } from './GameArtwork';

const CATEGORIES: { id: 'all' | GameMeta['category']; label: string }[] = [
  { id: 'all', label: 'All 26' },
  { id: 'originals', label: 'Originals' },
  { id: 'arcade', label: 'Arcade' },
  { id: 'instant', label: 'Instant' },
  { id: 'cards', label: 'Cards' },
  { id: 'table', label: 'Table' },
];

export function LobbyView({
  onSelectGame,
  disabledGames = [],
  featuredGameId = 'crash',
}: {
  onSelectGame: (id: PlayableGameId) => void;
  disabledGames?: PlayableGameId[];
  featuredGameId?: PlayableGameId;
}) {
  const [category, setCategory] = useState<'all' | GameMeta['category']>('all');
  const [query, setQuery] = useState('');

  const filtered = GAMES_CATALOG.filter((g) => {
    const matchCat = category === 'all' || g.category === category;
    const matchQuery =
      !query.trim() ||
      g.name.toLowerCase().includes(query.trim().toLowerCase()) ||
      g.tagline.toLowerCase().includes(query.trim().toLowerCase());
    return matchCat && matchQuery;
  });

  return (
    <div className="flex flex-col gap-7">
      {/* Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-[#2B2722] bg-[#14120F] min-h-[240px] sm:min-h-[280px] flex items-center">
        <img
          src={HERO_BANNER_SRC}
          alt="Aurum sculptural brass rings and obsidian geometric forms"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-right opacity-95"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(17,16,14,0.96) 0%, rgba(17,16,14,0.88) 44%, rgba(17,16,14,0.18) 100%)',
          }}
        />
        <div className="relative z-10 p-7 sm:p-10 max-w-xl flex flex-col gap-4">
          <h1
            className="font-display font-bold text-3xl sm:text-5xl text-[#F4F0E8] tracking-tight leading-[1.08]"
            style={{ textWrap: 'balance' }}
          >
            Twenty-Six Originals. Provably Fair.
          </h1>
          <p className="text-sm sm:text-[15px] text-[#B8B0A2] leading-relaxed max-w-md">
            Every multiplier, animation, and payout calibrated at 99% RTP across our smoked espresso and brushed gold arcade.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              data-start="true"
              onClick={() => onSelectGame(featuredGameId)}
              className="px-5 py-2.5 rounded-lg bg-[#E5A93C] hover:bg-[#F4C364] text-[#11100E] text-sm font-display font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              Play {GAMES_CATALOG.find((g) => g.id === featuredGameId)?.name || 'Crash'}
            </button>
            <button
              type="button"
              onClick={() => onSelectGame('plinko')}
              className="px-5 py-2.5 rounded-lg bg-[#23201C]/90 hover:bg-[#2F2A24] border border-[#3B352D] text-[#F4F0E8] text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              Open Plinko
            </button>
          </div>
        </div>
      </section>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#1A1815] border border-[#2B2722] overflow-x-auto">
          {CATEGORIES.map((c) => {
            const active = category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#2C2823] text-[#F4F0E8] border border-[#433D34]'
                    : 'text-[#8F877B] hover:text-[#F4F0E8] border border-transparent'
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#787064] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 26 originals..."
            aria-label="Search originals games"
            className="w-full rounded-lg bg-[#1A1815] border border-[#2B2722] focus:border-[#E5A93C] pl-9 pr-3 py-2 text-xs text-[#F4F0E8] placeholder:text-[#787064] outline-none"
          />
        </div>
      </div>

      {/* Games Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
        {filtered.map((game) => {
          const isPaused = disabledGames.includes(game.id);
          return (
          <button
            key={game.id}
            type="button"
            onClick={() => onSelectGame(game.id)}
            className={`group text-left rounded-xl overflow-hidden bg-[#1A1815] border border-[#2B2722] hover:border-[#E5A93C]/70 transition-all duration-200 hover:-translate-y-1 cursor-pointer flex flex-col ${
              isPaused ? 'opacity-65' : ''
            }`}
          >
            <div className="aspect-[4/3] w-full bg-[#151310] overflow-hidden relative">
              {game.image ? (
                <img
                  src={game.image}
                  alt={`${game.name} artwork`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div className="w-full h-full transition-transform duration-300 group-hover:scale-105">
                  <GameArtworkSvg id={game.id} />
                </div>
              )}
              {isPaused && (
                <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-[#11100E]/90 border border-[#E55B4D]/50 text-[#F09188] text-[10px] font-semibold">
                  Paused
                </span>
              )}
              <div
                className="absolute inset-x-0 bottom-0 h-14 pointer-events-none"
                style={{
                  background: 'linear-gradient(to top, rgba(26,24,21,0.92), transparent)',
                }}
              />
            </div>
            <div className="p-3.5 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display font-semibold text-sm text-[#F4F0E8] group-hover:text-[#E5A93C] transition-colors truncate">
                  {game.name}
                </h3>
                <span className="font-mono text-[10px] text-[#E5A93C] shrink-0 tabular-nums">
                  {game.rtp}
                </span>
              </div>
              <div className="text-[11px] text-[#8F877B] truncate">
                Max {game.maxMultiplier}
              </div>
            </div>
          </button>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="py-12 text-center text-sm text-[#787064] border border-dashed border-[#2B2722] rounded-xl">
          No games match "{query}". Try clearing the search filter.
        </div>
      )}
    </div>
  );
}
