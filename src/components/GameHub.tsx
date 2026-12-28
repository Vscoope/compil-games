import { useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, RotateCcw, Scissors, Trash2 } from 'lucide-react';
import type { GameId, GameRecords, HubFilter, LifeRecord } from '../lib/types';
import {
  formatMoney,
  formatSeconds,
  formatShortDate,
  formatSignedMoney,
  START_BALANCE_PRESETS,
} from '../lib/storage';
import { GameCoverArt } from './GameCoverArt';

interface GameHubProps {
  filter: HubFilter;
  onFilterChange: (filter: HubFilter) => void;
  records: GameRecords;
  onSelectGame: (game: GameId) => void;
  onStartNewLife: (startingAmount: number) => void;
  onResetRecords: () => void;
}

interface CatalogItem {
  id: GameId;
  category: 'arcade' | 'casino';
  isSlot?: boolean;
  title: string;
  subtitle: string;
  stat: string;
}

export function GameHub({
  filter,
  onFilterChange,
  records,
  onSelectGame,
  onStartNewLife,
  onResetRecords,
}: GameHubProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [showNewLife, setShowNewLife] = useState(false);
  const [selectedStart, setSelectedStart] = useState<number>(10000);
  const [sortBy, setSortBy] = useState<'peak' | 'return'>('peak');

  const br = records.bankroll;
  const netPL = br.balance - br.startingBalance;
  const currentReturnPct =
    br.startingBalance > 0 ? Math.round((netPL / br.startingBalance) * 1000) / 10 : 0;

  const catalog = useMemo<CatalogItem[]>(
    () => [
      // SLOTS (5)
      {
        id: 'alleyloot',
        category: 'casino',
        isSlot: true,
        title: 'Alley Loot',
        subtitle: '6×5 Cluster · Golden Squares · Coin Collector',
        stat: '~96% RTP',
      },
      {
        id: 'ashfall',
        category: 'casino',
        isSlot: true,
        title: 'Ashfall',
        subtitle: '5×4 Western · Expanding VS Wilds',
        stat: '~97% RTP',
      },
      {
        id: 'fruitcascade',
        category: 'casino',
        isSlot: true,
        title: 'Cluster Cascade',
        subtitle: '5×5 Tumbling · Super Buy',
        stat: '~99.2% RTP',
      },
      {
        id: 'slots5',
        category: 'casino',
        isSlot: true,
        title: 'Diamond 5×3',
        subtitle: '5 Lines · Sticky Wild Buy',
        stat: '98.06% RTP',
      },
      {
        id: 'slots',
        category: 'casino',
        isSlot: true,
        title: 'Classic Slots',
        subtitle: '3-Reel Strip · 25× Buy',
        stat: '97.12% RTP',
      },
      // ORIGINALS (6)
      {
        id: 'mines',
        category: 'casino',
        title: 'Mines',
        subtitle: '5×5 gem grid · 1–24 mines',
        stat: '99% RTP',
      },
      {
        id: 'plinko',
        category: 'casino',
        title: 'Plinko',
        subtitle: '8–16 rows · Canvas physics',
        stat: '1000× max',
      },
      {
        id: 'dice',
        category: 'casino',
        title: 'Dice',
        subtitle: 'Roll over/under · 1% edge',
        stat: '99% RTP',
      },
      {
        id: 'limbo',
        category: 'casino',
        title: 'Limbo',
        subtitle: 'Target multiplier · Instant',
        stat: '99% RTP',
      },
      {
        id: 'towers',
        category: 'casino',
        title: 'Towers',
        subtitle: '8-floor vertical climb',
        stat: '99% RTP',
      },
      {
        id: 'crash',
        category: 'casino',
        title: 'Crash',
        subtitle: 'Multiplier curve · Auto cashout',
        stat: '50× cap',
      },
      {
        id: 'blackjack',
        category: 'casino',
        title: 'Blackjack',
        subtitle: '6-deck · 3:2 natural',
        stat: 'Table',
      },
      {
        id: 'roulette',
        category: 'casino',
        title: 'Roulette',
        subtitle: 'European 0–36 wheel',
        stat: '35:1 max',
      },
      {
        id: 'videopoker',
        category: 'casino',
        title: 'Video Poker',
        subtitle: 'Jacks or Better draw',
        stat: '250× Royal',
      },
      {
        id: 'hilo',
        category: 'casino',
        title: 'Hi-Lo',
        subtitle: 'Card odds predictor',
        stat: 'Odds',
      },
      // ARCADE (8)
      {
        id: 'minesweeper',
        category: 'arcade',
        title: 'Minesweeper',
        subtitle: 'Logic grid · Presets & custom',
        stat: formatSeconds(records.minesweeper.beginner.bestSeconds),
      },
      {
        id: '2048',
        category: 'arcade',
        title: '2048',
        subtitle: 'Sliding tile merge · Undo',
        stat: records.game2048.bestScore > 0 ? records.game2048.bestScore.toLocaleString() : '—',
      },
      {
        id: 'snake',
        category: 'arcade',
        title: 'Snake',
        subtitle: '3 speeds · Edge wrap',
        stat: records.snake.highScore.classic > 0 ? String(records.snake.highScore.classic) : '—',
      },
      {
        id: 'connectfour',
        category: 'arcade',
        title: 'Connect Four',
        subtitle: '7×6 vs AI or 2P',
        stat: `${records.connectfour.wins}W`,
      },
      {
        id: 'tictactoe',
        category: 'arcade',
        title: 'Tic-Tac-Toe',
        subtitle: 'Minimax AI or 2P',
        stat: `${records.tictactoe.wins}W`,
      },
      {
        id: 'memory',
        category: 'arcade',
        title: 'Memory Match',
        subtitle: '4×4 and 6×4 pairs',
        stat: records.memory['4x4'].bestMoves !== null ? `${records.memory['4x4'].bestMoves}m` : '—',
      },
      {
        id: 'simon',
        category: 'arcade',
        title: 'Simon Says',
        subtitle: 'Audio & light sequence',
        stat: records.simon.bestLevel > 0 ? `L${records.simon.bestLevel}` : '—',
      },
      {
        id: 'reaction',
        category: 'arcade',
        title: 'Reaction Test',
        subtitle: '5-round reflex timer',
        stat: records.reaction.bestMs !== null ? `${records.reaction.bestMs} ms` : '—',
      },
    ],
    [
      records.connectfour.wins,
      records.game2048.bestScore,
      records.memory,
      records.minesweeper.beginner.bestSeconds,
      records.reaction.bestMs,
      records.simon.bestLevel,
      records.snake.highScore.classic,
      records.tictactoe.wins,
    ],
  );

  const visibleCasino = useMemo(
    () =>
      filter === 'arcade'
        ? []
        : filter === 'slots'
          ? catalog.filter((i) => i.isSlot)
          : catalog.filter((i) => i.category === 'casino'),
    [catalog, filter],
  );
  const visibleArcade = useMemo(
    () =>
      filter === 'casino' || filter === 'slots'
        ? []
        : catalog.filter((i) => i.category === 'arcade'),
    [catalog, filter],
  );

  const leaderboardRows = useMemo(() => {
    const activeRow: LifeRecord & { isActive?: boolean } = {
      lifeNumber: br.lifeNumber,
      startingBalance: br.startingBalance,
      endingBalance: br.balance,
      peakBalance: br.peakBalance,
      netPL,
      returnPct: currentReturnPct,
      roundsPlayed: br.roundsPlayed,
      biggestWin: br.biggestWin,
      reason: br.balance <= 0 ? 'bankrupt' : 'retired',
      startedAt: br.startedAt,
      endedAt: br.startedAt,
      isActive: true,
    };

    const all: (LifeRecord & { isActive?: boolean })[] =
      br.roundsPlayed > 0 || br.balance !== br.startingBalance
        ? [activeRow, ...br.lives]
        : [...br.lives];

    all.sort((a, b) =>
      sortBy === 'peak' ? b.peakBalance - a.peakBalance : b.returnPct - a.returnPct,
    );
    return all;
  }, [br, currentReturnPct, netPL, sortBy]);

  return (
    <section className="animate-panel-in space-y-8">
      {/* Featured Slot Showcase Split (Alley Loot + Ashfall) */}
      {(filter === 'all' || filter === 'slots' || filter === 'casino') && (
        <div className="grid gap-4 md:grid-cols-2">
          <button
            type="button"
            onClick={() => onSelectGame('alleyloot')}
            className="group relative flex min-h-[164px] items-center justify-between gap-5 overflow-hidden rounded-lg border border-[#262b36] bg-[#13161c] p-6 text-left transition-colors duration-150 hover:border-[#3b82f6]/60 hover:bg-[#171b23]"
          >
            <div className="flex flex-col justify-between gap-4">
              <div>
                <div className="text-[11px] font-medium text-[#60a5fa]">
                  6×5 Cluster · Golden Squares
                </div>
                <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white">
                  Alley Loot
                </h2>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#9ca3af]">
                  Rainbow Coin Collector, Clovers, Collector Pots, and 100× / 250× Bonus Buys.
                </p>
              </div>
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-md bg-[#2563eb] px-3.5 py-2 text-xs font-semibold text-white transition-colors group-hover:bg-[#3b82f6]">
                  Play Alley Loot
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
            <div className="hidden h-28 w-22 shrink-0 overflow-hidden rounded-md border border-[#262b36] sm:block">
              <GameCoverArt id="alleyloot" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectGame('ashfall')}
            className="group relative flex min-h-[164px] items-center justify-between gap-5 overflow-hidden rounded-lg border border-[#262b36] bg-[#13161c] p-6 text-left transition-colors duration-150 hover:border-[#e59d5c]/60 hover:bg-[#1a1817]"
          >
            <div className="flex flex-col justify-between gap-4">
              <div>
                <div className="text-[11px] font-medium text-[#e59d5c]">
                  5×4 Duel · Expanding VS Wilds
                </div>
                <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white">
                  Ashfall
                </h2>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#9ca3af]">
                  14 paylines, 2×–50× VS duel multipliers, and 3-tier Bonus Buys.
                </p>
              </div>
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-md bg-[#212630] px-3.5 py-2 text-xs font-semibold text-white ring-1 ring-[#303746] transition-colors group-hover:bg-[#2a313e]">
                  Play Ashfall
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
            <div className="hidden h-28 w-22 shrink-0 overflow-hidden rounded-md border border-[#2f2924] sm:block">
              <GameCoverArt id="ashfall" />
            </div>
          </button>
        </div>
      )}

      {/* Filter Tabs + Life Bankroll Bar */}
      <div className="flex flex-col gap-4 border-b border-[#15181e] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-fit items-center gap-1 rounded-lg border border-[#262b36] bg-[#090b0e] p-1">
          {(
            [
              { id: 'all', label: 'Lobby (23)' },
              { id: 'slots', label: 'Slots (5)' },
              { id: 'casino', label: 'Casino (15)' },
              { id: 'arcade', label: 'Arcade (8)' },
            ] as { id: HubFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onFilterChange(tab.id)}
              className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                filter === tab.id ? 'bg-[#2563eb] text-[#ffffff]' : 'text-[#9ca3af] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-mono tabular-nums text-[#9ca3af]">
            Life #{br.lifeNumber} · Peak <strong className="text-white">{formatMoney(br.peakBalance)}</strong> ·{' '}
            <strong
              className={
                currentReturnPct > 0
                  ? 'text-[#10b981]'
                  : currentReturnPct < 0
                    ? 'text-[#ed4163]'
                    : 'text-[#9ca3af]'
              }
            >
              {currentReturnPct > 0 ? '+' : ''}
              {currentReturnPct.toFixed(1)}%
            </strong>
          </span>
          <button
            type="button"
            onClick={() => setShowNewLife((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded bg-[#15181e] px-3 py-1.5 font-semibold text-white hover:bg-[#262b36]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{showNewLife ? 'Close' : 'Restart Balance'}</span>
          </button>
        </div>
      </div>

      {/* Inline New Life Selector */}
      {showNewLife && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#262b36] bg-[#090b0e] px-4 py-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs text-[#9ca3af]">
              Archives Life #{br.lifeNumber} to leaderboard. New start balance:
            </span>
            <div className="inline-flex items-center gap-1 rounded bg-[#0e1014] p-1">
              {START_BALANCE_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setSelectedStart(amt)}
                  className={`rounded px-2.5 py-1 font-mono text-xs font-semibold tabular-nums transition-colors ${
                    selectedStart === amt
                      ? 'bg-[#2563eb] text-[#ffffff]'
                      : 'text-[#9ca3af] hover:text-white'
                  }`}
                >
                  ${amt >= 1000 ? `${amt / 1000}k` : amt}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onStartNewLife(selectedStart);
                setShowNewLife(false);
              }}
              className="rounded bg-[#2563eb] px-3.5 py-1.5 text-xs font-bold text-[#ffffff] hover:bg-[#3b82f6]"
            >
              Start Life #{br.roundsPlayed > 0 || br.balance !== br.startingBalance ? br.lifeNumber + 1 : br.lifeNumber}
            </button>
            <button
              type="button"
              onClick={() => setShowNewLife(false)}
              className="rounded bg-[#15181e] px-3 py-1.5 text-xs text-[#e2e5ea] hover:bg-[#262b36]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Casino / Slots Tile Grid */}
      {visibleCasino.length > 0 && (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-white">
              {filter === 'slots' ? 'Slots' : 'Casino & Slots'}
            </h2>
            <span className="text-xs text-[#6b7280]">{visibleCasino.length} games</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
            {visibleCasino.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectGame(item.id)}
                className="group flex flex-col overflow-hidden rounded-lg border border-[#262b36] bg-[#090b0e] text-left transition-transform duration-150 hover:-translate-y-1 hover:border-[#2563eb]/60"
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#07080b]">
                  <div className="h-full w-full transition-transform duration-300 group-hover:scale-105">
                    <GameCoverArt id={item.id} />
                  </div>
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090b0e]/90 via-transparent to-transparent" />
                </div>
                <div className="flex flex-1 flex-col justify-between p-3">
                  <div>
                    <div className="truncate text-sm font-bold text-white">{item.title}</div>
                    <div className="mt-0.5 truncate text-[11px] text-[#6b7280]">
                      {item.subtitle}
                    </div>
                  </div>
                  <div className="mt-1.5 font-mono text-[11px] font-medium tabular-nums text-[#60a5fa]">
                    {item.stat}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Arcade Tile Grid */}
      {visibleArcade.length > 0 && (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-white">Arcade & Puzzles</h2>
            <span className="text-xs text-[#6b7280]">{visibleArcade.length} games</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {visibleArcade.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectGame(item.id)}
                className="group flex items-center gap-3 overflow-hidden rounded-lg border border-[#262b36] bg-[#090b0e] p-2.5 text-left transition-transform duration-150 hover:-translate-y-0.5 hover:border-[#2563eb]/60 hover:bg-[#181c23]"
              >
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md border border-[#262b36]">
                  <GameCoverArt id={item.id} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold text-white">{item.title}</div>
                  <div className="font-mono text-[11px] tabular-nums text-[#6b7280]">
                    Best: {item.stat}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Leaderboard & Recent Bets */}
      <div className="grid gap-6 xl:grid-cols-2">
        {/* Per-Life Leaderboard */}
        <div>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="font-display text-base font-bold text-white">Life Leaderboard</h2>
            <div className="inline-flex rounded-md border border-[#262b36] bg-[#090b0e] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSortBy('peak')}
                className={`rounded px-3 py-1 font-semibold transition-colors ${
                  sortBy === 'peak' ? 'bg-[#262b36] text-white' : 'text-[#9ca3af] hover:text-white'
                }`}
              >
                Peak
              </button>
              <button
                type="button"
                onClick={() => setSortBy('return')}
                className={`rounded px-3 py-1 font-semibold transition-colors ${
                  sortBy === 'return' ? 'bg-[#262b36] text-white' : 'text-[#9ca3af] hover:text-white'
                }`}
              >
                Return %
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-[#262b36] bg-[#090b0e]">
            {leaderboardRows.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[#6b7280]">
                Play any casino round or restart your balance to record your first run.
              </div>
            ) : (
              <table className="w-full min-w-[460px] border-collapse text-left text-xs">
                <thead>
                  <tr className="text-[#9ca3af]">
                    <th className="px-3.5 py-2.5 font-medium">Run</th>
                    <th className="px-3.5 py-2.5 text-right font-medium">Peak</th>
                    <th className="px-3.5 py-2.5 text-right font-medium">Return</th>
                    <th className="px-3.5 py-2.5 text-right font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboardRows.slice(0, 8).map((row, idx) => (
                    <tr
                      key={`${row.lifeNumber}-${row.isActive ? 'live' : 'done'}`}
                      className={idx % 2 === 0 ? 'bg-[#15181e]/55' : 'bg-transparent'}
                    >
                      <td className="px-3.5 py-2.5 font-medium text-white">
                        Life #{row.lifeNumber}
                        {!row.isActive && (
                          <span className="ml-2 text-[11px] text-[#6b7280]">
                            {formatShortDate(row.endedAt)}
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums text-white">
                        {formatMoney(row.peakBalance)}
                      </td>
                      <td
                        className={`px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums ${
                          row.returnPct > 0
                            ? 'text-[#10b981]'
                            : row.returnPct < 0
                              ? 'text-[#ed4163]'
                              : 'text-[#9ca3af]'
                        }`}
                      >
                        {row.returnPct > 0 ? '+' : ''}
                        {row.returnPct.toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-[#9ca3af]">
                        {row.isActive ? (
                          <span className="font-semibold text-[#10b981]">Active</span>
                        ) : row.reason === 'bankrupt' ? (
                          <span className="text-[#ed4163]">Bankrupt</span>
                        ) : (
                          'Retired'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Recent Bets Table */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-white">Recent Bets</h2>
            <span className="text-xs text-[#6b7280]">Life #{br.lifeNumber}</span>
          </div>
          <div className="overflow-x-auto rounded-lg border border-[#262b36] bg-[#090b0e]">
            {br.history.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[#6b7280]">
                Your latest virtual spins and hands will appear here.
              </div>
            ) : (
              <table className="w-full min-w-[460px] border-collapse text-left text-xs">
                <thead>
                  <tr className="text-[#9ca3af]">
                    <th className="px-3.5 py-2.5 font-medium">Game</th>
                    <th className="px-3.5 py-2.5 text-right font-medium">Bet</th>
                    <th className="px-3.5 py-2.5 text-right font-medium">P/L</th>
                    <th className="px-3.5 py-2.5 text-right font-medium">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {br.history.slice(0, 8).map((entry, idx) => (
                    <tr
                      key={entry.id}
                      className={idx % 2 === 0 ? 'bg-[#15181e]/55' : 'bg-transparent'}
                    >
                      <td className="px-3.5 py-2.5 font-medium text-white">
                        {entry.game}
                        <span className="ml-2 text-[11px] font-normal text-[#6b7280]">
                          {entry.note}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#9ca3af]">
                        {formatMoney(entry.wager)}
                      </td>
                      <td
                        className={`px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums ${
                          entry.delta > 0
                            ? 'text-[#10b981]'
                            : entry.delta < 0
                              ? 'text-[#ed4163]'
                              : 'text-[#9ca3af]'
                        }`}
                      >
                        {formatSignedMoney(entry.delta)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-white">
                        {formatMoney(entry.balanceAfter)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* FrameCut Cross-Domain Link + Clear Data */}
      <div className="flex flex-col justify-between gap-4 border-t border-[#15181e] pt-5 sm:flex-row sm:items-center">
        <a
          href="https://framecut.compil.me/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 text-xs font-medium text-[#e2e5ea] hover:text-white"
        >
          <Scissors className="h-3.5 w-3.5 text-[#60a5fa]" />
          <span>FrameCut · Convert YouTube videos to Shorts</span>
          <ArrowUpRight className="h-3.5 w-3.5 text-[#6b7280]" />
        </a>

        <div className="flex items-center gap-2">
          {confirmClear ? (
            <>
              <span className="text-xs text-[#9ca3af]">Erase all data?</span>
              <button
                type="button"
                onClick={() => {
                  onResetRecords();
                  setConfirmClear(false);
                }}
                className="rounded bg-[#e9113c] px-3 py-1.5 text-xs font-bold text-white"
              >
                Erase
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded bg-[#15181e] px-3 py-1.5 text-xs text-white"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="flex items-center gap-1.5 rounded bg-[#090b0e] px-3 py-1.5 text-xs text-[#9ca3af] ring-1 ring-[#262b36] hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Data</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
