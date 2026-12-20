import { useState } from 'react';
import type { BetRecord, PlayableGameId } from '../types/game';
import { formatMoney, formatMultiplier } from '../engine/math';
import { GameIcon } from './GameArtwork';

export function RecentBetsTable({
  bets,
  onSelectGame,
}: {
  bets: BetRecord[];
  onSelectGame: (id: PlayableGameId) => void;
}) {
  const [filter, setFilter] = useState<'all' | 'wins' | 'high'>('all');

  const visible = bets
    .filter((b) => {
      if (filter === 'wins') return b.won;
      if (filter === 'high') return b.multiplier >= 2;
      return true;
    })
    .slice(0, 15);

  return (
    <section className="w-full mt-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h2 className="font-display font-semibold text-base text-[#F4F0E8]">Recent Bets</h2>
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#1A1815] border border-[#2B2722]">
          {[
            { id: 'all', label: 'All Bets' },
            { id: 'wins', label: 'Wins' },
            { id: 'high', label: 'High Multipliers' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id as 'all' | 'wins' | 'high')}
              className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                filter === t.id
                  ? 'bg-[#2C2823] text-[#F4F0E8]'
                  : 'text-[#8F877B] hover:text-[#F4F0E8]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl bg-[#1A1815] border border-[#2B2722] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-[#2B2722] text-[11px] font-medium text-[#8F877B]">
                <th className="py-3 px-4">Game</th>
                <th className="py-3 px-4">Outcome</th>
                <th className="py-3 px-4 text-right">Bet</th>
                <th className="py-3 px-4 text-right">Multiplier</th>
                <th className="py-3 px-4 text-right">Payout</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#23201C] text-xs">
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#787064]">
                    No bets recorded yet. Launch any Original above to start playing.
                  </td>
                </tr>
              ) : (
                visible.map((bet) => (
                  <tr
                    key={bet.id}
                    className="hover:bg-[#211E1A] transition-colors"
                  >
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() => onSelectGame(bet.game)}
                        className="flex items-center gap-2 text-[#F4F0E8] hover:text-[#E5A93C] font-medium cursor-pointer transition-colors"
                      >
                        <GameIcon id={bet.game} className="w-3.5 h-3.5 text-[#E5A93C]" />
                        <span>{bet.gameName}</span>
                      </button>
                    </td>
                    <td className="py-2.5 px-4 text-[#A39A8C] truncate max-w-[200px]">
                      {bet.summary}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-[#D5CEC2] tabular-nums">
                      {formatMoney(bet.betAmount)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      <span className={bet.multiplier >= 1 ? 'text-[#E5A93C] font-semibold' : 'text-[#787064]'}>
                        {formatMultiplier(bet.multiplier)}
                      </span>
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right font-mono font-semibold tabular-nums ${
                        bet.profit > 0
                          ? 'text-[#2EC486]'
                          : bet.profit < 0
                          ? 'text-[#8F877B]'
                          : 'text-[#D5CEC2]'
                      }`}
                    >
                      {bet.profit > 0 ? `+${formatMoney(bet.payout)}` : formatMoney(bet.payout)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
