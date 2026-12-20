import { useState } from 'react';
import {
  CloudRain,
  Coins,
  Copy,
  Database,
  Download,
  Flame,
  Gamepad2,
  LayoutDashboard,
  MessageSquare,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { GAMES_CATALOG } from '../data/games';
import { formatMoney } from '../engine/math';
import {
  calculateBalanceRainPool,
  calculateTotalPlatformBalance,
  calculateWagerRainPool,
  formatCountdown,
} from '../engine/platformLogic';
import { PlayableGameId } from '../types/game';
import {
  ADMIN_EMAIL,
  PlatformConfig,
  PlatformState,
  RainType,
  UserAccount,
} from '../types/platform';

type AdminTab = 'overview' | 'rain' | 'games' | 'chat' | 'data';

interface AdminPanelProps {
  open: boolean;
  onClose: () => void;
  user: UserAccount;
  platform: PlatformState;
  balance: number;
  totalWagered: number;
  totalWon: number;
  totalBets: number;
  nowMs: number;
  onUpdateConfig: (patch: Partial<PlatformConfig>) => void;
  onTriggerRain: (type: RainType) => void;
  onResetRainTimers: () => void;
  onResetHourlyWager: () => void;
  onPostAdminAnnouncement: (text: string) => void;
  onClearChat: () => void;
  onUnbanUser: (handle: string) => void;
  onBanUser: (handle: string) => void;
  onAdjustBalance: (newBalance: number) => void;
  onResetConfig: () => void;
}

function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      role="switch"
      aria-checked={checked}
      className="w-full flex items-center justify-between gap-3 p-3 rounded-lg bg-[#14120F] border border-[#2B2722] hover:border-[#3D372F] text-left cursor-pointer transition-colors"
    >
      <div className="min-w-0">
        <div className="text-xs font-semibold text-[#F4F0E8]">{label}</div>
        {description && (
          <div className="text-[11px] text-[#8F877B] mt-0.5 leading-snug">{description}</div>
        )}
      </div>
      <span
        className={`w-10 h-5.5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
          checked ? 'bg-[#E5A93C] justify-end' : 'bg-[#2C2823] justify-start'
        }`}
      >
        <span className="w-4.5 h-4.5 rounded-full bg-[#11100E] shadow-xs" />
      </span>
    </button>
  );
}

export function AdminPanel({
  open,
  onClose,
  user,
  platform,
  balance,
  totalWagered,
  totalWon,
  totalBets,
  nowMs,
  onUpdateConfig,
  onTriggerRain,
  onResetRainTimers,
  onResetHourlyWager,
  onPostAdminAnnouncement,
  onClearChat,
  onUnbanUser,
  onBanUser,
  onAdjustBalance,
  onResetConfig,
}: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [adminMsg, setAdminMsg] = useState('');
  const [banInput, setBanInput] = useState('');
  const [balanceInput, setBalanceInput] = useState(String(balance));
  const [copied, setCopied] = useState(false);

  if (!open || !user.isAdmin) return null;

  const { config, rain, messages } = platform;
  const totalPlatformBal = calculateTotalPlatformBalance(balance, config);
  const balancePool = calculateBalanceRainPool(totalPlatformBal, config.balanceRainRatePct);
  const wagerPool = calculateWagerRainPool(
    rain.hourlyWagerVolume,
    config.wagerRainRatePct,
    config.wagerRainSeedPool
  );
  const netPnl = totalWon - totalWagered;

  const toggleGame = (id: PlayableGameId) => {
    const disabled = config.disabledGames.includes(id);
    const next = disabled
      ? config.disabledGames.filter((g) => g !== id)
      : [...config.disabledGames, id];
    onUpdateConfig({ disabledGames: next });
  };

  const exportPayload = () => JSON.stringify({ config, rain, messageCount: messages.length }, null, 2);

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(exportPayload());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure in restricted iframes
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([exportPayload()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aurum-platform-config.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'rain', label: 'Rain Pools', icon: CloudRain },
    { id: 'games', label: 'Games & RTP', icon: Gamepad2 },
    { id: 'chat', label: 'Chat Mod', icon: MessageSquare },
    { id: 'data', label: 'Users & Data', icon: Database },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-panel-title"
        className="w-full max-w-4xl max-h-[90vh] rounded-xl bg-[#1A1815] border border-[#E5A93C]/35 flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#2B2722] bg-[#161411] shrink-0">
          <div className="min-w-0">
            <h2
              id="admin-panel-title"
              className="font-display font-bold text-base text-[#F4F0E8] flex items-center gap-2"
            >
              <ShieldCheck className="w-4.5 h-4.5 text-[#E5A93C]" />
              Platform Admin Panel
            </h2>
            <p className="text-[11px] font-mono text-[#A39A8C] truncate">
              Authorized as {ADMIN_EMAIL} · Local state synced across tabs
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close admin panel"
            className="p-1.5 rounded-lg text-[#A39A8C] hover:text-[#F4F0E8] hover:bg-[#26221D] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 px-4 py-2 border-b border-[#2B2722] bg-[#171512] overflow-x-auto shrink-0">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#E5A93C] text-[#11100E] font-semibold'
                    : 'text-[#A39A8C] hover:text-[#F4F0E8] hover:bg-[#23201C]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-5 min-h-0">
          {tab === 'overview' && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-lg bg-[#14120F] border border-[#2B2722] p-3">
                  <div className="text-[11px] text-[#8F877B]">Total Balance Pool</div>
                  <div className="font-mono font-bold text-base text-[#F4F0E8] tabular-nums mt-0.5">
                    {formatMoney(totalPlatformBal)}
                  </div>
                  <div className="text-[10px] text-[#E5A93C] font-mono mt-0.5">
                    Rain: {formatMoney(balancePool)} ({config.balanceRainRatePct}%)
                  </div>
                </div>
                <div className="rounded-lg bg-[#14120F] border border-[#2B2722] p-3">
                  <div className="text-[11px] text-[#8F877B]">Hourly Wager Volume</div>
                  <div className="font-mono font-bold text-base text-[#F4F0E8] tabular-nums mt-0.5">
                    {formatMoney(rain.hourlyWagerVolume)}
                  </div>
                  <div className="text-[10px] text-[#2EC486] font-mono mt-0.5">
                    Rain: {formatMoney(wagerPool)} ({config.wagerRainRatePct}%)
                  </div>
                </div>
                <div className="rounded-lg bg-[#14120F] border border-[#2B2722] p-3">
                  <div className="text-[11px] text-[#8F877B]">Active Games</div>
                  <div className="font-mono font-bold text-base text-[#F4F0E8] tabular-nums mt-0.5">
                    {GAMES_CATALOG.length - config.disabledGames.length} / {GAMES_CATALOG.length}
                  </div>
                  <div className="text-[10px] text-[#8F877B] font-mono mt-0.5">
                    House edge: {config.houseEdgePct.toFixed(2)}%
                  </div>
                </div>
                <div className="rounded-lg bg-[#14120F] border border-[#2B2722] p-3">
                  <div className="text-[11px] text-[#8F877B]">Lifetime Bets / P&amp;L</div>
                  <div className="font-mono font-bold text-base text-[#F4F0E8] tabular-nums mt-0.5">
                    {totalBets}
                  </div>
                  <div
                    className={`text-[10px] font-mono mt-0.5 ${
                      netPnl >= 0 ? 'text-[#2EC486]' : 'text-[#E55B4D]'
                    }`}
                  >
                    {netPnl >= 0 ? '+' : ''}
                    {formatMoney(netPnl)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Toggle
                  checked={config.maintenanceMode}
                  onChange={(maintenanceMode) => onUpdateConfig({ maintenanceMode })}
                  label="Maintenance Mode"
                  description="Blocks new bets across all games and displays your maintenance banner."
                />
                <Toggle
                  checked={config.allowFreeRefills}
                  onChange={(allowFreeRefills) => onUpdateConfig({ allowFreeRefills })}
                  label="Allow Free Wallet Refills"
                  description="Let players claim virtual top-ups inside the Wallet modal."
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-[#C9C1B4]">
                    Global Site Announcement Banner
                  </label>
                  <input
                    type="text"
                    value={config.siteAnnouncement}
                    onChange={(e) => onUpdateConfig({ siteAnnouncement: e.target.value })}
                    placeholder="Optional top banner visible to all players..."
                    className="rounded-lg bg-[#12100E] border border-[#302C26] focus:border-[#E5A93C] px-3 py-2 text-xs text-[#F4F0E8] outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-[#C9C1B4]">
                    Maintenance Notice Message
                  </label>
                  <input
                    type="text"
                    value={config.maintenanceMessage}
                    onChange={(e) => onUpdateConfig({ maintenanceMessage: e.target.value })}
                    className="rounded-lg bg-[#12100E] border border-[#302C26] focus:border-[#E5A93C] px-3 py-2 text-xs text-[#F4F0E8] outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#26221D]">
                <button
                  type="button"
                  onClick={() => onTriggerRain('balance')}
                  className="px-4 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#F4C364] text-[#11100E] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Coins className="w-3.5 h-3.5" />
                  Drop Balance Rain Now ({formatMoney(balancePool)})
                </button>
                <button
                  type="button"
                  onClick={() => onTriggerRain('wager')}
                  className="px-4 py-2 rounded-lg bg-[#2EC486] hover:bg-[#3BD696] text-[#0E1612] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Flame className="w-3.5 h-3.5" />
                  Drop Wager Rain Now ({formatMoney(wagerPool)})
                </button>
              </div>
            </>
          )}

          {tab === 'rain' && (
            <div className="flex flex-col gap-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Balance Rain Controls */}
                <div className="rounded-xl bg-[#14120F] border border-[#E5A93C]/30 p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-display font-bold text-sm text-[#E5A93C]">
                      <Coins className="w-4 h-4" />
                      Balance Rain
                    </div>
                    <span className="font-mono text-xs text-[#F4F0E8]">
                      Next: {formatCountdown(rain.nextBalanceRainAt, nowMs)}
                    </span>
                  </div>
                  <Toggle
                    checked={config.balanceRainEnabled}
                    onChange={(balanceRainEnabled) => onUpdateConfig({ balanceRainEnabled })}
                    label="Enabled"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="flex flex-col gap-1 text-[11px] text-[#A39A8C]">
                      Rate (% of total balance)
                      <input
                        type="number"
                        step="0.05"
                        min="0"
                        max="25"
                        value={config.balanceRainRatePct}
                        onChange={(e) =>
                          onUpdateConfig({ balanceRainRatePct: Math.max(0, parseFloat(e.target.value) || 0) })
                        }
                        className="rounded-lg bg-[#11100E] border border-[#302C26] px-2.5 py-2 text-xs font-mono text-[#F4F0E8] outline-none focus:border-[#E5A93C]"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-[11px] text-[#A39A8C]">
                      Interval (minutes)
                      <input
                        type="number"
                        min="1"
                        max="1440"
                        value={config.balanceRainIntervalMin}
                        onChange={(e) =>
                          onUpdateConfig({ balanceRainIntervalMin: Math.max(1, parseInt(e.target.value, 10) || 60) })
                        }
                        className="rounded-lg bg-[#11100E] border border-[#302C26] px-2.5 py-2 text-xs font-mono text-[#F4F0E8] outline-none focus:border-[#E5A93C]"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-[11px] text-[#A39A8C]">
                      Min Wager to Claim ($)
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={config.balanceRainMinWager}
                        onChange={(e) =>
                          onUpdateConfig({ balanceRainMinWager: Math.max(0, parseFloat(e.target.value) || 0) })
                        }
                        className="rounded-lg bg-[#11100E] border border-[#302C26] px-2.5 py-2 text-xs font-mono text-[#F4F0E8] outline-none focus:border-[#E5A93C]"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-[11px] text-[#A39A8C]">
                      Extra Community Bal ($)
                      <input
                        type="number"
                        min="0"
                        step="100"
                        value={config.extraCommunityBalance}
                        onChange={(e) =>
                          onUpdateConfig({ extraCommunityBalance: Math.max(0, parseFloat(e.target.value) || 0) })
                        }
                        className="rounded-lg bg-[#11100E] border border-[#302C26] px-2.5 py-2 text-xs font-mono text-[#F4F0E8] outline-none focus:border-[#E5A93C]"
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={() => onTriggerRain('balance')}
                    className="mt-1 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#F4C364] text-[#11100E] text-xs font-semibold cursor-pointer"
                  >
                    Drop Balance Rain ({formatMoney(balancePool)})
                  </button>
                </div>

                {/* Wager Rain Controls */}
                <div className="rounded-xl bg-[#14120F] border border-[#2EC486]/30 p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-display font-bold text-sm text-[#2EC486]">
                      <Flame className="w-4 h-4" />
                      Wager Rain
                    </div>
                    <span className="font-mono text-xs text-[#F4F0E8]">
                      Next: {formatCountdown(rain.nextWagerRainAt, nowMs)}
                    </span>
                  </div>
                  <Toggle
                    checked={config.wagerRainEnabled}
                    onChange={(wagerRainEnabled) => onUpdateConfig({ wagerRainEnabled })}
                    label="Enabled"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="flex flex-col gap-1 text-[11px] text-[#A39A8C]">
                      Rate (% of hourly wager)
                      <input
                        type="number"
                        step="0.05"
                        min="0"
                        max="25"
                        value={config.wagerRainRatePct}
                        onChange={(e) =>
                          onUpdateConfig({ wagerRainRatePct: Math.max(0, parseFloat(e.target.value) || 0) })
                        }
                        className="rounded-lg bg-[#11100E] border border-[#302C26] px-2.5 py-2 text-xs font-mono text-[#F4F0E8] outline-none focus:border-[#2EC486]"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-[11px] text-[#A39A8C]">
                      Seed Pool ($)
                      <input
                        type="number"
                        min="0"
                        step="5"
                        value={config.wagerRainSeedPool}
                        onChange={(e) =>
                          onUpdateConfig({ wagerRainSeedPool: Math.max(0, parseFloat(e.target.value) || 0) })
                        }
                        className="rounded-lg bg-[#11100E] border border-[#302C26] px-2.5 py-2 text-xs font-mono text-[#F4F0E8] outline-none focus:border-[#2EC486]"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-[11px] text-[#A39A8C]">
                      Interval (minutes)
                      <input
                        type="number"
                        min="1"
                        max="1440"
                        value={config.wagerRainIntervalMin}
                        onChange={(e) =>
                          onUpdateConfig({ wagerRainIntervalMin: Math.max(1, parseInt(e.target.value, 10) || 60) })
                        }
                        className="rounded-lg bg-[#11100E] border border-[#302C26] px-2.5 py-2 text-xs font-mono text-[#F4F0E8] outline-none focus:border-[#2EC486]"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-[11px] text-[#A39A8C]">
                      Min Wager ($)
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={config.wagerRainMinWager}
                        onChange={(e) =>
                          onUpdateConfig({ wagerRainMinWager: Math.max(0, parseFloat(e.target.value) || 0) })
                        }
                        className="rounded-lg bg-[#11100E] border border-[#302C26] px-2.5 py-2 text-xs font-mono text-[#F4F0E8] outline-none focus:border-[#2EC486]"
                      />
                    </label>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    {(['proportional', 'equal'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onUpdateConfig({ wagerRainDistribution: mode })}
                        className={`flex-1 py-1.5 rounded-lg border text-[11px] font-medium capitalize cursor-pointer ${
                          config.wagerRainDistribution === mode
                            ? 'bg-[#2EC486]/20 border-[#2EC486]/50 text-[#5EE0AA]'
                            : 'bg-[#11100E] border-[#302C26] text-[#8F877B]'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => onTriggerRain('wager')}
                    className="py-2 rounded-lg bg-[#2EC486] hover:bg-[#3BD696] text-[#0E1612] text-xs font-semibold cursor-pointer"
                  >
                    Drop Wager Rain ({formatMoney(wagerPool)})
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onResetRainTimers}
                  className="px-3 py-1.5 rounded-lg bg-[#23201C] hover:bg-[#2E2A25] border border-[#302C26] text-xs text-[#D5CEC2] cursor-pointer"
                >
                  Reset Rain Timers
                </button>
                <button
                  type="button"
                  onClick={onResetHourlyWager}
                  className="px-3 py-1.5 rounded-lg bg-[#23201C] hover:bg-[#2E2A25] border border-[#302C26] text-xs text-[#D5CEC2] cursor-pointer"
                >
                  Reset Hourly Wager Counter
                </button>
              </div>

              {/* Rain History */}
              <div className="rounded-xl border border-[#2B2722] overflow-hidden bg-[#14120F]">
                <div className="px-4 py-2.5 border-b border-[#26221D] text-xs font-semibold text-[#F4F0E8] flex items-center justify-between">
                  <span>Recent Rain Drops</span>
                  <span className="font-mono text-[11px] text-[#8F877B]">
                    Total: {formatMoney(rain.totalBalanceRainDistributed + rain.totalWagerRainDistributed)}
                  </span>
                </div>
                {rain.history.length === 0 ? (
                  <div className="p-4 text-xs text-[#787064]">No rain drops recorded yet.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-[11px] text-[#8F877B] border-b border-[#24211D]">
                          <th className="text-left px-4 py-2">Type</th>
                          <th className="text-right px-4 py-2">Pool</th>
                          <th className="text-right px-4 py-2">Claimed</th>
                          <th className="text-left px-4 py-2">Trigger</th>
                          <th className="text-right px-4 py-2">Time</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rain.history.slice(0, 15).map((r) => (
                          <tr key={r.id} className="border-b border-[#1E1B17] last:border-b-0">
                            <td className="px-4 py-2 font-medium capitalize text-[#F4F0E8]">
                              {r.type}
                            </td>
                            <td className="px-4 py-2 text-right font-mono tabular-nums text-[#E5A93C]">
                              {formatMoney(r.poolAmount)}
                            </td>
                            <td className="px-4 py-2 text-right font-mono tabular-nums text-[#2EC486]">
                              +{formatMoney(r.userShare)}
                            </td>
                            <td className="px-4 py-2 capitalize text-[#A39A8C]">{r.trigger}</td>
                            <td className="px-4 py-2 text-right font-mono text-[#787064] tabular-nums">
                              {new Date(r.timestamp).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'games' && (
            <div className="flex flex-col gap-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <label className="flex flex-col gap-1 text-xs text-[#A39A8C]">
                  House Edge (%) · RTP {(100 - config.houseEdgePct).toFixed(2)}%
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="20"
                    value={config.houseEdgePct}
                    onChange={(e) =>
                      onUpdateConfig({ houseEdgePct: Math.max(0, Math.min(20, parseFloat(e.target.value) || 0)) })
                    }
                    className="rounded-lg bg-[#12100E] border border-[#302C26] px-3 py-2 font-mono text-[#F4F0E8] outline-none focus:border-[#E5A93C]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-[#A39A8C]">
                  Min Bet ($)
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={config.minBet}
                    onChange={(e) => onUpdateConfig({ minBet: Math.max(0.1, parseFloat(e.target.value) || 0.1) })}
                    className="rounded-lg bg-[#12100E] border border-[#302C26] px-3 py-2 font-mono text-[#F4F0E8] outline-none focus:border-[#E5A93C]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-[#A39A8C]">
                  Max Bet ($)
                  <input
                    type="number"
                    step="10"
                    min="1"
                    value={config.maxBet}
                    onChange={(e) => onUpdateConfig({ maxBet: Math.max(1, parseFloat(e.target.value) || 5000) })}
                    className="rounded-lg bg-[#12100E] border border-[#302C26] px-3 py-2 font-mono text-[#F4F0E8] outline-none focus:border-[#E5A93C]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-[#A39A8C]">
                  Starting Balance ($)
                  <input
                    type="number"
                    step="100"
                    min="10"
                    value={config.startingBalance}
                    onChange={(e) =>
                      onUpdateConfig({ startingBalance: Math.max(10, parseFloat(e.target.value) || 10000) })
                    }
                    className="rounded-lg bg-[#12100E] border border-[#302C26] px-3 py-2 font-mono text-[#F4F0E8] outline-none focus:border-[#E5A93C]"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#26221D]">
                <div className="text-xs font-semibold text-[#F4F0E8]">
                  Toggle Originals ({GAMES_CATALOG.length - config.disabledGames.length} enabled)
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateConfig({ disabledGames: [] })}
                    className="px-3 py-1 rounded-md bg-[#2EC486]/15 border border-[#2EC486]/40 text-[#5EE0AA] text-[11px] font-medium cursor-pointer"
                  >
                    Enable All
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateConfig({ disabledGames: GAMES_CATALOG.map((g) => g.id) })}
                    className="px-3 py-1 rounded-md bg-[#E55B4D]/15 border border-[#E55B4D]/40 text-[#F09188] text-[11px] font-medium cursor-pointer"
                  >
                    Disable All
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                {GAMES_CATALOG.map((g) => {
                  const enabled = !config.disabledGames.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => toggleGame(g.id)}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        enabled
                          ? 'bg-[#1D1A16] border-[#2EC486]/40 text-[#F4F0E8]'
                          : 'bg-[#14120F] border-[#2B2722] text-[#787064]'
                      }`}
                    >
                      <span className="truncate">{g.name}</span>
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          enabled ? 'bg-[#2EC486]' : 'bg-[#5A5248]'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'chat' && (
            <div className="flex flex-col gap-4">
              <Toggle
                checked={config.chatEnabled}
                onChange={(chatEnabled) => onUpdateConfig({ chatEnabled })}
                label="Public Chatroom Enabled"
                description="When disabled, only syeedly@gmail.com can post messages."
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-xs text-[#A39A8C]">
                  Slowmode (seconds)
                  <input
                    type="number"
                    min="0"
                    max="120"
                    value={config.chatSlowmodeSec}
                    onChange={(e) =>
                      onUpdateConfig({ chatSlowmodeSec: Math.max(0, Math.min(120, parseInt(e.target.value, 10) || 0)) })
                    }
                    className="rounded-lg bg-[#12100E] border border-[#302C26] px-3 py-2 font-mono text-[#F4F0E8] outline-none focus:border-[#E5A93C]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-[#A39A8C]">
                  Max Message Length
                  <input
                    type="number"
                    min="40"
                    max="500"
                    value={config.chatMaxLength}
                    onChange={(e) =>
                      onUpdateConfig({ chatMaxLength: Math.max(40, Math.min(500, parseInt(e.target.value, 10) || 240)) })
                    }
                    className="rounded-lg bg-[#12100E] border border-[#302C26] px-3 py-2 font-mono text-[#F4F0E8] outline-none focus:border-[#E5A93C]"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1 text-xs text-[#A39A8C]">
                Pinned Chat Message
                <input
                  type="text"
                  value={config.pinnedMessage}
                  onChange={(e) => onUpdateConfig({ pinnedMessage: e.target.value })}
                  placeholder="Shown right beneath the Balance & Wager rain cards..."
                  className="rounded-lg bg-[#12100E] border border-[#302C26] px-3 py-2 text-xs text-[#F4F0E8] outline-none focus:border-[#E5A93C]"
                />
              </label>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-[#A39A8C]">Send Official Admin Announcement to Chat</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={adminMsg}
                    onChange={(e) => setAdminMsg(e.target.value)}
                    placeholder="Type announcement..."
                    className="flex-1 rounded-lg bg-[#12100E] border border-[#302C26] px-3 py-2 text-xs text-[#F4F0E8] outline-none focus:border-[#E5A93C]"
                  />
                  <button
                    type="button"
                    disabled={!adminMsg.trim()}
                    onClick={() => {
                      onPostAdminAnnouncement(adminMsg.trim());
                      setAdminMsg('');
                    }}
                    className="px-4 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#F4C364] text-[#11100E] text-xs font-semibold cursor-pointer disabled:opacity-40"
                  >
                    Post
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-2 border-t border-[#26221D]">
                <div className="text-xs font-semibold text-[#F4F0E8]">Muted / Banned Handles</div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={banInput}
                    onChange={(e) => setBanInput(e.target.value)}
                    placeholder="Handle or email to mute..."
                    className="flex-1 rounded-lg bg-[#12100E] border border-[#302C26] px-3 py-2 text-xs text-[#F4F0E8] outline-none focus:border-[#E5A93C]"
                  />
                  <button
                    type="button"
                    disabled={!banInput.trim()}
                    onClick={() => {
                      onBanUser(banInput.trim());
                      setBanInput('');
                    }}
                    className="px-4 py-2 rounded-lg bg-[#23201C] border border-[#38332C] text-xs text-[#F4F0E8] cursor-pointer disabled:opacity-40"
                  >
                    Mute
                  </button>
                </div>
                {config.bannedUsers.length === 0 ? (
                  <div className="text-[11px] text-[#787064]">No muted users.</div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {config.bannedUsers.map((entry) => (
                      <button
                        key={entry}
                        type="button"
                        onClick={() => onUnbanUser(entry)}
                        className="px-2.5 py-1 rounded-md bg-[#361B18] border border-[#E55B4D]/40 text-[#F09188] text-[11px] flex items-center gap-1.5 cursor-pointer"
                      >
                        {entry}
                        <X className="w-3 h-3" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-[#26221D]">
                <button
                  type="button"
                  onClick={onClearChat}
                  className="px-3.5 py-2 rounded-lg bg-[#361B18] hover:bg-[#46231F] border border-[#E55B4D]/40 text-[#F09188] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear All Chat Messages ({messages.length})
                </button>
              </div>
            </div>
          )}

          {tab === 'data' && (
            <div className="flex flex-col gap-5">
              <div className="rounded-xl bg-[#14120F] border border-[#2B2722] p-4 flex flex-col gap-3">
                <div className="text-xs font-semibold text-[#F4F0E8]">
                  Adjust Active Balance (Current: {formatMoney(balance)})
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="number"
                    step="100"
                    value={balanceInput}
                    onChange={(e) => setBalanceInput(e.target.value)}
                    className="w-40 rounded-lg bg-[#11100E] border border-[#302C26] px-3 py-2 font-mono text-xs text-[#F4F0E8] outline-none focus:border-[#E5A93C]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = parseFloat(balanceInput);
                      if (Number.isFinite(val) && val >= 0) onAdjustBalance(val);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#F4C364] text-[#11100E] text-xs font-semibold cursor-pointer"
                  >
                    Set Balance
                  </button>
                  {[1000, 10000, 50000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        onAdjustBalance(balance + preset);
                        setBalanceInput(String(balance + preset));
                      }}
                      className="px-3 py-2 rounded-lg bg-[#23201C] border border-[#302C26] text-xs font-mono text-[#D5CEC2] cursor-pointer"
                    >
                      +{formatMoney(preset)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-[#14120F] border border-[#2B2722] p-4 flex flex-col gap-3">
                <div className="text-xs font-semibold text-[#F4F0E8]">
                  Export Config for PostgreSQL (TestPostgree)
                </div>
                <p className="text-[11px] text-[#8F877B] leading-relaxed">
                  Schema blueprint is ready at <span className="font-mono text-[#C9C1B4]">db/schema.sql</span>.
                  Export your current settings and rain state as JSON below.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="px-3.5 py-2 rounded-lg bg-[#23201C] hover:bg-[#2E2A25] border border-[#38332C] text-xs text-[#F4F0E8] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copied ? 'Copied!' : 'Copy JSON'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="px-3.5 py-2 rounded-lg bg-[#23201C] hover:bg-[#2E2A25] border border-[#38332C] text-xs text-[#F4F0E8] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download JSON
                  </button>
                  <button
                    type="button"
                    onClick={onResetConfig}
                    className="px-3.5 py-2 rounded-lg bg-[#361B18] hover:bg-[#46231F] border border-[#E55B4D]/40 text-xs text-[#F09188] flex items-center gap-1.5 cursor-pointer ml-auto"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Defaults
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
