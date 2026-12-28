import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Bomb,
  Clover,
  Dices,
  Flame,
  Gamepad2,
  Grid3x3,
  RotateCcw,
  Scissors,
  Sparkles,
  Spade,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type { GameId, GameRecords, HubFilter, LifeRecord } from '../lib/types';
import {
  formatMoney,
  formatSeconds,
  formatShortDate,
  formatSignedMoney,
  START_BALANCE_PRESETS,
} from '../lib/storage';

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
  accent: string;
  icon: typeof Clover;
  image?: string;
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

  const catalog: CatalogItem[] = [
    // SLOTS (5)
    {
      id: 'alleyloot',
      category: 'casino',
      isSlot: true,
      title: 'Alley Loot',
      subtitle: '6×5 Cluster · Golden Squares · Coin Collector',
      stat: '~96% RTP',
      accent: 'from-[#0d3b2c] to-[#0f212e]',
      icon: Clover,
      image: '/src/assets/images/sym_bandit_badge_1798443673803.jpg',
    },
    {
      id: 'ashfall',
      category: 'casino',
      isSlot: true,
      title: 'Ashfall',
      subtitle: '5×4 Western · Expanding VS Wilds',
      stat: '~97% RTP',
      accent: 'from-[#3b1c15] to-[#0f212e]',
      icon: Flame,
      image: '/src/assets/images/ashfall_backdrop_1798442819537.jpg',
    },
    {
      id: 'fruitcascade',
      category: 'casino',
      isSlot: true,
      title: 'Cluster Cascade',
      subtitle: '5×5 Tumbling · Super Buy',
      stat: '~99.2% RTP',
      accent: 'from-[#282047] to-[#0f212e]',
      icon: Sparkles,
    },
    {
      id: 'slots5',
      category: 'casino',
      isSlot: true,
      title: 'Diamond 5×3',
      subtitle: '5 Lines · Sticky Wild Buy',
      stat: '98.06% RTP',
      accent: 'from-[#16324f] to-[#0f212e]',
      icon: Grid3x3,
    },
    {
      id: 'slots',
      category: 'casino',
      isSlot: true,
      title: 'Classic Slots',
      subtitle: '3-Reel Strip · 25× Buy',
      stat: '97.12% RTP',
      accent: 'from-[#382817] to-[#0f212e]',
      icon: Dices,
    },
    // CASINO ORIGINALS & TABLE (5)
    {
      id: 'crash',
      category: 'casino',
      title: 'Crash',
      subtitle: 'Multiplier curve · Auto cashout',
      stat: '50× cap',
      accent: 'from-[#1b3c28] to-[#0f212e]',
      icon: TrendingUp,
    },
    {
      id: 'blackjack',
      category: 'casino',
      title: 'Blackjack',
      subtitle: '6-deck · 3:2 natural',
      stat: 'Table',
      accent: 'from-[#17362e] to-[#0f212e]',
      icon: Spade,
    },
    {
      id: 'roulette',
      category: 'casino',
      title: 'Roulette',
      subtitle: 'European 0–36 wheel',
      stat: '35:1 max',
      accent: 'from-[#3d1d27] to-[#0f212e]',
      icon: Dices,
    },
    {
      id: 'videopoker',
      category: 'casino',
      title: 'Video Poker',
      subtitle: 'Jacks or Better draw',
      stat: '250× Royal',
      accent: 'from-[#1a314c] to-[#0f212e]',
      icon: Spade,
    },
    {
      id: 'hilo',
      category: 'casino',
      title: 'Hi-Lo',
      subtitle: 'Card odds predictor',
      stat: 'Odds',
      accent: 'from-[#282b45] to-[#0f212e]',
      icon: Spade,
    },
    // ARCADE (8)
    {
      id: 'minesweeper',
      category: 'arcade',
      title: 'Minesweeper',
      subtitle: 'Logic grid · Presets & custom',
      stat: formatSeconds(records.minesweeper.beginner.bestSeconds),
      accent: 'from-[#223544] to-[#0f212e]',
      icon: Bomb,
    },
    {
      id: '2048',
      category: 'arcade',
      title: '2048',
      subtitle: 'Sliding tile merge · Undo',
      stat: records.game2048.bestScore > 0 ? records.game2048.bestScore.toLocaleString() : '—',
      accent: 'from-[#362c1c] to-[#0f212e]',
      icon: Grid3x3,
    },
    {
      id: 'snake',
      category: 'arcade',
      title: 'Snake',
      subtitle: '3 speeds · Edge wrap',
      stat: records.snake.highScore.classic > 0 ? String(records.snake.highScore.classic) : '—',
      accent: 'from-[#173629] to-[#0f212e]',
      icon: Gamepad2,
    },
    {
      id: 'connectfour',
      category: 'arcade',
      title: 'Connect Four',
      subtitle: '7×6 vs AI or 2P',
      stat: `${records.connectfour.wins}W`,
      accent: 'from-[#1b314a] to-[#0f212e]',
      icon: Grid3x3,
    },
    {
      id: 'tictactoe',
      category: 'arcade',
      title: 'Tic-Tac-Toe',
      subtitle: 'Minimax AI or 2P',
      stat: `${records.tictactoe.wins}W`,
      accent: 'from-[#263240] to-[#0f212e]',
      icon: Grid3x3,
    },
    {
      id: 'memory',
      category: 'arcade',
      title: 'Memory Match',
      subtitle: '4×4 and 6×4 pairs',
      stat: records.memory['4x4'].bestMoves !== null ? `${records.memory['4x4'].bestMoves}m` : '—',
      accent: 'from-[#2b2944] to-[#0f212e]',
      icon: Sparkles,
    },
    {
      id: 'simon',
      category: 'arcade',
      title: 'Simon Says',
      subtitle: 'Audio & light sequence',
      stat: records.simon.bestLevel > 0 ? `L${records.simon.bestLevel}` : '—',
      accent: 'from-[#1d3442] to-[#0f212e]',
      icon: Gamepad2,
    },
    {
      id: 'reaction',
      category: 'arcade',
      title: 'Reaction Test',
      subtitle: '5-round reflex timer',
      stat: records.reaction.bestMs !== null ? `${records.reaction.bestMs} ms` : '—',
      accent: 'from-[#1f343f] to-[#0f212e]',
      icon: TrendingUp,
    },
  ];

  const visibleCasino =
    filter === 'arcade'
      ? []
      : filter === 'slots'
        ? catalog.filter((i) => i.isSlot)
        : catalog.filter((i) => i.category === 'casino');
  const visibleArcade =
    filter === 'casino' || filter === 'slots'
      ? []
      : catalog.filter((i) => i.category === 'arcade');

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
            className="group relative flex min-h-[168px] flex-col justify-between overflow-hidden rounded-lg border border-[#2f4553] bg-[#0f212e] p-5 text-left transition-transform duration-150 hover:-translate-y-0.5 hover:border-[#00e701]/60"
          >
            <img
              src="/src/assets/images/alley_backdrop_1798443671631.jpg"
              alt="Alley Loot midnight Parisian alley backdrop"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-50 transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0f212e]/95 via-[#0f212e]/75 to-[#0f212e]/35"
            />
            <div className="relative z-10 flex items-start justify-between gap-4">
              <div>
                <div className="text-[11px] font-semibold text-[#00e701]">
                  6×5 Cluster · Golden Squares
                </div>
                <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white">
                  Alley Loot
                </h2>
                <p className="mt-1 max-w-xs text-xs text-[#d5dceb]">
                  Rainbow Coin Collector, Clovers, Collector Pots, and 100× / 250× Bonus Buys.
                </p>
              </div>
              <img
                src="/src/assets/images/sym_bandit_badge_1798443673803.jpg"
                alt="Bandit raccoon mascot"
                referrerPolicy="no-referrer"
                className="hidden h-20 w-20 shrink-0 rounded-lg border border-[#2f4553] object-cover shadow-lg sm:block"
              />
            </div>
            <div className="relative z-10 mt-4">
              <span className="inline-flex items-center gap-1.5 rounded bg-[#00e701] px-3.5 py-1.5 text-xs font-bold text-[#013e01] transition-colors group-hover:bg-[#1fff20]">
                Play Alley Loot
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectGame('ashfall')}
            className="group relative flex min-h-[168px] flex-col justify-between overflow-hidden rounded-lg border border-[#2f4553] bg-[#0f212e] p-5 text-left transition-transform duration-150 hover:-translate-y-0.5 hover:border-amber-400/60"
          >
            <img
              src="/src/assets/images/ashfall_backdrop_1798442819537.jpg"
              alt="Ashfall western canyon backdrop"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-50 transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0f212e]/95 via-[#0f212e]/75 to-[#0f212e]/35"
            />
            <div className="relative z-10">
              <div className="text-[11px] font-semibold text-amber-400">
                5×4 Duel · Expanding VS Wilds
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white">
                Ashfall
              </h2>
              <p className="mt-1 max-w-xs text-xs text-[#d5dceb]">
                14 paylines, 2×–50× VS duel multipliers, and 3-tier Bonus Buys.
              </p>
            </div>
            <div className="relative z-10 mt-4">
              <span className="inline-flex items-center gap-1.5 rounded bg-[#213743] px-3.5 py-1.5 text-xs font-bold text-white ring-1 ring-[#2f4553] transition-colors group-hover:bg-[#2f4553]">
                Play Ashfall
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </button>
        </div>
      )}

      {/* Filter Tabs + Life Bankroll Bar */}
      <div className="flex flex-col gap-4 border-b border-[#213743] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-fit items-center gap-1 rounded-full bg-[#0f212e] p-1">
          {(
            [
              { id: 'all', label: 'Lobby (18)' },
              { id: 'slots', label: 'Slots (5)' },
              { id: 'casino', label: 'Casino (10)' },
              { id: 'arcade', label: 'Arcade (8)' },
            ] as { id: HubFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onFilterChange(tab.id)}
              className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                filter === tab.id ? 'bg-[#2f4553] text-white' : 'text-[#b1bad3] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-mono tabular-nums text-[#b1bad3]">
            Life #{br.lifeNumber} · Peak <strong className="text-white">{formatMoney(br.peakBalance)}</strong> ·{' '}
            <strong
              className={
                currentReturnPct > 0
                  ? 'text-[#00e701]'
                  : currentReturnPct < 0
                    ? 'text-[#ed4163]'
                    : 'text-[#b1bad3]'
              }
            >
              {currentReturnPct > 0 ? '+' : ''}
              {currentReturnPct.toFixed(1)}%
            </strong>
          </span>
          <button
            type="button"
            onClick={() => setShowNewLife((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded bg-[#213743] px-3 py-1.5 font-semibold text-white hover:bg-[#2f4553]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{showNewLife ? 'Close' : 'Restart Balance'}</span>
          </button>
        </div>
      </div>

      {/* Inline New Life Selector */}
      {showNewLife && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#2f4553] bg-[#0f212e] px-4 py-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs text-[#b1bad3]">
              Archives Life #{br.lifeNumber} to leaderboard. New start balance:
            </span>
            <div className="inline-flex items-center gap-1 rounded bg-[#1a2c38] p-1">
              {START_BALANCE_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setSelectedStart(amt)}
                  className={`rounded px-2.5 py-1 font-mono text-xs font-semibold tabular-nums transition-colors ${
                    selectedStart === amt
                      ? 'bg-[#00e701] text-[#013e01]'
                      : 'text-[#b1bad3] hover:text-white'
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
              className="rounded bg-[#00e701] px-3.5 py-1.5 text-xs font-bold text-[#013e01] hover:bg-[#1fff20]"
            >
              Start Life #{br.roundsPlayed > 0 || br.balance !== br.startingBalance ? br.lifeNumber + 1 : br.lifeNumber}
            </button>
            <button
              type="button"
              onClick={() => setShowNewLife(false)}
              className="rounded bg-[#213743] px-3 py-1.5 text-xs text-[#d5dceb] hover:bg-[#2f4553]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Stake-Style Casino / Slots Tile Grid */}
      {visibleCasino.length > 0 && (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-white">
              {filter === 'slots' ? 'Slots' : 'Casino & Slots'}
            </h2>
            <span className="text-xs text-[#879cb0]">{visibleCasino.length} games</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
            {visibleCasino.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectGame(item.id)}
                  className="group flex flex-col overflow-hidden rounded-lg border border-[#2f4553] bg-[#0f212e] text-left transition-transform duration-150 hover:-translate-y-1 hover:border-[#4c697c]"
                >
                  <div
                    className={`relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-gradient-to-br ${item.accent}`}
                  >
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <Icon className="h-9 w-9 text-[#d5dceb]/85 transition-transform duration-200 group-hover:scale-110" />
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0f212e]/75 via-transparent to-transparent" />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-3">
                    <div>
                      <div className="truncate text-sm font-bold text-white">{item.title}</div>
                      <div className="mt-0.5 truncate text-[11px] text-[#879cb0]">
                        {item.subtitle}
                      </div>
                    </div>
                    <div className="mt-2 font-mono text-[11px] font-semibold tabular-nums text-[#00e701]">
                      {item.stat}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Arcade Tile Grid */}
      {visibleArcade.length > 0 && (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-white">Arcade & Puzzles</h2>
            <span className="text-xs text-[#879cb0]">{visibleArcade.length} games</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {visibleArcade.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectGame(item.id)}
                  className="group flex items-center gap-3 rounded-lg border border-[#2f4553] bg-[#0f212e] p-3.5 text-left transition-transform duration-150 hover:-translate-y-0.5 hover:border-[#4c697c] hover:bg-[#142a3a]"
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-gradient-to-br ${item.accent} text-white`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-white">{item.title}</div>
                    <div className="font-mono text-[11px] tabular-nums text-[#879cb0]">
                      Best: {item.stat}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Stake-Style Leaderboard & Recent Bets */}
      <div className="grid gap-6 xl:grid-cols-2">
        {/* Per-Life Leaderboard */}
        <div>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="font-display text-base font-bold text-white">Life Leaderboard</h2>
            <div className="inline-flex rounded-full bg-[#0f212e] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSortBy('peak')}
                className={`rounded-full px-3 py-1 font-semibold ${
                  sortBy === 'peak' ? 'bg-[#2f4553] text-white' : 'text-[#b1bad3]'
                }`}
              >
                Peak
              </button>
              <button
                type="button"
                onClick={() => setSortBy('return')}
                className={`rounded-full px-3 py-1 font-semibold ${
                  sortBy === 'return' ? 'bg-[#2f4553] text-white' : 'text-[#b1bad3]'
                }`}
              >
                Return %
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-[#2f4553] bg-[#0f212e]">
            {leaderboardRows.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[#879cb0]">
                Play any casino round or restart your balance to record your first run.
              </div>
            ) : (
              <table className="w-full min-w-[460px] border-collapse text-left text-xs">
                <thead>
                  <tr className="text-[#b1bad3]">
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
                      className={idx % 2 === 0 ? 'bg-[#213743]/55' : 'bg-transparent'}
                    >
                      <td className="px-3.5 py-2.5 font-medium text-white">
                        Life #{row.lifeNumber}
                        {!row.isActive && (
                          <span className="ml-2 text-[11px] text-[#879cb0]">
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
                            ? 'text-[#00e701]'
                            : row.returnPct < 0
                              ? 'text-[#ed4163]'
                              : 'text-[#b1bad3]'
                        }`}
                      >
                        {row.returnPct > 0 ? '+' : ''}
                        {row.returnPct.toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-[#b1bad3]">
                        {row.isActive ? (
                          <span className="font-semibold text-[#00e701]">Active</span>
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
            <span className="text-xs text-[#879cb0]">Life #{br.lifeNumber}</span>
          </div>
          <div className="overflow-x-auto rounded-lg border border-[#2f4553] bg-[#0f212e]">
            {br.history.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[#879cb0]">
                Your latest virtual spins and hands will appear here.
              </div>
            ) : (
              <table className="w-full min-w-[460px] border-collapse text-left text-xs">
                <thead>
                  <tr className="text-[#b1bad3]">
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
                      className={idx % 2 === 0 ? 'bg-[#213743]/55' : 'bg-transparent'}
                    >
                      <td className="px-3.5 py-2.5 font-medium text-white">
                        {entry.game}
                        <span className="ml-2 text-[11px] font-normal text-[#879cb0]">
                          {entry.note}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#b1bad3]">
                        {formatMoney(entry.wager)}
                      </td>
                      <td
                        className={`px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums ${
                          entry.delta > 0
                            ? 'text-[#00e701]'
                            : entry.delta < 0
                              ? 'text-[#ed4163]'
                              : 'text-[#b1bad3]'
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
      <div className="flex flex-col justify-between gap-4 border-t border-[#213743] pt-5 sm:flex-row sm:items-center">
        <a
          href="https://framecut.compil.me/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 text-xs font-medium text-[#d5dceb] hover:text-white"
        >
          <Scissors className="h-3.5 w-3.5 text-[#00e701]" />
          <span>FrameCut · Convert YouTube videos to Shorts</span>
          <ArrowUpRight className="h-3.5 w-3.5 text-[#879cb0]" />
        </a>

        <div className="flex items-center gap-2">
          {confirmClear ? (
            <>
              <span className="text-xs text-[#b1bad3]">Erase all data?</span>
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
                className="rounded bg-[#213743] px-3 py-1.5 text-xs text-white"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="flex items-center gap-1.5 rounded bg-[#0f212e] px-3 py-1.5 text-xs text-[#b1bad3] ring-1 ring-[#2f4553] hover:text-white"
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
