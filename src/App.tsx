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
} from 'lucide-react';
import type { BetRecord, GameId, PlayableGameId, SeedState } from './types/game';
import { GAMES_CATALOG, GAME_BY_ID } from './data/games';
import { generateClientSeed, generateRandomHex, sha256Hex } from './engine/fairness';
import { formatMoney } from './engine/math';
import { sound } from './utils/audio';
import { GameIcon } from './components/GameArtwork';
import { LobbyView } from './components/LobbyView';
import { FairnessModal } from './components/FairnessModal';
import { WalletModal } from './components/WalletModal';
import { RecentBetsTable } from './components/RecentBetsTable';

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

interface PersistedState {
  balance: number;
  bets: BetRecord[];
  totalWagered: number;
  totalWon: number;
  totalBets: number;
  seedState: SeedState;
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
  const [fairnessOpen, setFairnessOpen] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const [muted, setMuted] = useState(false);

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

  const placeWager = useCallback((amount: number) => {
    if (!Number.isFinite(amount) || amount <= 0) return false;
    if (amount > balanceRef.current + 0.0001) return false;
    const next = Math.max(0, Math.round((balanceRef.current - amount) * 100) / 100);
    balanceRef.current = next;
    setBalance(next);
    setTotalWagered((w) => Math.round((w + amount) * 100) / 100);
    return true;
  }, []);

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
      if (opts.payout > 0) {
        const next = Math.round((balanceRef.current + opts.payout) * 100) / 100;
        balanceRef.current = next;
        setBalance(next);
        setTotalWon((w) => Math.round((w + opts.payout) * 100) / 100);
      }
      setTotalBets((n) => n + 1);
      const record: BetRecord = {
        id: `${Date.now()}-${opts.nonce}-${Math.random().toString(36).slice(2, 6)}`,
        game: opts.game,
        gameName: GAME_BY_ID[opts.game].name,
        betAmount: opts.betAmount,
        multiplier: opts.multiplier,
        payout: opts.payout,
        profit: Math.round((opts.payout - opts.betAmount) * 100) / 100,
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

  const gameProps = { balance, seedState, nextNonce, placeWager, settleBet };

  const renderActiveGame = () => {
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
      default: return <LobbyView onSelectGame={selectGame} />;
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
        return (
          <button
            key={g.id}
            type="button"
            onClick={() => selectGame(g.id)}
            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              isActive
                ? 'bg-[#28241E] text-[#F4F0E8] border border-[#433D34]'
                : 'text-[#A39A8C] hover:text-[#F4F0E8] hover:bg-[#211E1A] border border-transparent'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0 truncate">
              <GameIcon id={g.id} className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#E5A93C]' : 'text-[#8F877B]'}`} />
              <span className="truncate">{g.name}</span>
            </span>
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#11100E] text-[#F4F0E8]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-14 px-3 sm:px-6 bg-[#161411] border-b border-[#2B2722] flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open games menu"
            className="lg:hidden p-2 rounded-lg text-[#C9C1B4] hover:text-[#F4F0E8] hover:bg-[#23201C] cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => selectGame('lobby')}
            className="font-display font-bold text-base sm:text-lg tracking-wider text-[#F4F0E8] whitespace-nowrap shrink-0 cursor-pointer"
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
          <span className="px-2.5 sm:px-3.5 py-1.5 font-mono font-semibold text-xs sm:text-sm text-[#F4F0E8] tabular-nums whitespace-nowrap">
            {formatMoney(balance)}
          </span>
          <span className="px-2.5 sm:px-3 py-1.5 bg-[#E5A93C] text-[#11100E] text-xs font-display font-semibold flex items-center gap-1.5 whitespace-nowrap">
            <Wallet className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Wallet</span>
          </span>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setFairnessOpen(true)}
            aria-label="Provably fair settings"
            className="p-2 rounded-lg bg-[#1E1B17] hover:bg-[#2A2621] border border-[#302C26] text-[#C9C1B4] hover:text-[#E5A93C] cursor-pointer transition-colors"
          >
            <ShieldCheck className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-2 rounded-lg bg-[#1E1B17] hover:bg-[#2A2621] border border-[#302C26] text-[#C9C1B4] hover:text-[#F4F0E8] cursor-pointer transition-colors"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <div className="flex-1 flex min-w-0">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex flex-col w-[228px] shrink-0 bg-[#151310] border-r border-[#26221D] sticky top-14 h-[calc(100vh-3.5rem)]">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer */}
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
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-7 max-w-[1360px] mx-auto w-full flex flex-col">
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
      </div>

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
        onAddFunds={(amt) => setBalance((prev) => Math.round((prev + amt) * 100) / 100)}
        onResetBankroll={() => {
          setBalance(10000);
          setTotalWagered(0);
          setTotalWon(0);
          setTotalBets(0);
          setBets([]);
        }}
      />
    </div>
  );
}
