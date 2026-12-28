import { useCallback, useEffect, useState } from 'react';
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
import { playSound, setSoundMuted } from './lib/sound';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { Footer } from './components/Footer';
import { GameHub } from './components/GameHub';
import { Minesweeper } from './components/games/Minesweeper';
import { Game2048 } from './components/games/Game2048';
import { SnakeGame } from './components/games/SnakeGame';
import { MemoryGame } from './components/games/MemoryGame';
import { ReactionGame } from './components/games/ReactionGame';
import { TicTacToeGame } from './components/games/TicTacToeGame';
import { ConnectFourGame } from './components/games/ConnectFourGame';
import { SimonGame } from './components/games/SimonGame';
import { BlackjackGame } from './components/casino/BlackjackGame';
import { RouletteGame } from './components/casino/RouletteGame';
import { CrashGame } from './components/casino/CrashGame';
import { AlleyLootGame } from './components/casino/AlleyLootGame';
import { AshfallSlotGame } from './components/casino/AshfallSlotGame';
import { SlotsGame } from './components/casino/SlotsGame';
import { DiamondSlotsGame } from './components/casino/DiamondSlotsGame';
import { ClusterSlotsGame } from './components/casino/ClusterSlotsGame';
import { VideoPokerGame } from './components/casino/VideoPokerGame';
import { HiLoGame } from './components/casino/HiLoGame';
import { AppSwitcher } from './components/AppSwitcher';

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
      updateRecords((prev) => {
        const nextBalance = Math.max(0, Math.round(prev.bankroll.balance + delta));
        const entry = {
          id: Date.now() + Math.floor(Math.random() * 1000),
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
            biggestWin: Math.max(prev.bankroll.biggestWin, Math.round(delta)),
            history: [entry, ...prev.bankroll.history].slice(0, 12),
          },
        };
      });
    },
    [updateRecords],
  );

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
    <div className="flex min-h-screen bg-[#1a2c38] text-[#f2f5f9]">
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

        {/* Quick Switcher Strip below any active game */}
        {activeView !== 'hub' && activeView !== 'apps' && (
          <section className="mt-10 border-t border-[#213743] pt-7">
            <div className="mb-3 flex items-center justify-between gap-4">
              <h2 className="font-display text-base font-bold text-white">More Games</h2>
              <button
                type="button"
                onClick={() => selectView('hub', 'all')}
                className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#00e701] hover:text-[#1fff20]"
              >
                <span>All 18 games</span>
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
                    className="flex flex-col rounded-lg border border-[#2f4553] bg-[#0f212e] px-4 py-3 text-left transition-colors hover:border-[#4c697c] hover:bg-[#142a3a]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white">{game.title}</span>
                      <span className="font-mono text-[11px] tabular-nums text-[#879cb0]">
                        {game.category === 'casino' ? 'Free Play' : quickStat(game.id)}
                      </span>
                    </div>
                    <span className="mt-0.5 text-xs text-[#879cb0]">{game.subtitle}</span>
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
