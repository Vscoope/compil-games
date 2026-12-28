import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import type {
  GameId,
  GamePreferences,
  GameRecords,
  HubFilter,
  MemorySize,
  MinesweeperDifficulty,
  SnakeSpeed,
  ViewId,
} from './lib/types';
import {
  archiveCurrentLife,
  clearRecordsStorage,
  createEmptyRecords,
  formatMoney,
  formatSeconds,
  loadPreferences,
  loadRecords,
  savePreferences,
  saveRecords,
  STARTING_BANKROLL,
} from './lib/storage';
import { getLocalDateKey, getVipStatus } from './lib/vip';
import { playSound, setSoundMuted } from './lib/sound';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { Footer } from './components/Footer';
import { GameHub } from './components/GameHub';
import { GameThumbIcon } from './components/GameCoverArt';

const Minesweeper = lazy(() =>
  import('./components/games/Minesweeper').then((m) => ({ default: m.Minesweeper })),
);
const Game2048 = lazy(() =>
  import('./components/games/Game2048').then((m) => ({ default: m.Game2048 })),
);
const SnakeGame = lazy(() =>
  import('./components/games/SnakeGame').then((m) => ({ default: m.SnakeGame })),
);
const MemoryGame = lazy(() =>
  import('./components/games/MemoryGame').then((m) => ({ default: m.MemoryGame })),
);
const ReactionGame = lazy(() =>
  import('./components/games/ReactionGame').then((m) => ({ default: m.ReactionGame })),
);
const TicTacToeGame = lazy(() =>
  import('./components/games/TicTacToeGame').then((m) => ({ default: m.TicTacToeGame })),
);
const ConnectFourGame = lazy(() =>
  import('./components/games/ConnectFourGame').then((m) => ({ default: m.ConnectFourGame })),
);
const SimonGame = lazy(() =>
  import('./components/games/SimonGame').then((m) => ({ default: m.SimonGame })),
);
const BlackjackGame = lazy(() =>
  import('./components/casino/BlackjackGame').then((m) => ({ default: m.BlackjackGame })),
);
const RouletteGame = lazy(() =>
  import('./components/casino/RouletteGame').then((m) => ({ default: m.RouletteGame })),
);
const CrashGame = lazy(() =>
  import('./components/casino/CrashGame').then((m) => ({ default: m.CrashGame })),
);
const AlleyLootGame = lazy(() =>
  import('./components/casino/AlleyLootGame').then((m) => ({ default: m.AlleyLootGame })),
);
const AshfallSlotGame = lazy(() =>
  import('./components/casino/AshfallSlotGame').then((m) => ({ default: m.AshfallSlotGame })),
);
const MinesOriginalGame = lazy(() =>
  import('./components/casino/MinesOriginalGame').then((m) => ({ default: m.MinesOriginalGame })),
);
const PlinkoOriginalGame = lazy(() =>
  import('./components/casino/PlinkoOriginalGame').then((m) => ({ default: m.PlinkoOriginalGame })),
);
const DiceOriginalGame = lazy(() =>
  import('./components/casino/DiceOriginalGame').then((m) => ({ default: m.DiceOriginalGame })),
);
const LimboOriginalGame = lazy(() =>
  import('./components/casino/LimboOriginalGame').then((m) => ({ default: m.LimboOriginalGame })),
);
const TowersOriginalGame = lazy(() =>
  import('./components/casino/TowersOriginalGame').then((m) => ({ default: m.TowersOriginalGame })),
);
const SlotsGame = lazy(() =>
  import('./components/casino/SlotsGame').then((m) => ({ default: m.SlotsGame })),
);
const DiamondSlotsGame = lazy(() =>
  import('./components/casino/DiamondSlotsGame').then((m) => ({ default: m.DiamondSlotsGame })),
);
const ClusterSlotsGame = lazy(() =>
  import('./components/casino/ClusterSlotsGame').then((m) => ({ default: m.ClusterSlotsGame })),
);
const VideoPokerGame = lazy(() =>
  import('./components/casino/VideoPokerGame').then((m) => ({ default: m.VideoPokerGame })),
);
const HiLoGame = lazy(() =>
  import('./components/casino/HiLoGame').then((m) => ({ default: m.HiLoGame })),
);
const AppSwitcher = lazy(() =>
  import('./components/AppSwitcher').then((m) => ({ default: m.AppSwitcher })),
);

function GameLoadingFallback() {
  return (
    <div
      role="status"
      aria-label="Loading game"
      className="flex min-h-[420px] items-center justify-center rounded-lg border border-[#262b36] bg-[#090b0e]"
    >
      <div className="flex flex-col items-center gap-3 text-xs font-medium text-[#6b7280]">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#262b36] border-t-[#2563eb]" />
        <span>Loading game…</span>
      </div>
    </div>
  );
}

class GameErrorBoundary extends Component<
  { resetKey: string; onGoHome: () => void; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[320px] flex-col items-center justify-center gap-4 rounded-lg border border-[#262b36] bg-[#090b0e] p-6 text-center">
          <p className="text-sm font-semibold text-white">Couldn’t load this view.</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="rounded bg-[#2563eb] px-4 py-2 text-xs font-bold text-[#ffffff] hover:bg-[#3b82f6]"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={this.props.onGoHome}
              className="rounded bg-[#15181e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#262b36]"
            >
              Back to Lobby
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const VALID_VIEWS: ViewId[] = [
  'hub',
  'apps',
  'minesweeper',
  '2048',
  'snake',
  'memory',
  'reaction',
  'tictactoe',
  'connectfour',
  'simon',
  'blackjack',
  'roulette',
  'crash',
  'alleyloot',
  'ashfall',
  'mines',
  'plinko',
  'dice',
  'limbo',
  'towers',
  'slots',
  'slots5',
  'fruitcascade',
  'videopoker',
  'hilo',
];

function readInitialRoute(): { view: ViewId; filter: HubFilter } {
  const raw = window.location.hash.replace('#', '').trim().toLowerCase();
  if (raw === 'casino') return { view: 'hub', filter: 'casino' };
  if (raw === 'arcade') return { view: 'hub', filter: 'arcade' };
  if (raw === 'fair-slots') return { view: 'hub', filter: 'slots' };
  if (raw === 'apps') return { view: 'apps', filter: 'all' };
  if (raw === 'games' || raw === '') return { view: 'hub', filter: 'all' };
  if (VALID_VIEWS.includes(raw as ViewId)) return { view: raw as ViewId, filter: 'all' };
  return { view: 'hub', filter: 'all' };
}

const QUICK_PICKS: { id: GameId; title: string; subtitle: string; category: 'arcade' | 'casino' }[] = [
  { id: 'mines', title: 'Mines', subtitle: '5×5 gem grid · 99% RTP', category: 'casino' },
  { id: 'plinko', title: 'Plinko', subtitle: '8–16 rows · up to 1000×', category: 'casino' },
  { id: 'dice', title: 'Dice', subtitle: 'Roll over/under · 1% edge', category: 'casino' },
  { id: 'limbo', title: 'Limbo', subtitle: 'Target multiplier · 99% RTP', category: 'casino' },
  { id: 'towers', title: 'Towers', subtitle: '8-floor vertical climb', category: 'casino' },
  { id: 'alleyloot', title: 'Alley Loot', subtitle: '6×5 cluster · Golden Squares', category: 'casino' },
  { id: 'ashfall', title: 'Ashfall', subtitle: '5×4 western · VS Wilds', category: 'casino' },
  { id: 'slots', title: 'Classic Slots', subtitle: 'Fair 20-stop strip · 97.12% RTP', category: 'casino' },
  { id: 'slots5', title: 'Diamond 5×3', subtitle: '5 lines + Wild · 98.06% RTP', category: 'casino' },
  { id: 'fruitcascade', title: 'Cluster Cascade', subtitle: '5×5 tumbling · ~99.2% RTP', category: 'casino' },
  { id: 'blackjack', title: 'Blackjack', subtitle: '6-deck shoe · 3:2 natural', category: 'casino' },
  { id: 'roulette', title: 'Roulette', subtitle: 'European 0–36 wheel', category: 'casino' },
  { id: 'crash', title: 'Crash', subtitle: 'Paper multiplier climb', category: 'casino' },
  { id: 'videopoker', title: 'Video Poker', subtitle: 'Jacks or Better draw', category: 'casino' },
  { id: 'hilo', title: 'Hi-Lo Cards', subtitle: 'Streak odds predictor', category: 'casino' },
  { id: 'minesweeper', title: 'Minesweeper', subtitle: 'Logic grid · custom boards', category: 'arcade' },
  { id: '2048', title: '2048', subtitle: 'Sliding merge puzzle', category: 'arcade' },
  { id: 'snake', title: 'Snake', subtitle: '3 speeds · optional wrap', category: 'arcade' },
  { id: 'connectfour', title: 'Connect Four', subtitle: '7×6 vs bot or 2 players', category: 'arcade' },
  { id: 'tictactoe', title: 'Tic-Tac-Toe', subtitle: 'Unbeatable Minimax bot', category: 'arcade' },
  { id: 'memory', title: 'Memory Match', subtitle: '4×4 and 6×4 pairs', category: 'arcade' },
  { id: 'simon', title: 'Simon Says', subtitle: 'Light & tone sequence', category: 'arcade' },
  { id: 'reaction', title: 'Reaction Test', subtitle: '5-round reflex timer', category: 'arcade' },
];

export default function App() {
  const [route, setRoute] = useState<{ view: ViewId; filter: HubFilter }>(() => readInitialRoute());
  const [records, setRecords] = useState<GameRecords>(() => loadRecords());
  const [prefs, setPrefs] = useState<GamePreferences>(() => loadPreferences());
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const nextEntrySeqRef = useRef(1);

  useEffect(() => {
    setSoundMuted(prefs.muted);
    savePreferences(prefs);
  }, [prefs]);

  useEffect(() => {
    const onHashChange = () => setRoute(readInitialRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const selectView = useCallback((view: ViewId, filter: HubFilter = 'all') => {
    setRoute({ view, filter });
    const hash =
      view === 'hub'
        ? filter === 'all'
          ? '#games'
          : filter === 'slots'
            ? '#fair-slots'
            : `#${filter}`
        : `#${view}`;
    if (window.location.hash !== hash) {
      window.history.replaceState(null, '', hash);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const updateRecords = useCallback((updater: (prev: GameRecords) => GameRecords) => {
    setRecords((prev) => {
      const next = updater(prev);
      saveRecords(next);
      return next;
    });
  }, []);

  const handleSettleBankroll = useCallback(
    (game: string, wager: number, delta: number, note: string) => {
      const seq = nextEntrySeqRef.current++;
      updateRecords((prev) => {
        const nextBalance = Math.max(0, Math.round(prev.bankroll.balance + delta));
        const entry = {
          id: Date.now() * 1000 + (seq % 1000),
          game,
          wager: Math.round(wager),
          delta: Math.round(delta),
          balanceAfter: nextBalance,
          note,
          timestamp: Date.now(),
        };
        return {
          ...prev,
          bankroll: {
            ...prev.bankroll,
            balance: nextBalance,
            peakBalance: Math.max(prev.bankroll.peakBalance, nextBalance),
            roundsPlayed: prev.bankroll.roundsPlayed + 1,
            totalRoundsPlayed: (prev.bankroll.totalRoundsPlayed || 0) + 1,
            biggestWin: Math.max(prev.bankroll.biggestWin, Math.round(delta)),
            history: [entry, ...prev.bankroll.history].slice(0, 12),
          },
        };
      });
    },
    [updateRecords],
  );

  const handleClaimTopUp = useCallback(
    (requestedAmount: number) => {
      const seq = nextEntrySeqRef.current++;
      let shouldPlay = false;
      updateRecords((prev) => {
        const status = getVipStatus(prev.bankroll);
        const amount = Math.max(0, Math.min(Math.round(requestedAmount), status.remainingToday));
        if (amount <= 0) return prev;
        shouldPlay = true;
        const today = getLocalDateKey();
        const nextUsed = status.usedToday + amount;
        const nextBalance = prev.bankroll.balance + amount;
        const nextStart = prev.bankroll.startingBalance + amount;
        const entry = {
          id: Date.now() * 1000 + (seq % 1000),
          game: 'VIP Top-Up',
          wager: 0,
          delta: amount,
          balanceAfter: nextBalance,
          note: `${status.tier.name} daily refill`,
          timestamp: Date.now(),
        };
        return {
          ...prev,
          bankroll: {
            ...prev.bankroll,
            balance: nextBalance,
            startingBalance: nextStart,
            peakBalance: Math.max(prev.bankroll.peakBalance, nextBalance),
            dailyTopUpDate: today,
            dailyTopUpUsed: nextUsed,
            history: [entry, ...prev.bankroll.history].slice(0, 12),
          },
        };
      });
      if (shouldPlay || getVipStatus(records.bankroll).remainingToday > 0) {
        playSound('cashout');
      }
    },
    [records.bankroll, updateRecords],
  );

  const vipStatus = useMemo(() => getVipStatus(records.bankroll), [records.bankroll]);

  const handleStartNewLife = useCallback(
    (startingAmount: number = STARTING_BANKROLL) => {
      updateRecords((prev) => ({
        ...prev,
        bankroll: archiveCurrentLife(prev.bankroll, startingAmount),
      }));
      playSound('chip');
    },
    [updateRecords],
  );

  const handleResetBankroll = useCallback(() => {
    handleStartNewLife(STARTING_BANKROLL);
  }, [handleStartNewLife]);

  const handleMinesweeperEnd = useCallback(
    (difficulty: MinesweeperDifficulty, won: boolean, seconds: number) => {
      updateRecords((prev) => {
        const preset = prev.minesweeper[difficulty];
        const nextBest =
          won && (preset.bestSeconds === null || seconds < preset.bestSeconds)
            ? seconds
            : preset.bestSeconds;
        const nextStreak = won ? prev.minesweeper.currentStreak + 1 : 0;
        return {
          ...prev,
          minesweeper: {
            ...prev.minesweeper,
            [difficulty]: {
              bestSeconds: nextBest,
              wins: preset.wins + (won ? 1 : 0),
              played: preset.played + 1,
            },
            currentStreak: nextStreak,
            bestStreak: Math.max(prev.minesweeper.bestStreak, nextStreak),
          },
        };
      });
    },
    [updateRecords],
  );

  const handle2048Update = useCallback(
    (score: number, maxTile: number, reached2048: boolean, isNewGameOver: boolean) => {
      updateRecords((prev) => ({
        ...prev,
        game2048: {
          bestScore: Math.max(prev.game2048.bestScore, score),
          bestTile: Math.max(prev.game2048.bestTile, maxTile),
          wins: prev.game2048.wins + (reached2048 ? 1 : 0),
          played: prev.game2048.played + (isNewGameOver ? 1 : 0),
        },
      }));
    },
    [updateRecords],
  );

  const handleSnakeGameOver = useCallback(
    (speed: SnakeSpeed, score: number) => {
      updateRecords((prev) => ({
        ...prev,
        snake: {
          highScore: {
            ...prev.snake.highScore,
            [speed]: Math.max(prev.snake.highScore[speed], score),
          },
          played: prev.snake.played + 1,
        },
      }));
    },
    [updateRecords],
  );

  const handleMemoryWin = useCallback(
    (size: MemorySize, moves: number, seconds: number) => {
      updateRecords((prev) => {
        const cur = prev.memory[size];
        return {
          ...prev,
          memory: {
            ...prev.memory,
            [size]: {
              bestMoves: cur.bestMoves === null ? moves : Math.min(cur.bestMoves, moves),
              bestSeconds:
                cur.bestSeconds === null ? seconds : Math.min(cur.bestSeconds, seconds),
              wins: cur.wins + 1,
            },
          },
        };
      });
    },
    [updateRecords],
  );

  const handleReactionResult = useCallback(
    (ms: number, sessionAverageMs: number | null) => {
      updateRecords((prev) => ({
        ...prev,
        reaction: {
          bestMs: prev.reaction.bestMs === null ? ms : Math.min(prev.reaction.bestMs, ms),
          bestAverageMs:
            sessionAverageMs !== null
              ? prev.reaction.bestAverageMs === null
                ? sessionAverageMs
                : Math.min(prev.reaction.bestAverageMs, sessionAverageMs)
              : prev.reaction.bestAverageMs,
          attempts: prev.reaction.attempts + 1,
        },
      }));
    },
    [updateRecords],
  );

  const handleTicTacToeResult = useCallback(
    (outcome: 'win' | 'loss' | 'draw') => {
      updateRecords((prev) => ({
        ...prev,
        tictactoe: {
          wins: prev.tictactoe.wins + (outcome === 'win' ? 1 : 0),
          losses: prev.tictactoe.losses + (outcome === 'loss' ? 1 : 0),
          draws: prev.tictactoe.draws + (outcome === 'draw' ? 1 : 0),
        },
      }));
    },
    [updateRecords],
  );

  const handleConnectFourResult = useCallback(
    (outcome: 'win' | 'loss' | 'draw') => {
      updateRecords((prev) => ({
        ...prev,
        connectfour: {
          wins: prev.connectfour.wins + (outcome === 'win' ? 1 : 0),
          losses: prev.connectfour.losses + (outcome === 'loss' ? 1 : 0),
          draws: prev.connectfour.draws + (outcome === 'draw' ? 1 : 0),
        },
      }));
    },
    [updateRecords],
  );

  const handleSimonEnd = useCallback(
    (levelReached: number) => {
      updateRecords((prev) => ({
        ...prev,
        simon: {
          bestLevel: Math.max(prev.simon.bestLevel, levelReached),
          played: prev.simon.played + 1,
        },
      }));
    },
    [updateRecords],
  );

  const handleResetRecords = useCallback(() => {
    clearRecordsStorage();
    setRecords(createEmptyRecords());
  }, []);

  const toggleMute = useCallback(() => {
    setPrefs((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  const { view: activeView, filter: hubFilter } = route;

  const quickStat = (id: GameId) => {
    if (id === 'minesweeper') return formatSeconds(records.minesweeper.beginner.bestSeconds);
    if (id === '2048') return records.game2048.bestScore > 0 ? `${records.game2048.bestScore}` : '—';
    if (id === 'snake') return records.snake.highScore.classic > 0 ? `${records.snake.highScore.classic}` : '—';
    if (id === 'memory') return records.memory['4x4'].bestMoves !== null ? `${records.memory['4x4'].bestMoves}m` : '—';
    if (id === 'reaction') return records.reaction.bestMs !== null ? `${records.reaction.bestMs}ms` : '—';
    if (id === 'tictactoe') return `${records.tictactoe.wins}W`;
    if (id === 'connectfour') return `${records.connectfour.wins}W`;
    if (id === 'simon') return records.simon.bestLevel > 0 ? `L${records.simon.bestLevel}` : '—';
    return formatMoney(records.bankroll.balance);
  };

  return (
    <div className="flex min-h-screen bg-[#0e1014] text-[#f4f5f7]">
      <Sidebar
        activeView={activeView}
        hubFilter={hubFilter}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectView={selectView}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          activeView={activeView}
          hubFilter={hubFilter}
          balance={records.bankroll.balance}
          vip={vipStatus}
          onClaimTopUp={handleClaimTopUp}
          onSelectView={selectView}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 pt-6 sm:px-6 sm:pt-7">
        {activeView === 'hub' && (
          <GameHub
            filter={hubFilter}
            onFilterChange={(nextFilter) => selectView('hub', nextFilter)}
            records={records}
            onSelectGame={(game) => selectView(game)}
            onStartNewLife={handleStartNewLife}
            onResetRecords={handleResetRecords}
          />
        )}

        <GameErrorBoundary resetKey={activeView} onGoHome={() => selectView('hub', 'all')}>
          <Suspense fallback={<GameLoadingFallback />}>
            {activeView === 'apps' && (
              <AppSwitcher
                onOpenPlay={() => selectView('hub', 'all')}
                onOpenCasino={() => selectView('hub', 'casino')}
                onOpenSlots={() => selectView('hub', 'slots')}
              />
            )}

        {activeView === 'minesweeper' && (
          <Minesweeper
            difficulty={prefs.minesweeperDifficulty}
            onDifficultyChange={(minesweeperDifficulty) =>
              setPrefs((prev) => ({ ...prev, minesweeperDifficulty }))
            }
            records={records.minesweeper}
            onGameEnd={handleMinesweeperEnd}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}

        {activeView === '2048' && (
          <Game2048
            record={records.game2048}
            onUpdateRecord={handle2048Update}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}

        {activeView === 'snake' && (
          <SnakeGame
            speed={prefs.snakeSpeed}
            onSpeedChange={(snakeSpeed) => setPrefs((prev) => ({ ...prev, snakeSpeed }))}
            wrapWalls={prefs.snakeWrap}
            onToggleWrap={() => setPrefs((prev) => ({ ...prev, snakeWrap: !prev.snakeWrap }))}
            record={records.snake}
            onGameOver={handleSnakeGameOver}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}

        {activeView === 'memory' && (
          <MemoryGame
            size={prefs.memorySize}
            onSizeChange={(memorySize) => setPrefs((prev) => ({ ...prev, memorySize }))}
            record={records.memory}
            onWin={handleMemoryWin}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}

        {activeView === 'reaction' && (
          <ReactionGame
            record={records.reaction}
            onResult={handleReactionResult}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}

        {activeView === 'tictactoe' && (
          <TicTacToeGame
            record={records.tictactoe}
            onResult={handleTicTacToeResult}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}

        {activeView === 'connectfour' && (
          <ConnectFourGame
            record={records.connectfour}
            onResult={handleConnectFourResult}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}

        {activeView === 'simon' && (
          <SimonGame
            record={records.simon}
            onRoundEnd={handleSimonEnd}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}

        {activeView === 'blackjack' && (
          <BlackjackGame
            balance={records.bankroll.balance}
            onSettle={handleSettleBankroll}
            onResetBankroll={handleResetBankroll}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}

        {activeView === 'roulette' && (
          <RouletteGame
            balance={records.bankroll.balance}
            onSettle={handleSettleBankroll}
            onResetBankroll={handleResetBankroll}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}

        {activeView === 'crash' && (
          <CrashGame
            balance={records.bankroll.balance}
            onSettle={handleSettleBankroll}
            onResetBankroll={handleResetBankroll}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}

        {activeView === 'alleyloot' && (
          <AlleyLootGame
            balance={records.bankroll.balance}
            onSettle={handleSettleBankroll}
            onResetBankroll={handleResetBankroll}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}

        {activeView === 'ashfall' && (
          <AshfallSlotGame
            balance={records.bankroll.balance}
            onSettle={handleSettleBankroll}
            onResetBankroll={handleResetBankroll}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}

        {activeView === 'mines' && (
          <MinesOriginalGame
            balance={records.bankroll.balance}
            onSettle={handleSettleBankroll}
            onResetBankroll={handleResetBankroll}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}

        {activeView === 'plinko' && (
          <PlinkoOriginalGame
            balance={records.bankroll.balance}
            onSettle={handleSettleBankroll}
            onResetBankroll={handleResetBankroll}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}

        {activeView === 'dice' && (
          <DiceOriginalGame
            balance={records.bankroll.balance}
            onSettle={handleSettleBankroll}
            onResetBankroll={handleResetBankroll}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}

        {activeView === 'limbo' && (
          <LimboOriginalGame
            balance={records.bankroll.balance}
            onSettle={handleSettleBankroll}
            onResetBankroll={handleResetBankroll}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}

        {activeView === 'towers' && (
          <TowersOriginalGame
            balance={records.bankroll.balance}
            onSettle={handleSettleBankroll}
            onResetBankroll={handleResetBankroll}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}

        {activeView === 'slots' && (
          <SlotsGame
            balance={records.bankroll.balance}
            onSettle={handleSettleBankroll}
            onResetBankroll={handleResetBankroll}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}

        {activeView === 'slots5' && (
          <DiamondSlotsGame
            balance={records.bankroll.balance}
            onSettle={handleSettleBankroll}
            onResetBankroll={handleResetBankroll}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}

        {activeView === 'fruitcascade' && (
          <ClusterSlotsGame
            balance={records.bankroll.balance}
            onSettle={handleSettleBankroll}
            onResetBankroll={handleResetBankroll}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}

        {activeView === 'videopoker' && (
          <VideoPokerGame
            balance={records.bankroll.balance}
            onSettle={handleSettleBankroll}
            onResetBankroll={handleResetBankroll}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}

        {activeView === 'hilo' && (
          <HiLoGame
            balance={records.bankroll.balance}
            onSettle={handleSettleBankroll}
            onResetBankroll={handleResetBankroll}
            muted={prefs.muted}
            onToggleMute={toggleMute}
          />
        )}
          </Suspense>
        </GameErrorBoundary>

        {/* Quick Switcher Strip below any active game */}
        {activeView !== 'hub' && activeView !== 'apps' && (
          <section className="mt-10 border-t border-[#15181e] pt-7">
            <div className="mb-3 flex items-center justify-between gap-4">
              <h2 className="font-display text-base font-bold text-white">More Games</h2>
              <button
                type="button"
                onClick={() => selectView('hub', 'all')}
                className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#60a5fa] hover:text-[#93c5fd]"
              >
                <span>All 23 games</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {QUICK_PICKS.filter((g) => g.id !== activeView)
                .slice(0, 8)
                .map((game) => (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => selectView(game.id)}
                    className="flex items-center gap-3 rounded-lg border border-[#262b36] bg-[#090b0e] px-3 py-2.5 text-left transition-colors hover:border-[#2563eb]/60 hover:bg-[#181c23]"
                  >
                    <GameThumbIcon id={game.id} className="h-10 w-10" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-white">{game.title}</span>
                        <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#6b7280]">
                          {game.category === 'casino' ? 'Free' : quickStat(game.id)}
                        </span>
                      </div>
                      <span className="mt-0.5 block truncate text-xs text-[#6b7280]">{game.subtitle}</span>
                    </div>
                  </button>
                ))}
            </div>
          </section>
        )}
        </main>

        <Footer onSelectView={selectView} />
      </div>
    </div>
  );
}
