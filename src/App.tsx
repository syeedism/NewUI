import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LayoutGrid,
  Menu,
  X,
  Volume2,
  VolumeX,
  ShieldCheck,
  Wallet,
  ChevronLeft,
  MessageSquare,
  SlidersHorizontal,
  AlertTriangle,
  Megaphone,
} from 'lucide-react';
import type { BetRecord, GameId, PlayableGameId, SeedState } from './types/game';
import type {
  ChatMessage,
  PlatformConfig,
  PlatformState,
  RainType,
  UserAccount,
} from './types/platform';
import { GAMES_CATALOG, GAME_BY_ID } from './data/games';
import { generateClientSeed, generateRandomHex, sha256Hex } from './engine/fairness';
import { formatMoney } from './engine/math';
import {
  applyHouseEdgeMultiplier,
  calculateBalanceRainPool,
  calculateTotalPlatformBalance,
  calculateWagerRainPool,
  computeUserRainShare,
  createInitialPlatformState,
  createWelcomeMessages,
  isAdminEmail,
  isUserBanned,
  makeRainAnnouncementMessage,
  normalizePlatformState,
  roundMoney,
  sanitizeChatText,
} from './engine/platformLogic';
import { sound } from './utils/audio';
import { GameIcon } from './components/GameArtwork';
import { LobbyView } from './components/LobbyView';
import { FairnessModal } from './components/FairnessModal';
import { WalletModal } from './components/WalletModal';
import { RecentBetsTable } from './components/RecentBetsTable';
import { ChatPanel } from './components/ChatPanel';
import { AccountModal } from './components/AccountModal';
import { AdminPanel } from './components/AdminPanel';

// All 26 playable Originals
import { CrashGame } from './games/CrashGame';
import { DiceGame } from './games/DiceGame';
import { MinesGame } from './games/MinesGame';
import { PlinkoGame } from './games/PlinkoGame';
import { LimboGame } from './games/LimboGame';
import { KenoGame } from './games/KenoGame';
import { TowerGame } from './games/TowerGame';
import { HiloGame } from './games/HiloGame';
import { CoinflipGame } from './games/CoinflipGame';
import { WheelGame } from './games/WheelGame';
import { BlackjackGame } from './games/BlackjackGame';
import { RouletteGame } from './games/RouletteGame';
import { ChickenGame } from './games/ChickenGame';
import { PumpGame } from './games/PumpGame';
import { SlideGame } from './games/SlideGame';
import { DartsGame } from './games/DartsGame';
import { SnakesGame } from './games/SnakesGame';
import { RussianRouletteGame } from './games/RussianRouletteGame';
import { MolesGame } from './games/MolesGame';
import { CashHuntGame } from './games/CashHuntGame';
import { PacksGame } from './games/PacksGame';
import { FlappyGame } from './games/FlappyGame';
import { MarbleRaceGame } from './games/MarbleRaceGame';
import { LinesGame } from './games/LinesGame';
import { BlitzGame } from './games/BlitzGame';
import { SliceGame } from './games/SliceGame';

const STORAGE_KEY = 'aurum_originals_state_v1';
const PLATFORM_STORAGE_KEY = 'aurum_platform_state_v1';
const USER_STORAGE_KEY = 'aurum_user_v1';
const PLATFORM_CHANNEL_NAME = 'aurum_platform_bc_v1';

interface PersistedState {
  balance: number;
  bets: BetRecord[];
  totalWagered: number;
  totalWon: number;
  totalBets: number;
  seedState: SeedState;
}

function loadPlatformState(): PlatformState {
  try {
    const raw = localStorage.getItem(PLATFORM_STORAGE_KEY);
    if (raw) {
      return normalizePlatformState(JSON.parse(raw), Date.now());
    }
  } catch {
    // ignore storage errors
  }
  return createInitialPlatformState(Date.now());
}

function loadUserAccount(): UserAccount {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserAccount>;
      if (typeof parsed.handle === 'string' && parsed.handle.trim()) {
        const email = typeof parsed.email === 'string' ? parsed.email : '';
        return {
          id: typeof parsed.id === 'string' ? parsed.id : 'guest-local',
          email,
          handle: parsed.handle.trim().slice(0, 24),
          isAdmin: isAdminEmail(email),
          joinedAt: typeof parsed.joinedAt === 'number' ? parsed.joinedAt : Date.now(),
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    id: `u-${Math.random().toString(36).slice(2, 8)}`,
    email: '',
    handle: 'Player',
    isAdmin: false,
    joinedAt: Date.now(),
  };
}

function createInitialSeed(): SeedState {
  const serverSeed = generateRandomHex(32);
  return {
    serverSeed,
    serverSeedHash: sha256Hex(serverSeed),
    clientSeed: generateClientSeed(),
    nonce: 0,
  };
}

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (typeof parsed.balance === 'number' && parsed.seedState?.serverSeed) {
        return {
          balance: parsed.balance,
          bets: Array.isArray(parsed.bets) ? parsed.bets : [],
          totalWagered: typeof parsed.totalWagered === 'number' ? parsed.totalWagered : 0,
          totalWon: typeof parsed.totalWon === 'number' ? parsed.totalWon : 0,
          totalBets: typeof parsed.totalBets === 'number' ? parsed.totalBets : 0,
          seedState: parsed.seedState,
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    balance: 10000,
    bets: [],
    totalWagered: 0,
    totalWon: 0,
    totalBets: 0,
    seedState: createInitialSeed(),
  };
}

function getInitialGameFromQuery(): GameId {
  if (typeof window === 'undefined') return 'lobby';
  const params = new URLSearchParams(window.location.search);
  const g = params.get('game');
  if (g && g in GAME_BY_ID) return g as PlayableGameId;
  return 'lobby';
}

export default function App() {
  const [initial] = useState<PersistedState>(() => loadState());
  const [activeGame, setActiveGame] = useState<GameId>(() => getInitialGameFromQuery());
  const [balance, setBalance] = useState<number>(initial.balance);
  const balanceRef = useRef<number>(initial.balance);
  balanceRef.current = balance;
  const [bets, setBets] = useState<BetRecord[]>(initial.bets);
  const [totalWagered, setTotalWagered] = useState<number>(initial.totalWagered);
  const [totalWon, setTotalWon] = useState<number>(initial.totalWon);
  const [totalBets, setTotalBets] = useState<number>(initial.totalBets);
  const [seedState, setSeedState] = useState<SeedState>(initial.seedState);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [chatOpenDesktop, setChatOpenDesktop] = useState(true);
  const [chatOpenMobile, setChatOpenMobile] = useState(false);
  const [fairnessOpen, setFairnessOpen] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [user, setUser] = useState<UserAccount>(() => loadUserAccount());
  const [platform, setPlatform] = useState<PlatformState>(() => loadPlatformState());
  const platformRef = useRef<PlatformState>(platform);
  platformRef.current = platform;
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const bcRef = useRef<BroadcastChannel | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const persistPlatform = useCallback((next: PlatformState, broadcast = true) => {
    platformRef.current = next;
    try {
      localStorage.setItem(PLATFORM_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota
    }
    if (broadcast && bcRef.current) {
      try {
        bcRef.current.postMessage({ type: 'platform_sync', payload: next });
      } catch {
        // ignore closed channel
      }
    }
  }, []);

  const updatePlatform = useCallback(
    (updater: (prev: PlatformState) => PlatformState) => {
      setPlatform((prev) => {
        const next = updater(prev);
        persistPlatform(next, true);
        return next;
      });
    },
    [persistPlatform]
  );

  // Cross-tab live sync (BroadcastChannel + storage fallback)
  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(PLATFORM_CHANNEL_NAME);
      bcRef.current = ch;
      ch.onmessage = (ev) => {
        if (ev.data?.type === 'platform_sync' && ev.data.payload) {
          const synced = normalizePlatformState(ev.data.payload, Date.now());
          platformRef.current = synced;
          setPlatform(synced);
        }
      };
    }
    const onStorage = (e: StorageEvent) => {
      if (e.key === PLATFORM_STORAGE_KEY && e.newValue) {
        try {
          const synced = normalizePlatformState(JSON.parse(e.newValue), Date.now());
          platformRef.current = synced;
          setPlatform(synced);
        } catch {
          // ignore malformed sync
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
      bcRef.current?.close();
      bcRef.current = null;
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Persist user profile
  useEffect(() => {
    try {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    } catch {
      // ignore quota
    }
  }, [user]);

  const triggerRain = useCallback(
    (type: RainType, trigger: 'auto' | 'manual') => {
      const now = Date.now();
      const prev = platformRef.current;
      const cfg = prev.config;
      const rn = prev.rain;

      if (type === 'balance') {
        const totalBal = calculateTotalPlatformBalance(balanceRef.current, cfg);
        const poolVal = calculateBalanceRainPool(totalBal, cfg.balanceRainRatePct);
        const eligible =
          trigger === 'manual'
            ? true
            : rn.joinedBalanceRain && rn.hourlyWagerVolume >= cfg.balanceRainMinWager;
        const credited = computeUserRainShare({
          poolAmount: poolVal,
          distribution: 'equal',
          userEligible: eligible && poolVal > 0,
          userWager: rn.hourlyWagerVolume,
          totalEligibleWager: rn.hourlyWagerVolume,
          eligibleCount: 1,
        });
        const record = {
          id: `rb-${now}-${Math.random().toString(36).slice(2, 6)}`,
          type: 'balance' as const,
          poolAmount: poolVal,
          userShare: credited,
          participantsCount: eligible ? 1 : 0,
          trigger,
          timestamp: now,
        };
        const nextState: PlatformState = {
          ...prev,
          messages: [
            ...prev.messages.slice(-148),
            makeRainAnnouncementMessage('balance', poolVal, credited, trigger, now),
          ],
          rain: {
            ...rn,
            nextBalanceRainAt: now + Math.max(1, cfg.balanceRainIntervalMin) * 60 * 1000,
            totalBalanceRainDistributed: roundMoney(rn.totalBalanceRainDistributed + credited),
            history: [record, ...rn.history.slice(0, 49)],
          },
        };
        persistPlatform(nextState, true);
        setPlatform(nextState);

        if (credited > 0) {
          const nextBal = roundMoney(balanceRef.current + credited);
          balanceRef.current = nextBal;
          setBalance(nextBal);
          sound.win();
          showToast(`Balance Rain dropped! Claimed +${formatMoney(credited)}`);
        } else {
          showToast(`Balance Rain cycle completed (${formatMoney(poolVal)} pool).`);
        }
        return;
      }

      const poolVal = calculateWagerRainPool(
        rn.hourlyWagerVolume,
        cfg.wagerRainRatePct,
        cfg.wagerRainSeedPool
      );
      const eligible =
        trigger === 'manual'
          ? true
          : rn.joinedWagerRain && rn.hourlyWagerVolume >= cfg.wagerRainMinWager;
      const credited = computeUserRainShare({
        poolAmount: poolVal,
        distribution: cfg.wagerRainDistribution,
        userEligible: eligible && poolVal > 0,
        userWager: rn.hourlyWagerVolume,
        totalEligibleWager: rn.hourlyWagerVolume,
        eligibleCount: 1,
      });
      const record = {
        id: `rw-${now}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'wager' as const,
        poolAmount: poolVal,
        userShare: credited,
        participantsCount: eligible ? 1 : 0,
        trigger,
        timestamp: now,
      };
      const nextState: PlatformState = {
        ...prev,
        messages: [
          ...prev.messages.slice(-148),
          makeRainAnnouncementMessage('wager', poolVal, credited, trigger, now),
        ],
        rain: {
          ...rn,
          hourlyWagerVolume: 0,
          nextWagerRainAt: now + Math.max(1, cfg.wagerRainIntervalMin) * 60 * 1000,
          totalWagerRainDistributed: roundMoney(rn.totalWagerRainDistributed + credited),
          history: [record, ...rn.history.slice(0, 49)],
        },
      };
      persistPlatform(nextState, true);
      setPlatform(nextState);

      if (credited > 0) {
        const nextBal = roundMoney(balanceRef.current + credited);
        balanceRef.current = nextBal;
        setBalance(nextBal);
        sound.win();
        showToast(`Wager Rain dropped! Claimed +${formatMoney(credited)}`);
      } else {
        showToast(`Wager Rain cycle completed (${formatMoney(poolVal)} pool).`);
      }
    },
    [persistPlatform, showToast]
  );

  // Live 1-second tick for dual rain countdowns & automatic hourly drops
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      const cur = platformRef.current;
      if (cur.config.balanceRainEnabled && now >= cur.rain.nextBalanceRainAt) {
        triggerRain('balance', 'auto');
      }
      if (cur.config.wagerRainEnabled && now >= cur.rain.nextWagerRainAt) {
        triggerRain('wager', 'auto');
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [triggerRain]);

  // Sync state to localStorage & body dataset
  useEffect(() => {
    try {
      const payload: PersistedState = {
        balance,
        bets: bets.slice(0, 80),
        totalWagered,
        totalWon,
        totalBets,
        seedState,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota
    }
  }, [balance, bets, totalWagered, totalWon, totalBets, seedState]);

  useEffect(() => {
    document.body.dataset.state = activeGame === 'lobby' ? 'lobby' : 'playing';
    document.body.dataset.game = activeGame;
  }, [activeGame]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    sound.muted = next;
  };

  const selectGame = (id: GameId) => {
    setActiveGame(id);
    setMobileNavOpen(false);
    sound.click();
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const nextNonce = useCallback(() => {
    const cur = {
      serverSeed: seedState.serverSeed,
      serverSeedHash: seedState.serverSeedHash,
      clientSeed: seedState.clientSeed,
      nonce: seedState.nonce,
    };
    setSeedState((prev) => ({ ...prev, nonce: prev.nonce + 1 }));
    return cur;
  }, [seedState]);

  const activeGameRef = useRef<GameId>(activeGame);
  activeGameRef.current = activeGame;

  const placeWager = useCallback(
    (amount: number) => {
      if (!Number.isFinite(amount) || amount <= 0) return false;
      const cfg = platformRef.current.config;
      if (cfg.maintenanceMode && !user.isAdmin) {
        showToast(cfg.maintenanceMessage || 'Platform is paused for maintenance.');
        return false;
      }
      const curGame = activeGameRef.current;
      if (curGame !== 'lobby' && cfg.disabledGames.includes(curGame)) {
        showToast(`${GAME_BY_ID[curGame].name} is currently paused by admin.`);
        return false;
      }
      if (amount < cfg.minBet) {
        showToast(`Minimum bet is ${formatMoney(cfg.minBet)}.`);
        return false;
      }
      if (amount > cfg.maxBet) {
        showToast(`Maximum bet is ${formatMoney(cfg.maxBet)}.`);
        return false;
      }
      if (amount > balanceRef.current + 0.0001) return false;
      const next = Math.max(0, roundMoney(balanceRef.current - amount));
      balanceRef.current = next;
      setBalance(next);
      setTotalWagered((w) => roundMoney(w + amount));
      updatePlatform((prev) => ({
        ...prev,
        rain: {
          ...prev.rain,
          hourlyWagerVolume: roundMoney(prev.rain.hourlyWagerVolume + amount),
        },
      }));
      return true;
    },
    [showToast, updatePlatform, user.isAdmin]
  );

  const settleBet = useCallback(
    (opts: {
      game: PlayableGameId;
      betAmount: number;
      payout: number;
      multiplier: number;
      won: boolean;
      summary: string;
      nonce: number;
      clientSeed: string;
      serverSeedHash: string;
    }) => {
      const edgePct = platformRef.current.config.houseEdgePct;
      const adjustedMult =
        opts.multiplier > 0 ? applyHouseEdgeMultiplier(opts.multiplier, edgePct) : 0;
      const adjustedPayout =
        Math.abs(edgePct - 1.0) < 1e-9
          ? opts.payout
          : opts.payout > 0
          ? roundMoney(opts.betAmount * adjustedMult)
          : 0;

      if (adjustedPayout > 0) {
        const next = roundMoney(balanceRef.current + adjustedPayout);
        balanceRef.current = next;
        setBalance(next);
        setTotalWon((w) => roundMoney(w + adjustedPayout));
      }
      setTotalBets((n) => n + 1);
      const record: BetRecord = {
        id: `${Date.now()}-${opts.nonce}-${Math.random().toString(36).slice(2, 6)}`,
        game: opts.game,
        gameName: GAME_BY_ID[opts.game].name,
        betAmount: opts.betAmount,
        multiplier: adjustedMult,
        payout: adjustedPayout,
        profit: roundMoney(adjustedPayout - opts.betAmount),
        won: opts.won,
        timestamp: Date.now(),
        nonce: opts.nonce,
        clientSeed: opts.clientSeed,
        serverSeedHash: opts.serverSeedHash,
        summary: opts.summary,
      };
      setBets((prev) => [record, ...prev.slice(0, 79)]);
    },
    []
  );

  const rotateSeed = () => {
    const newServer = generateRandomHex(32);
    setSeedState((prev) => ({
      serverSeed: newServer,
      serverSeedHash: sha256Hex(newServer),
      clientSeed: prev.clientSeed,
      nonce: 0,
      previousServerSeed: prev.serverSeed,
      previousServerSeedHash: prev.serverSeedHash,
      previousClientSeed: prev.clientSeed,
      previousNonce: Math.max(0, prev.nonce - 1),
    }));
  };

  const handleSendMessage = useCallback(
    (rawText: string): { ok: boolean; error?: string } => {
      const cfg = platformRef.current.config;
      if (!cfg.chatEnabled && !user.isAdmin) {
        return { ok: false, error: 'Chat is paused by the administrator.' };
      }
      if (!user.isAdmin && isUserBanned(user.handle, user.email, cfg.bannedUsers)) {
        return { ok: false, error: 'You are currently muted in chat.' };
      }
      const text = sanitizeChatText(rawText, cfg.chatMaxLength);
      if (!text) return { ok: false, error: 'Message cannot be empty.' };

      const now = Date.now();
      const key = user.handle.toLowerCase();
      const lastSent = platformRef.current.lastSentByHandle[key] || 0;
      if (!user.isAdmin && cfg.chatSlowmodeSec > 0 && now - lastSent < cfg.chatSlowmodeSec * 1000) {
        const wait = Math.ceil((cfg.chatSlowmodeSec * 1000 - (now - lastSent)) / 1000);
        return { ok: false, error: `Slowmode active. Wait ${wait}s.` };
      }

      const msg: ChatMessage = {
        id: `m-${now}-${Math.random().toString(36).slice(2, 6)}`,
        authorId: user.id,
        authorHandle: user.handle,
        authorEmail: user.email || undefined,
        isAdmin: user.isAdmin,
        kind: user.isAdmin ? 'admin' : 'user',
        text,
        timestamp: now,
      };
      updatePlatform((prev) => ({
        ...prev,
        messages: [...prev.messages.slice(-149), msg],
        lastSentByHandle: { ...prev.lastSentByHandle, [key]: now },
      }));
      return { ok: true };
    },
    [updatePlatform, user]
  );

  const handleUpdateConfig = useCallback(
    (patch: Partial<PlatformConfig>) => {
      updatePlatform((prev) => {
        const nextConfig = { ...prev.config, ...patch };
        const nextRain = { ...prev.rain };
        if (
          typeof patch.balanceRainIntervalMin === 'number' &&
          patch.balanceRainIntervalMin !== prev.config.balanceRainIntervalMin
        ) {
          nextRain.nextBalanceRainAt = Date.now() + Math.max(1, patch.balanceRainIntervalMin) * 60 * 1000;
        }
        if (
          typeof patch.wagerRainIntervalMin === 'number' &&
          patch.wagerRainIntervalMin !== prev.config.wagerRainIntervalMin
        ) {
          nextRain.nextWagerRainAt = Date.now() + Math.max(1, patch.wagerRainIntervalMin) * 60 * 1000;
        }
        return { ...prev, config: nextConfig, rain: nextRain };
      });
    },
    [updatePlatform]
  );

  const gameProps = { balance, seedState, nextNonce, placeWager, settleBet };

  const renderActiveGame = () => {
    if (activeGame === 'lobby') {
      return (
        <LobbyView
          onSelectGame={selectGame}
          disabledGames={platform.config.disabledGames}
          featuredGameId={platform.config.featuredGameId}
        />
      );
    }

    if (platform.config.maintenanceMode && !user.isAdmin) {
      return (
        <div className="rounded-xl border border-[#E5A93C]/35 bg-[#1A1815] p-8 sm:p-12 text-center flex flex-col items-center gap-4">
          <AlertTriangle className="w-10 h-10 text-[#E5A93C]" />
          <h2 className="font-display font-bold text-xl text-[#F4F0E8]">Platform Maintenance</h2>
          <p className="text-sm text-[#A39A8C] max-w-md">{platform.config.maintenanceMessage}</p>
          <button
            type="button"
            onClick={() => selectGame('lobby')}
            className="px-5 py-2.5 rounded-lg bg-[#23201C] hover:bg-[#2E2A25] border border-[#38332C] text-xs font-semibold text-[#F4F0E8] cursor-pointer"
          >
            Back to Lobby
          </button>
        </div>
      );
    }

    if (platform.config.disabledGames.includes(activeGame)) {
      return (
        <div className="rounded-xl border border-[#E55B4D]/35 bg-[#1A1815] p-8 sm:p-12 text-center flex flex-col items-center gap-4">
          <AlertTriangle className="w-10 h-10 text-[#E55B4D]" />
          <h2 className="font-display font-bold text-xl text-[#F4F0E8]">
            {GAME_BY_ID[activeGame].name} Paused
          </h2>
          <p className="text-sm text-[#A39A8C] max-w-md">
            This game is temporarily disabled by the platform administrator.
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => selectGame('lobby')}
              className="px-5 py-2.5 rounded-lg bg-[#23201C] hover:bg-[#2E2A25] border border-[#38332C] text-xs font-semibold text-[#F4F0E8] cursor-pointer"
            >
              Back to Lobby
            </button>
            {user.isAdmin && (
              <button
                type="button"
                onClick={() => setAdminOpen(true)}
                className="px-5 py-2.5 rounded-lg bg-[#E5A93C] hover:bg-[#F4C364] text-[#11100E] text-xs font-semibold cursor-pointer"
              >
                Manage in Admin
              </button>
            )}
          </div>
        </div>
      );
    }

    switch (activeGame) {
      case 'crash': return <CrashGame {...gameProps} />;
      case 'dice': return <DiceGame {...gameProps} />;
      case 'mines': return <MinesGame {...gameProps} />;
      case 'plinko': return <PlinkoGame {...gameProps} />;
      case 'limbo': return <LimboGame {...gameProps} />;
      case 'keno': return <KenoGame {...gameProps} />;
      case 'tower': return <TowerGame {...gameProps} />;
      case 'hilo': return <HiloGame {...gameProps} />;
      case 'coinflip': return <CoinflipGame {...gameProps} />;
      case 'wheel': return <WheelGame {...gameProps} />;
      case 'blackjack': return <BlackjackGame {...gameProps} />;
      case 'roulette': return <RouletteGame {...gameProps} />;
      case 'chicken': return <ChickenGame {...gameProps} />;
      case 'pump': return <PumpGame {...gameProps} />;
      case 'slide': return <SlideGame {...gameProps} />;
      case 'darts': return <DartsGame {...gameProps} />;
      case 'snakes': return <SnakesGame {...gameProps} />;
      case 'russian': return <RussianRouletteGame {...gameProps} />;
      case 'moles': return <MolesGame {...gameProps} />;
      case 'cashhunt': return <CashHuntGame {...gameProps} />;
      case 'packs': return <PacksGame {...gameProps} />;
      case 'flappy': return <FlappyGame {...gameProps} />;
      case 'marblerace': return <MarbleRaceGame {...gameProps} />;
      case 'lines': return <LinesGame {...gameProps} />;
      case 'blitz': return <BlitzGame {...gameProps} />;
      case 'slice': return <SliceGame {...gameProps} />;
      default:
        return (
          <LobbyView
            onSelectGame={selectGame}
            disabledGames={platform.config.disabledGames}
            featuredGameId={platform.config.featuredGameId}
          />
        );
    }
  };

  const currentMeta = activeGame !== 'lobby' ? GAME_BY_ID[activeGame] : null;

  const sidebarContent = (
    <nav aria-label="Games navigation" className="flex flex-col gap-1 p-3 overflow-y-auto flex-1">
      <button
        type="button"
        onClick={() => selectGame('lobby')}
        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
          activeGame === 'lobby'
            ? 'bg-[#E5A93C]/15 text-[#E5A93C] border border-[#E5A93C]/40'
            : 'text-[#C9C1B4] hover:text-[#F4F0E8] hover:bg-[#23201C] border border-transparent'
        }`}
      >
        <LayoutGrid className="w-4 h-4 shrink-0" />
        All Originals (26)
      </button>

      <div className="px-3 pt-4 pb-1.5 text-[11px] font-medium text-[#787064]">Originals</div>
      {GAMES_CATALOG.map((g) => {
        const isActive = activeGame === g.id;
        const isPaused = platform.config.disabledGames.includes(g.id);
        return (
          <button
            key={g.id}
            type="button"
            onClick={() => selectGame(g.id)}
            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              isActive
                ? 'bg-[#28241E] text-[#F4F0E8] border border-[#433D34]'
                : 'text-[#A39A8C] hover:text-[#F4F0E8] hover:bg-[#211E1A] border border-transparent'
            } ${isPaused ? 'opacity-60' : ''}`}
          >
            <span className="flex items-center gap-2.5 min-w-0 truncate">
              <GameIcon id={g.id} className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#E5A93C]' : 'text-[#8F877B]'}`} />
              <span className="truncate">{g.name}</span>
            </span>
            {isPaused && <span className="w-1.5 h-1.5 rounded-full bg-[#E55B4D] shrink-0" />}
          </button>
        );
      })}
    </nav>
  );

  const chatPanelElement = (
    <ChatPanel
      messages={platform.messages}
      config={platform.config}
      rain={platform.rain}
      user={user}
      balance={balance}
      nowMs={nowMs}
      onSendMessage={handleSendMessage}
      onToggleJoinBalanceRain={() =>
        updatePlatform((prev) => ({
          ...prev,
          rain: { ...prev.rain, joinedBalanceRain: !prev.rain.joinedBalanceRain },
        }))
      }
      onToggleJoinWagerRain={() =>
        updatePlatform((prev) => ({
          ...prev,
          rain: { ...prev.rain, joinedWagerRain: !prev.rain.joinedWagerRain },
        }))
      }
      onDeleteMessage={(id) =>
        updatePlatform((prev) => ({
          ...prev,
          messages: prev.messages.filter((m) => m.id !== id),
        }))
      }
      onBanHandle={(handle) =>
        updatePlatform((prev) => {
          const exists = prev.config.bannedUsers.some(
            (u) => u.toLowerCase() === handle.toLowerCase()
          );
          if (exists) return prev;
          return {
            ...prev,
            config: {
              ...prev.config,
              bannedUsers: [...prev.config.bannedUsers, handle],
            },
          };
        })
      }
      onOpenAccount={() => setAccountOpen(true)}
    />
  );

  const handleToggleChat = () => {
    if (window.innerWidth >= 1280) {
      setChatOpenDesktop((v) => !v);
    } else {
      setChatOpenMobile((v) => !v);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#11100E] text-[#F4F0E8]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-14 px-2.5 sm:px-5 bg-[#161411] border-b border-[#2B2722] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open games menu"
            className="lg:hidden p-1.5 sm:p-2 rounded-lg text-[#C9C1B4] hover:text-[#F4F0E8] hover:bg-[#23201C] cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => selectGame('lobby')}
            className="font-display font-bold text-sm sm:text-lg tracking-wider text-[#F4F0E8] whitespace-nowrap shrink-0 cursor-pointer"
          >
            AURUM
          </button>
        </div>

        {/* Balance Display */}
        <button
          type="button"
          onClick={() => setWalletOpen(true)}
          aria-label="Open wallet"
          className="flex items-center rounded-lg bg-[#11100E] border border-[#302C26] hover:border-[#E5A93C]/60 overflow-hidden cursor-pointer transition-colors shrink-0"
        >
          <span className="px-2 sm:px-3.5 py-1.5 font-mono font-semibold text-xs sm:text-sm text-[#F4F0E8] tabular-nums whitespace-nowrap">
            {formatMoney(balance)}
          </span>
          <span className="px-2 sm:px-3 py-1.5 bg-[#E5A93C] text-[#11100E] text-xs font-display font-semibold flex items-center gap-1.5 whitespace-nowrap">
            <Wallet className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Wallet</span>
          </span>
        </button>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => (user.isAdmin ? setAdminOpen(true) : setAccountOpen(true))}
            aria-label={user.isAdmin ? 'Open admin panel' : 'Sign in for admin panel'}
            title={user.isAdmin ? 'Admin Panel (syeedly@gmail.com)' : 'Account / Admin Sign In'}
            className={`p-1.5 sm:p-2 rounded-lg border cursor-pointer transition-colors flex items-center gap-1.5 ${
              user.isAdmin
                ? 'bg-[#E5A93C]/15 border-[#E5A93C]/50 text-[#E5A93C] hover:bg-[#E5A93C]/25'
                : 'bg-[#1E1B17] border-[#302C26] text-[#C9C1B4] hover:text-[#E5A93C] hover:bg-[#2A2621]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span className="hidden md:inline text-xs font-medium">Admin</span>
          </button>
          <button
            type="button"
            onClick={() => setFairnessOpen(true)}
            aria-label="Provably fair settings"
            className="hidden sm:flex p-1.5 sm:p-2 rounded-lg bg-[#1E1B17] hover:bg-[#2A2621] border border-[#302C26] text-[#C9C1B4] hover:text-[#E5A93C] cursor-pointer transition-colors"
          >
            <ShieldCheck className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-1.5 sm:p-2 rounded-lg bg-[#1E1B17] hover:bg-[#2A2621] border border-[#302C26] text-[#C9C1B4] hover:text-[#F4F0E8] cursor-pointer transition-colors"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={handleToggleChat}
            aria-label="Toggle public chatroom"
            className={`p-1.5 sm:p-2 rounded-lg border cursor-pointer transition-colors ${
              chatOpenDesktop
                ? 'xl:bg-[#2EC486]/15 xl:border-[#2EC486]/45 xl:text-[#5EE0AA] bg-[#1E1B17] border-[#302C26] text-[#C9C1B4]'
                : 'bg-[#1E1B17] hover:bg-[#2A2621] border-[#302C26] text-[#C9C1B4] hover:text-[#F4F0E8]'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="flex-1 flex min-w-0">
        {/* Desktop Left Game Sidebar */}
        <aside className="hidden lg:flex flex-col w-[212px] shrink-0 bg-[#151310] border-r border-[#26221D] sticky top-14 h-[calc(100vh-3.5rem)]">
          {sidebarContent}
        </aside>

        {/* Mobile Left Nav Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="fixed inset-0 bg-black/70" onClick={() => setMobileNavOpen(false)} />
            <aside className="relative z-10 w-64 max-w-[82vw] bg-[#151310] border-r border-[#2B2722] flex flex-col h-full">
              <div className="flex items-center justify-between px-4 h-14 border-b border-[#2B2722]">
                <span className="font-display font-bold tracking-wider text-[#F4F0E8]">AURUM</span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close games menu"
                  className="p-1.5 text-[#A39A8C] hover:text-[#F4F0E8] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-5 lg:p-6 max-w-[1280px] mx-auto w-full flex flex-col">
          {platform.config.siteAnnouncement.trim().length > 0 && (
            <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-[#E5A93C]/12 border border-[#E5A93C]/35 text-xs text-[#F4D99B] flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#E5A93C] shrink-0" />
              <span className="min-w-0 break-words">{platform.config.siteAnnouncement}</span>
            </div>
          )}

          {currentMeta && (
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => selectGame('lobby')}
                  className="p-1.5 rounded-lg bg-[#1A1815] hover:bg-[#26221D] border border-[#2B2722] text-[#C9C1B4] hover:text-[#F4F0E8] cursor-pointer"
                  aria-label="Back to lobby"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <h1 className="font-display font-bold text-xl text-[#F4F0E8] flex items-center gap-2">
                    <GameIcon id={currentMeta.id} className="w-5 h-5 text-[#E5A93C]" />
                    <span>{currentMeta.name}</span>
                  </h1>
                  <div className="text-xs text-[#8F877B] flex items-center gap-2">
                    <span>{currentMeta.rtp} RTP</span>
                    <span aria-hidden="true">·</span>
                    <span>Max {currentMeta.maxMultiplier}</span>
                    <span aria-hidden="true" className="hidden sm:inline">·</span>
                    <span className="hidden sm:inline truncate">{currentMeta.tagline}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFairnessOpen(true)}
                className="text-xs text-[#A39A8C] hover:text-[#E5A93C] flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Fairness
              </button>
            </div>
          )}

          {renderActiveGame()}

          <RecentBetsTable bets={bets} onSelectGame={selectGame} />

          <footer className="mt-10 pt-5 border-t border-[#24211D] flex flex-wrap items-center justify-between gap-2 text-xs text-[#787064]">
            <span>Aurum Originals · Free-play virtual credits only</span>
            <span>SHA-256 Provably Fair · 26 playable titles</span>
          </footer>
        </main>

        {/* Desktop Right Public Chatroom Sidebar */}
        {chatOpenDesktop && (
          <aside
            aria-label="Public chatroom"
            className="hidden xl:flex flex-col w-[312px] shrink-0 bg-[#151310] border-l border-[#26221D] sticky top-14 h-[calc(100vh-3.5rem)]"
          >
            {chatPanelElement}
          </aside>
        )}

        {/* Mobile / Tablet Slide-Over Chat Drawer */}
        {chatOpenMobile && (
          <div className="fixed inset-0 z-50 xl:hidden flex justify-end">
            <div className="fixed inset-0 bg-black/70" onClick={() => setChatOpenMobile(false)} />
            <aside className="relative z-10 w-[320px] max-w-[92vw] h-full bg-[#151310] border-l border-[#2B2722] flex flex-col">
              <ChatPanel
                messages={platform.messages}
                config={platform.config}
                rain={platform.rain}
                user={user}
                balance={balance}
                nowMs={nowMs}
                onSendMessage={handleSendMessage}
                onToggleJoinBalanceRain={() =>
                  updatePlatform((prev) => ({
                    ...prev,
                    rain: { ...prev.rain, joinedBalanceRain: !prev.rain.joinedBalanceRain },
                  }))
                }
                onToggleJoinWagerRain={() =>
                  updatePlatform((prev) => ({
                    ...prev,
                    rain: { ...prev.rain, joinedWagerRain: !prev.rain.joinedWagerRain },
                  }))
                }
                onDeleteMessage={(id) =>
                  updatePlatform((prev) => ({
                    ...prev,
                    messages: prev.messages.filter((m) => m.id !== id),
                  }))
                }
                onBanHandle={(handle) =>
                  updatePlatform((prev) => {
                    const exists = prev.config.bannedUsers.some(
                      (u) => u.toLowerCase() === handle.toLowerCase()
                    );
                    if (exists) return prev;
                    return {
                      ...prev,
                      config: {
                        ...prev.config,
                        bannedUsers: [...prev.config.bannedUsers, handle],
                      },
                    };
                  })
                }
                onOpenAccount={() => {
                  setChatOpenMobile(false);
                  setAccountOpen(true);
                }}
                onCloseMobile={() => setChatOpenMobile(false)}
              />
            </aside>
          </div>
        )}
      </div>

      {/* Non-blocking Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-lg bg-[#23201C] border border-[#E5A93C]/50 text-xs font-medium text-[#F4F0E8] shadow-xl max-w-[90vw] text-center"
        >
          {toast}
        </div>
      )}

      <FairnessModal
        open={fairnessOpen}
        onClose={() => setFairnessOpen(false)}
        seedState={seedState}
        onUpdateClientSeed={(seed) => setSeedState((prev) => ({ ...prev, clientSeed: seed }))}
        onRotateSeed={rotateSeed}
      />
      <WalletModal
        open={walletOpen}
        onClose={() => setWalletOpen(false)}
        balance={balance}
        totalWagered={totalWagered}
        totalWon={totalWon}
        totalBets={totalBets}
        allowFreeRefills={platform.config.allowFreeRefills}
        startingBalance={platform.config.startingBalance}
        onAddFunds={(amt) => {
          if (!platform.config.allowFreeRefills && !user.isAdmin) return;
          setBalance((prev) => roundMoney(prev + amt));
        }}
        onResetBankroll={() => {
          const startBal = platform.config.startingBalance || 10000;
          balanceRef.current = startBal;
          setBalance(startBal);
          setTotalWagered(0);
          setTotalWon(0);
          setTotalBets(0);
          setBets([]);
        }}
      />
      <AccountModal
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        user={user}
        onSignIn={(email, handle) => {
          const isAdmin = isAdminEmail(email);
          setUser({
            id: isAdmin ? 'admin-syeed' : user.id,
            email,
            handle,
            isAdmin,
            joinedAt: user.joinedAt,
          });
          showToast(isAdmin ? 'Admin access unlocked (syeedly@gmail.com).' : `Signed in as ${handle}.`);
        }}
        onOpenAdmin={() => setAdminOpen(true)}
      />
      <AdminPanel
        open={adminOpen}
        onClose={() => setAdminOpen(false)}
        user={user}
        platform={platform}
        balance={balance}
        totalWagered={totalWagered}
        totalWon={totalWon}
        totalBets={totalBets}
        nowMs={nowMs}
        onUpdateConfig={handleUpdateConfig}
        onTriggerRain={(type) => triggerRain(type, 'manual')}
        onResetRainTimers={() => {
          const now = Date.now();
          updatePlatform((prev) => ({
            ...prev,
            rain: {
              ...prev.rain,
              nextBalanceRainAt: now + Math.max(1, prev.config.balanceRainIntervalMin) * 60 * 1000,
              nextWagerRainAt: now + Math.max(1, prev.config.wagerRainIntervalMin) * 60 * 1000,
            },
          }));
          showToast('Rain timers reset.');
        }}
        onResetHourlyWager={() => {
          updatePlatform((prev) => ({
            ...prev,
            rain: { ...prev.rain, hourlyWagerVolume: 0 },
          }));
          showToast('Hourly wager counter reset.');
        }}
        onPostAdminAnnouncement={(text) => {
          const now = Date.now();
          updatePlatform((prev) => ({
            ...prev,
            messages: [
              ...prev.messages.slice(-149),
              {
                id: `adm-${now}-${Math.random().toString(36).slice(2, 6)}`,
                authorId: user.id,
                authorHandle: user.handle,
                authorEmail: user.email,
                isAdmin: true,
                kind: 'admin',
                text,
                timestamp: now,
              },
            ],
          }));
          showToast('Posted admin announcement to public chat.');
        }}
        onClearChat={() => {
          updatePlatform((prev) => ({
            ...prev,
            messages: createWelcomeMessages(Date.now()),
          }));
          showToast('Chat messages cleared.');
        }}
        onBanUser={(handle) =>
          updatePlatform((prev) => ({
            ...prev,
            config: {
              ...prev.config,
              bannedUsers: prev.config.bannedUsers.includes(handle)
                ? prev.config.bannedUsers
                : [...prev.config.bannedUsers, handle],
            },
          }))
        }
        onUnbanUser={(handle) =>
          updatePlatform((prev) => ({
            ...prev,
            config: {
              ...prev.config,
              bannedUsers: prev.config.bannedUsers.filter((u) => u !== handle),
            },
          }))
        }
        onAdjustBalance={(newBalance) => {
          const safe = Math.max(0, roundMoney(newBalance));
          balanceRef.current = safe;
          setBalance(safe);
          showToast(`Balance updated to ${formatMoney(safe)}.`);
        }}
        onResetConfig={() => {
          const fresh = createInitialPlatformState(Date.now());
          updatePlatform((prev) => ({
            ...prev,
            config: fresh.config,
            rain: {
              ...prev.rain,
              nextBalanceRainAt: fresh.rain.nextBalanceRainAt,
              nextWagerRainAt: fresh.rain.nextWagerRainAt,
            },
          }));
          showToast('Platform settings reset to defaults.');
        }}
      />
    </div>
  );
}
