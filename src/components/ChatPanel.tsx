import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  Ban,
  Check,
  CloudRain,
  Coins,
  Flame,
  Pin,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { formatMoney } from '../engine/math';
import {
  calculateBalanceRainPool,
  calculateTotalPlatformBalance,
  calculateWagerRainPool,
  formatCountdown,
  isUserBanned,
} from '../engine/platformLogic';
import { ChatMessage, PlatformConfig, RainRuntimeState, UserAccount } from '../types/platform';

interface ChatPanelProps {
  messages: ChatMessage[];
  config: PlatformConfig;
  rain: RainRuntimeState;
  user: UserAccount;
  balance: number;
  nowMs: number;
  onSendMessage: (text: string) => { ok: boolean; error?: string };
  onToggleJoinBalanceRain: () => void;
  onToggleJoinWagerRain: () => void;
  onDeleteMessage: (id: string) => void;
  onBanHandle: (handle: string) => void;
  onOpenAccount: () => void;
  onCloseMobile?: () => void;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function ChatPanel({
  messages,
  config,
  rain,
  user,
  balance,
  nowMs,
  onSendMessage,
  onToggleJoinBalanceRain,
  onToggleJoinWagerRain,
  onDeleteMessage,
  onBanHandle,
  onOpenAccount,
  onCloseMobile,
}: ChatPanelProps) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const feedEndRef = useRef<HTMLDivElement>(null);

  const totalBalance = calculateTotalPlatformBalance(balance, config);
  const balancePool = calculateBalanceRainPool(totalBalance, config.balanceRainRatePct);
  const wagerPool = calculateWagerRainPool(
    rain.hourlyWagerVolume,
    config.wagerRainRatePct,
    config.wagerRainSeedPool
  );

  const balanceCountdown = formatCountdown(rain.nextBalanceRainAt, nowMs);
  const wagerCountdown = formatCountdown(rain.nextWagerRainAt, nowMs);

  const balanceIntervalMs = Math.max(1, config.balanceRainIntervalMin) * 60 * 1000;
  const wagerIntervalMs = Math.max(1, config.wagerRainIntervalMin) * 60 * 1000;
  const balanceProgress = Math.max(
    0,
    Math.min(100, 100 - ((rain.nextBalanceRainAt - nowMs) / balanceIntervalMs) * 100)
  );
  const wagerProgress = Math.max(
    0,
    Math.min(100, 100 - ((rain.nextWagerRainAt - nowMs) / wagerIntervalMs) * 100)
  );

  const meetsBalanceWager = rain.hourlyWagerVolume >= config.balanceRainMinWager;
  const meetsWagerThreshold = rain.hourlyWagerVolume >= config.wagerRainMinWager;
  const banned = !user.isAdmin && isUserBanned(user.handle, user.email, config.bannedUsers);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    const res = onSendMessage(draft);
    if (!res.ok) {
      setError(res.error || 'Unable to send message.');
      return;
    }
    setError(null);
    setDraft('');
  };

  return (
    <div className="flex flex-col h-full bg-[#151310] text-[#F4F0E8]">
      {/* Chat Header */}
      <div className="flex items-center justify-between px-3.5 h-12 border-b border-[#26221D] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-[#2EC486] shrink-0" />
          <span className="font-display font-semibold text-sm tracking-wide truncate">
            Public Chat
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenAccount}
            className="text-[11px] font-medium px-2 py-1 rounded-md bg-[#1F1C18] hover:bg-[#2A2621] border border-[#302C26] text-[#C9C1B4] hover:text-[#E5A93C] truncate max-w-[110px] cursor-pointer transition-colors"
            title="Switch account or sign in"
          >
            {user.handle}
          </button>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close chat"
              className="p-1.5 rounded-md text-[#A39A8C] hover:text-[#F4F0E8] hover:bg-[#23201C] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Dual Hourly Rain Dock — Balance Rain + Wager Rain Side by Side */}
      <div className="grid grid-cols-2 gap-2 p-2.5 border-b border-[#26221D] bg-[#191713] shrink-0">
        {/* Balance Rain (0.3% hourly) */}
        <div
          data-testid="balance-rain-card"
          className={`rounded-lg border p-2.5 flex flex-col gap-1.5 transition-colors ${
            config.balanceRainEnabled
              ? 'bg-[#1D1913] border-[#E5A93C]/35'
              : 'bg-[#171512] border-[#2A2621] opacity-65'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-[#E5A93C] truncate">
              <Coins className="w-3 h-3 shrink-0" />
              Balance
            </span>
            <span className="font-mono text-[10px] text-[#A39A8C] tabular-nums shrink-0">
              {config.balanceRainRatePct}%/hr
            </span>
          </div>
          <div className="font-mono font-bold text-sm text-[#F4F0E8] tabular-nums leading-tight">
            {formatMoney(balancePool)}
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-[#A39A8C] tabular-nums">
            <span>{config.balanceRainEnabled ? balanceCountdown : 'Paused'}</span>
            {config.balanceRainMinWager > 0 && (
              <span className={meetsBalanceWager ? 'text-[#2EC486]' : 'text-[#8F877B]'}>
                ${config.balanceRainMinWager}w
              </span>
            )}
          </div>
          <div className="h-1 rounded-full bg-[#2B2722] overflow-hidden">
            <div
              className="h-full bg-[#E5A93C] transition-[width] duration-700"
              style={{ width: `${config.balanceRainEnabled ? balanceProgress : 0}%` }}
            />
          </div>
          <button
            type="button"
            disabled={!config.balanceRainEnabled}
            onClick={onToggleJoinBalanceRain}
            className={`mt-0.5 w-full py-1 rounded-md text-[10px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-50 ${
              rain.joinedBalanceRain
                ? 'bg-[#E5A93C]/20 text-[#F4C364] border border-[#E5A93C]/45'
                : 'bg-[#E5A93C] hover:bg-[#F4C364] text-[#11100E] border border-transparent'
            }`}
          >
            {rain.joinedBalanceRain ? (
              <>
                <Check className="w-3 h-3" />
                Joined
              </>
            ) : (
              'Join Rain'
            )}
          </button>
        </div>

        {/* Wager-Based Hourly Rain */}
        <div
          data-testid="wager-rain-card"
          className={`rounded-lg border p-2.5 flex flex-col gap-1.5 transition-colors ${
            config.wagerRainEnabled
              ? 'bg-[#141C18] border-[#2EC486]/35'
              : 'bg-[#171512] border-[#2A2621] opacity-65'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-[#2EC486] truncate">
              <Flame className="w-3 h-3 shrink-0" />
              Wager
            </span>
            <span className="font-mono text-[10px] text-[#A39A8C] tabular-nums shrink-0">
              {config.wagerRainRatePct}%/hr
            </span>
          </div>
          <div className="font-mono font-bold text-sm text-[#F4F0E8] tabular-nums leading-tight">
            {formatMoney(wagerPool)}
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-[#A39A8C] tabular-nums">
            <span>{config.wagerRainEnabled ? wagerCountdown : 'Paused'}</span>
            <span className={meetsWagerThreshold ? 'text-[#2EC486]' : 'text-[#8F877B]'}>
              {formatMoney(rain.hourlyWagerVolume)}
            </span>
          </div>
          <div className="h-1 rounded-full bg-[#24302A] overflow-hidden">
            <div
              className="h-full bg-[#2EC486] transition-[width] duration-700"
              style={{ width: `${config.wagerRainEnabled ? wagerProgress : 0}%` }}
            />
          </div>
          <button
            type="button"
            disabled={!config.wagerRainEnabled}
            onClick={onToggleJoinWagerRain}
            className={`mt-0.5 w-full py-1 rounded-md text-[10px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-50 ${
              rain.joinedWagerRain
                ? 'bg-[#2EC486]/20 text-[#5EE0AA] border border-[#2EC486]/45'
                : 'bg-[#2EC486] hover:bg-[#3BD696] text-[#0E1612] border border-transparent'
            }`}
          >
            {rain.joinedWagerRain ? (
              <>
                <Check className="w-3 h-3" />
                Joined
              </>
            ) : (
              'Join Rain'
            )}
          </button>
        </div>
      </div>

      {/* Pinned Admin Message */}
      {config.pinnedMessage.trim().length > 0 && (
        <div className="px-3 py-2 bg-[#211D16] border-b border-[#E5A93C]/25 flex items-start gap-2 text-[11px] text-[#E9DFCE] shrink-0">
          <Pin className="w-3.5 h-3.5 text-[#E5A93C] shrink-0 mt-0.5" />
          <span className="leading-snug break-words min-w-0">{config.pinnedMessage}</span>
        </div>
      )}

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto px-3 py-2.5 flex flex-col gap-2 min-h-0">
        {messages.map((msg) => {
          if (msg.kind === 'rain') {
            const isBalance = msg.rainType !== 'wager';
            return (
              <div
                key={msg.id}
                className={`rounded-lg p-2.5 border text-[11px] leading-snug flex items-start gap-2 ${
                  isBalance
                    ? 'bg-[#E5A93C]/12 border-[#E5A93C]/35 text-[#F4D99B]'
                    : 'bg-[#2EC486]/12 border-[#2EC486]/35 text-[#A5F0CE]'
                }`}
              >
                <CloudRain
                  className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                    isBalance ? 'text-[#E5A93C]' : 'text-[#2EC486]'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{msg.authorHandle}</div>
                  <div className="text-[#E6E0D5] mt-0.5">{msg.text}</div>
                </div>
              </div>
            );
          }

          if (msg.kind === 'system') {
            return (
              <div
                key={msg.id}
                className="rounded-lg px-2.5 py-2 bg-[#1D1A16] border border-[#2B2722] text-[11px] text-[#B8AFA0] leading-snug"
              >
                {msg.text}
              </div>
            );
          }

          return (
            <div
              key={msg.id}
              className="group rounded-lg px-2.5 py-2 bg-[#1B1815] hover:bg-[#211E1A] border border-transparent hover:border-[#2C2822] transition-colors"
            >
              <div className="flex items-center justify-between gap-2 mb-0.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`text-xs font-semibold truncate ${
                      msg.isAdmin ? 'text-[#E5A93C]' : 'text-[#E6E0D5]'
                    }`}
                  >
                    {msg.authorHandle}
                  </span>
                  {msg.isAdmin && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#E5A93C]/15 text-[#E5A93C] text-[9px] font-bold uppercase tracking-wide shrink-0">
                      <ShieldCheck className="w-2.5 h-2.5" />
                      Admin
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[10px] font-mono text-[#787064] tabular-nums">
                    {formatTime(msg.timestamp)}
                  </span>
                  {user.isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => onDeleteMessage(msg.id)}
                        aria-label="Delete message"
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-0.5 text-[#8F877B] hover:text-[#E55B4D] cursor-pointer transition-opacity"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                      {!msg.isAdmin && (
                        <button
                          type="button"
                          onClick={() => onBanHandle(msg.authorHandle)}
                          aria-label={`Mute ${msg.authorHandle}`}
                          className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-0.5 text-[#8F877B] hover:text-[#E55B4D] cursor-pointer transition-opacity"
                        >
                          <Ban className="w-3 h-3" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
              <p className="text-xs text-[#CFC7B9] leading-relaxed break-words">{msg.text}</p>
            </div>
          );
        })}
        <div ref={feedEndRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-2.5 border-t border-[#26221D] bg-[#181612] flex flex-col gap-1.5 shrink-0"
      >
        {error && (
          <div className="text-[11px] text-[#E55B4D] px-1">{error}</div>
        )}
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={draft}
            maxLength={config.chatMaxLength}
            disabled={(!config.chatEnabled && !user.isAdmin) || banned}
            onChange={(e) => {
              setDraft(e.target.value);
              if (error) setError(null);
            }}
            placeholder={
              banned
                ? 'You are muted in chat'
                : !config.chatEnabled && !user.isAdmin
                ? 'Chat paused by admin'
                : `Message as ${user.handle}...`
            }
            aria-label="Chat message"
            className="flex-1 min-w-0 rounded-lg bg-[#11100E] border border-[#302C26] focus:border-[#E5A93C] px-3 py-2 text-xs text-[#F4F0E8] placeholder:text-[#6E675C] outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={
              (!config.chatEnabled && !user.isAdmin) || banned || draft.trim().length === 0
            }
            aria-label="Send message"
            className="p-2 rounded-lg bg-[#E5A93C] hover:bg-[#F4C364] text-[#11100E] disabled:opacity-40 cursor-pointer transition-colors shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
        <div className="flex items-center justify-between text-[10px] text-[#787064] px-0.5">
          <span>
            {config.chatSlowmodeSec > 0 ? `Slowmode ${config.chatSlowmodeSec}s` : 'Public room'}
          </span>
          <span className="font-mono tabular-nums">
            {draft.length}/{config.chatMaxLength}
          </span>
        </div>
      </form>
    </div>
  );
}
