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

  const catalog: CatalogItem[] = [
    // FAIR SLOTS (4)
    {
      id: 'ashfall',
      category: 'casino',
      isSlot: true,
      title: 'Ashfall',
      subtitle: '5×4 western · VS Expanding Wilds · 3 Bonus Buys',
      stat: '~97% RTP',
    },
    {
      id: 'slots',
      category: 'casino',
      isSlot: true,
      title: 'Classic Slots',
      subtitle: '3-reel strip · 25× Bonus Buy',
      stat: '97.12% RTP',
    },
    {
      id: 'slots5',
      category: 'casino',
      isSlot: true,
      title: 'Diamond 5×3',
      subtitle: '5 paylines · Sticky Wild Bonus Buy',
      stat: '98.06% RTP',
    },
    {
      id: 'fruitcascade',
      category: 'casino',
      isSlot: true,
      title: 'Cluster Cascade',
      subtitle: '5×5 tumbling · Super Cascade Buy',
      stat: '~99.2% RTP',
    },
    // TABLE & MULTIPLIER (5)
    {
      id: 'blackjack',
      category: 'casino',
      title: 'Blackjack',
      subtitle: '6-deck shoe · 3:2 natural · Double',
      stat: 'Table',
    },
    {
      id: 'roulette',
      category: 'casino',
      title: 'Roulette',
      subtitle: 'European single-zero (0–36)',
      stat: '35:1 max',
    },
    {
      id: 'crash',
      category: 'casino',
      title: 'Crash',
      subtitle: 'Live multiplier curve · Auto cashout',
      stat: '50× cap',
    },
    {
      id: 'videopoker',
      category: 'casino',
      title: 'Video Poker',
      subtitle: 'Jacks or Better 5-card draw',
      stat: '250× Royal',
    },
    {
      id: 'hilo',
      category: 'casino',
      title: 'Hi-Lo Cards',
      subtitle: 'Exact deck odds · Streak cashout',
      stat: 'Odds',
    },
    // ARCADE (8)
    {
      id: 'minesweeper',
      category: 'arcade',
      title: 'Minesweeper',
      subtitle: 'Safe first click · Presets & custom',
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
      subtitle: '3 speeds · Optional edge wrap',
      stat: records.snake.highScore.classic > 0 ? String(records.snake.highScore.classic) : '—',
    },
    {
      id: 'connectfour',
      category: 'arcade',
      title: 'Connect Four',
      subtitle: '7×6 grid vs AI or local 2P',
      stat: `${records.connectfour.wins}W · ${records.connectfour.losses}L`,
    },
    {
      id: 'tictactoe',
      category: 'arcade',
      title: 'Tic-Tac-Toe',
      subtitle: 'Unbeatable Minimax AI or 2P',
      stat: `${records.tictactoe.wins}W · ${records.tictactoe.draws}D`,
    },
    {
      id: 'memory',
      category: 'arcade',
      title: 'Memory Match',
      subtitle: '4×4 and 6×4 symbol pairs',
      stat: records.memory['4x4'].bestMoves !== null ? `${records.memory['4x4'].bestMoves}m` : '—',
    },
    {
      id: 'simon',
      category: 'arcade',
      title: 'Simon Says',
      subtitle: 'Progressive audio & light memory',
      stat: records.simon.bestLevel > 0 ? `L${records.simon.bestLevel}` : '—',
    },
    {
      id: 'reaction',
      category: 'arcade',
      title: 'Reaction Test',
      subtitle: '5-round reflex benchmark',
      stat: records.reaction.bestMs !== null ? `${records.reaction.bestMs} ms` : '—',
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
    <section className="animate-panel-in">
      {/* Studio Header Row */}
      <div className="mb-8 flex flex-col gap-4 border-b border-[#19202d] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#f4f6fb] sm:text-4xl">
            Compil Play
          </h1>
          <p className="mt-1.5 text-sm text-[#7f8ba1]">
            17 browser games · Fair CSPRNG slots with Bonus Buys · Virtual bankroll only
          </p>
        </div>

        <div className="inline-flex w-fit items-center gap-0.5 rounded-md border border-[#1d2534] bg-[#0e1219] p-0.5">
          {(
            [
              { id: 'all', label: 'All (17)' },
              { id: 'slots', label: 'Slots (4)' },
              { id: 'casino', label: 'Casino (9)' },
              { id: 'arcade', label: 'Arcade (8)' },
            ] as { id: HubFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onFilterChange(tab.id)}
              className={`whitespace-nowrap rounded-[4px] px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === tab.id
                  ? 'bg-[#20293a] text-[#f4f6fb]'
                  : 'text-[#7f8ba1] hover:text-[#dce3ef]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bankroll Strip (Single-Elevation, Hairline Divided) */}
      <div className="mb-10 border-b border-[#19202d] pb-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-baseline gap-3">
            <span className="font-display text-sm font-semibold text-[#e6ebf4]">
              Life #{br.lifeNumber}
            </span>
            <span className="text-xs text-[#6f7b91]">
              Started at {formatMoney(br.startingBalance)} · {br.roundsPlayed} rounds
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowNewLife((v) => !v)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#253043] bg-[#10151e] px-3 py-1.5 text-xs font-medium text-[#d5ddec] transition-colors hover:border-[#394964] hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{showNewLife ? 'Close' : 'Restart Balance'}</span>
          </button>
        </div>

        {/* Inline New Life / Starting Amount Picker */}
        {showNewLife && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#243043] bg-[#0e1219] px-4 py-3.5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs text-[#9aa6bc]">
                Archives Life #{br.lifeNumber} to the leaderboard. New starting balance:
              </span>
              <div className="inline-flex items-center gap-1 rounded-md border border-[#1d2534] bg-[#090b0f] p-0.5">
                {START_BALANCE_PRESETS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setSelectedStart(amt)}
                    className={`rounded-[4px] px-2.5 py-1 font-mono text-xs tabular-nums transition-colors ${
                      selectedStart === amt
                        ? 'bg-amber-500 font-semibold text-[#090b0f]'
                        : 'text-[#8e9ab0] hover:text-white'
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
                className="whitespace-nowrap rounded-md bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-[#06130e] hover:bg-emerald-400"
              >
                Start Life #{br.roundsPlayed > 0 || br.balance !== br.startingBalance ? br.lifeNumber + 1 : br.lifeNumber}
              </button>
              <button
                type="button"
                onClick={() => setShowNewLife(false)}
                className="whitespace-nowrap rounded-md border border-[#253043] px-3 py-1.5 text-xs text-[#9aa6bc] hover:text-white"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 gap-6 sm:grid-cols-4">
          <div>
            <div className="text-xs text-[#6f7b91]">Balance</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#f4f6fb] sm:text-3xl">
              {formatMoney(br.balance)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#6f7b91]">Net P/L</div>
            <div
              className={`mt-1 font-mono text-2xl font-semibold tabular-nums sm:text-3xl ${
                netPL > 0 ? 'text-emerald-400' : netPL < 0 ? 'text-rose-400' : 'text-[#8e9ab0]'
              }`}
            >
              {formatSignedMoney(netPL)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#6f7b91]">Peak</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#cbd5e1] sm:text-3xl">
              {formatMoney(br.peakBalance)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#6f7b91]">Return</div>
            <div
              className={`mt-1 font-mono text-2xl font-semibold tabular-nums sm:text-3xl ${
                currentReturnPct > 0
                  ? 'text-emerald-400'
                  : currentReturnPct < 0
                    ? 'text-rose-400'
                    : 'text-[#8e9ab0]'
              }`}
            >
              {currentReturnPct > 0 ? '+' : ''}
              {currentReturnPct.toFixed(1)}%
            </div>
          </div>
        </div>
      </div>

      {/* Virtual Casino & Slots Directory */}
      {visibleCasino.length > 0 && (
        <div className="mb-12">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="font-display text-xl font-semibold text-[#f4f6fb]">
              {filter === 'slots' ? 'Fair Virtual Slots' : 'Virtual Casino'}
            </h2>
            <span className="text-xs text-[#6f7b91]">{visibleCasino.length} games</span>
          </div>

          <button
            type="button"
            onClick={() => onSelectGame('ashfall')}
            className="group relative mb-4 flex w-full flex-col justify-between gap-4 overflow-hidden rounded-lg border border-[#273042] bg-[#0b0e14] p-5 text-left transition-colors hover:border-amber-500/50 sm:flex-row sm:items-center sm:p-6"
          >
            <img
              src="/src/assets/images/ashfall_backdrop_1798442819537.jpg"
              alt="Ashfall canyon backdrop"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-45 transition-transform duration-300 group-hover:scale-[1.02]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#090b0f]/94 via-[#090b0f]/75 to-[#090b0f]/55"
            />
            <div className="relative z-10 min-w-0">
              <div className="font-mono text-[11px] font-medium uppercase tracking-wider text-amber-400">
                Featured Slot · 5×4 · 14 Lines
              </div>
              <div className="mt-1 font-display text-2xl font-bold tracking-wide text-[#f6f1e6]">
                ASHFALL
              </div>
              <p className="mt-1 max-w-md text-xs text-[#b7c2d4]">
                Expanding VS Duel Wild multipliers (2×–50×), organic 3+ FS triggers, Turbo, Autoplay,
                and 3-tier Bonus Buys.
              </p>
            </div>
            <span className="relative z-10 inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-amber-500 px-4 py-2 text-xs font-semibold text-[#090b0f] transition-colors group-hover:bg-amber-400">
              Play Ashfall
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </button>

          <div className="divide-y divide-[#171d29] overflow-hidden rounded-lg border border-[#1c2331] bg-[#0e1219]">
            {visibleCasino.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectGame(item.id)}
                className="group flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-[#131823]"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                    <span className="font-medium text-[#f1f4f9]">{item.title}</span>
                    <span className="truncate text-xs text-[#7c889e]">{item.subtitle}</span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-4">
                  <span className="hidden font-mono text-xs tabular-nums text-[#8e9ab0] sm:inline">
                    {item.stat}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-400 transition-transform duration-150 group-hover:translate-x-0.5">
                    Play
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Arcade Directory */}
      {visibleArcade.length > 0 && (
        <div className="mb-12">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="font-display text-xl font-semibold text-[#f4f6fb]">Arcade & Puzzles</h2>
            <span className="text-xs text-[#6f7b91]">{visibleArcade.length} games</span>
          </div>
          <div className="grid gap-px overflow-hidden rounded-lg border border-[#1c2331] bg-[#1c2331] sm:grid-cols-2 lg:grid-cols-4">
            {visibleArcade.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectGame(item.id)}
                className="group flex flex-col justify-between bg-[#0e1219] p-4 text-left transition-colors hover:bg-[#131823]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#f1f4f9]">{item.title}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#5c687e] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-amber-400" />
                  </div>
                  <p className="mt-1 text-xs text-[#7c889e]">{item.subtitle}</p>
                </div>
                <div className="mt-4 font-mono text-xs tabular-nums text-[#a6b2c7]">
                  Best: {item.stat}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Per-Life Leaderboard */}
      <div className="mb-12">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#f4f6fb]">
              Life Leaderboard
            </h2>
            <p className="mt-0.5 text-xs text-[#6f7b91]">
              Every bankroll run is ranked here when you restart or bust.
            </p>
          </div>
          <div className="inline-flex items-center gap-0.5 rounded-md border border-[#1d2534] bg-[#0e1219] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setSortBy('peak')}
              className={`rounded-[4px] px-2.5 py-1 font-medium ${
                sortBy === 'peak' ? 'bg-[#20293a] text-[#f4f6fb]' : 'text-[#7f8ba1]'
              }`}
            >
              Peak
            </button>
            <button
              type="button"
              onClick={() => setSortBy('return')}
              className={`rounded-[4px] px-2.5 py-1 font-medium ${
                sortBy === 'return' ? 'bg-[#20293a] text-[#f4f6fb]' : 'text-[#7f8ba1]'
              }`}
            >
              Return %
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-[#1c2331] bg-[#0e1219]">
          {leaderboardRows.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-[#6f7b91]">
              Play a casino round or restart your balance to record your first run.
            </div>
          ) : (
            <table className="w-full min-w-[660px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#19202d] text-[#6f7b91]">
                  <th className="px-4 py-3 font-medium">Rank</th>
                  <th className="px-4 py-3 font-medium">Run</th>
                  <th className="px-4 py-3 font-medium text-right">Start</th>
                  <th className="px-4 py-3 font-medium text-right">Peak</th>
                  <th className="px-4 py-3 font-medium text-right">End</th>
                  <th className="px-4 py-3 font-medium text-right">Return</th>
                  <th className="px-4 py-3 font-medium text-right">Rounds</th>
                  <th className="px-4 py-3 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#151b26]">
                {leaderboardRows.map((row, idx) => (
                  <tr
                    key={`${row.lifeNumber}-${row.isActive ? 'live' : 'done'}`}
                    className={row.isActive ? 'bg-[#121824]' : ''}
                  >
                    <td className="px-4 py-2.5 font-mono tabular-nums text-[#7f8ba1]">
                      #{idx + 1}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-[#e6ebf4]">
                      Life #{row.lifeNumber}
                      {!row.isActive && (
                        <span className="ml-2 text-[11px] font-normal text-[#677389]">
                          {formatShortDate(row.endedAt)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#8e9ab0]">
                      {formatMoney(row.startingBalance)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-[#f4f6fb]">
                      {formatMoney(row.peakBalance)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#cbd5e1]">
                      {formatMoney(row.endingBalance)}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${
                        row.returnPct > 0
                          ? 'text-emerald-400'
                          : row.returnPct < 0
                            ? 'text-rose-400'
                            : 'text-[#8e9ab0]'
                      }`}
                    >
                      {row.returnPct > 0 ? '+' : ''}
                      {row.returnPct.toFixed(1)}%
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#8e9ab0]">
                      {row.roundsPlayed}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <span
                        className={
                          row.isActive
                            ? 'font-medium text-amber-400'
                            : row.reason === 'bankrupt'
                              ? 'text-rose-400'
                              : 'text-[#7f8ba1]'
                        }
                      >
                        {row.isActive ? 'Active' : row.reason === 'bankrupt' ? 'Bankrupt' : 'Retired'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Recent Round Ledger */}
      {br.history.length > 0 && (
        <div className="mb-12">
          <h2 className="mb-3 font-display text-lg font-semibold text-[#f4f6fb]">
            Recent Rounds · Life #{br.lifeNumber}
          </h2>
          <div className="overflow-x-auto rounded-lg border border-[#1c2331] bg-[#0e1219]">
            <table className="w-full min-w-[520px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#19202d] text-[#6f7b91]">
                  <th className="px-4 py-2.5 font-medium">Game</th>
                  <th className="px-4 py-2.5 font-medium">Detail</th>
                  <th className="px-4 py-2.5 font-medium text-right">Wager</th>
                  <th className="px-4 py-2.5 font-medium text-right">P/L</th>
                  <th className="px-4 py-2.5 font-medium text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#151b26]">
                {br.history.slice(0, 10).map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-4 py-2 font-medium text-[#e6ebf4]">{entry.game}</td>
                    <td className="px-4 py-2 text-[#808ca3]">{entry.note}</td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-[#b8c3d6]">
                      {formatMoney(entry.wager)}
                    </td>
                    <td
                      className={`px-4 py-2 text-right font-mono font-semibold tabular-nums ${
                        entry.delta > 0
                          ? 'text-emerald-400'
                          : entry.delta < 0
                            ? 'text-rose-400'
                            : 'text-[#8e9ab0]'
                      }`}
                    >
                      {formatSignedMoney(entry.delta)}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-[#e6ebf4]">
                      {formatMoney(entry.balanceAfter)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* FrameCut Cross-Domain Row */}
      <a
        href="https://framecut.compil.me/"
        target="_blank"
        rel="noopener noreferrer"
        className="group mb-10 flex flex-col items-start justify-between gap-4 rounded-lg border border-[#1c2331] bg-[#0e1219] px-5 py-4 transition-colors hover:border-[#324056] hover:bg-[#121722] sm:flex-row sm:items-center"
      >
        <div className="flex items-center gap-3.5">
          <Scissors className="h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-[#f4f6fb]">FrameCut</span>
              <span className="font-mono text-xs text-[#6f7b91]">framecut.compil.me</span>
            </div>
            <p className="text-xs text-[#7f8ba1]">
              Convert full-length YouTube videos into vertical Shorts.
            </p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-amber-400 group-hover:text-amber-300">
          Open app
          <ArrowUpRight className="h-3.5 w-3.5" />
        </span>
      </a>

      {/* Quiet Reset Footer Action */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#171d29] pt-5">
        <span className="text-xs text-[#677389]">
          Saved locally in this browser. No account or real money required.
        </span>
        <div className="flex items-center gap-2">
          {confirmClear ? (
            <>
              <span className="text-xs text-[#9aa6bc]">Erase all history and leaderboard?</span>
              <button
                type="button"
                onClick={() => {
                  onResetRecords();
                  setConfirmClear(false);
                }}
                className="whitespace-nowrap rounded-md bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Erase
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="whitespace-nowrap rounded-md border border-[#253043] px-3 py-1.5 text-xs text-[#cbd5e1]"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#1f2837] px-3 py-1.5 text-xs text-[#7f8ba1] hover:border-[#324056] hover:text-[#e6ebf4]"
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
