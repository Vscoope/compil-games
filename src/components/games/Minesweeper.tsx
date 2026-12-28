import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bomb,
  CheckCircle2,
  Flag,
  Pickaxe,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
  AlertTriangle,
} from 'lucide-react';
import type { GameRecords, MinesweeperDifficulty } from '../../lib/types';
import { formatSeconds } from '../../lib/storage';
import { playSound } from '../../lib/sound';
import {
  autoFlagOnWin,
  chordCell,
  countStats,
  createEmptyGrid,
  isWinState,
  placeMinesSafe,
  PRESET_CONFIGS,
  revealFromCell,
  type BoardConfig,
  type Cell,
  type MinesweeperPhase,
} from './minesweeperLogic';

interface MinesweeperProps {
  difficulty: MinesweeperDifficulty;
  onDifficultyChange: (difficulty: MinesweeperDifficulty) => void;
  records: GameRecords['minesweeper'];
  onGameEnd: (difficulty: MinesweeperDifficulty, won: boolean, seconds: number) => void;
  muted: boolean;
  onToggleMute: () => void;
}

const NUMBER_COLORS: Record<number, string> = {
  1: 'text-sky-400',
  2: 'text-emerald-400',
  3: 'text-rose-400',
  4: 'text-indigo-300',
  5: 'text-amber-400',
  6: 'text-teal-300',
  7: 'text-slate-100',
  8: 'text-slate-400',
};

const DIFFICULTY_LABELS: { id: MinesweeperDifficulty; label: string }[] = [
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'expert', label: 'Expert' },
  { id: 'custom', label: 'Custom' },
];

export function Minesweeper({
  difficulty,
  onDifficultyChange,
  records,
  onGameEnd,
  muted,
  onToggleMute,
}: MinesweeperProps) {
  const [customRows, setCustomRows] = useState(12);
  const [customCols, setCustomCols] = useState(18);
  const [customMines, setCustomMines] = useState(35);
  const [appliedCustom, setAppliedCustom] = useState<BoardConfig>({
    rows: 12,
    cols: 18,
    mines: 35,
  });

  const activeConfig: BoardConfig = useMemo(() => {
    if (difficulty === 'custom') return appliedCustom;
    return PRESET_CONFIGS[difficulty];
  }, [difficulty, appliedCustom]);

  const [grid, setGrid] = useState<Cell[][]>(() =>
    createEmptyGrid(activeConfig.rows, activeConfig.cols),
  );
  const [phase, setPhase] = useState<MinesweeperPhase>('ready');
  const [elapsed, setElapsed] = useState(0);
  const [flagMode, setFlagMode] = useState(false);
  const [clicks, setClicks] = useState(0);
  const [isNewBest, setIsNewBest] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);

  const startTimeRef = useRef<number | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef(false);

  const resetBoard = useCallback((config: BoardConfig) => {
    setGrid(createEmptyGrid(config.rows, config.cols));
    setPhase('ready');
    setElapsed(0);
    setClicks(0);
    setIsNewBest(false);
    startTimeRef.current = null;
  }, []);

  // Reset board whenever difficulty or custom config changes
  useEffect(() => {
    resetBoard(activeConfig);
  }, [activeConfig, resetBoard]);

  // Accurate elapsed timer
  useEffect(() => {
    if (phase !== 'playing') return;
    if (startTimeRef.current === null) {
      startTimeRef.current = Date.now();
    }
    const id = window.setInterval(() => {
      if (startTimeRef.current !== null) {
        setElapsed(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [phase]);

  // Keyboard shortcuts: R to restart, F to toggle flag mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'r') {
        e.preventDefault();
        resetBoard(activeConfig);
        playSound('click');
      } else if (key === 'f') {
        e.preventDefault();
        setFlagMode((prev) => !prev);
        playSound('click');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeConfig, resetBoard]);

  const finishGame = useCallback(
    (won: boolean, finalSeconds: number) => {
      const prevBest = records[difficulty].bestSeconds;
      if (won && (prevBest === null || finalSeconds < prevBest)) {
        setIsNewBest(true);
      }
      setPhase(won ? 'won' : 'lost');
      setElapsed(finalSeconds);
      onGameEnd(difficulty, won, finalSeconds);
      playSound(won ? 'win' : 'lose');
    },
    [difficulty, onGameEnd, records],
  );

  const toggleFlag = useCallback(
    (row: number, col: number) => {
      if (phase === 'won' || phase === 'lost') return;
      setGrid((prev) => {
        const cell = prev[row][col];
        if (cell.isRevealed) return prev;
        const next = prev.map((r) => r.map((c) => ({ ...c })));
        next[row][col].isFlagged = !cell.isFlagged;
        playSound(next[row][col].isFlagged ? 'flag' : 'unflag');
        return next;
      });
    },
    [phase],
  );

  const handleReveal = useCallback(
    (row: number, col: number) => {
      if (phase === 'won' || phase === 'lost') return;
      const cell = grid[row][col];

      // Chord if clicking an already revealed numbered cell
      if (cell.isRevealed) {
        if (cell.adjacent === 0) return;
        const chordRes = chordCell(grid, row, col);
        if (chordRes.grid === grid) return;
        setClicks((c) => c + 1);
        const secondsNow =
          startTimeRef.current !== null ? Math.floor((Date.now() - startTimeRef.current) / 1000) : 0;

        if (chordRes.hitMine) {
          setGrid(chordRes.grid);
          finishGame(false, secondsNow);
        } else if (isWinState(chordRes.grid, activeConfig.mines)) {
          setGrid(autoFlagOnWin(chordRes.grid));
          finishGame(true, secondsNow);
        } else {
          setGrid(chordRes.grid);
          playSound('chord');
        }
        return;
      }

      if (cell.isFlagged) return;

      let workingGrid = grid;
      let startedNow = false;
      if (phase === 'ready') {
        workingGrid = placeMinesSafe(grid, activeConfig, row, col);
        startTimeRef.current = Date.now();
        setPhase('playing');
        startedNow = true;
      }

      const res = revealFromCell(workingGrid, row, col);
      setClicks((c) => c + 1);

      const secondsNow = startedNow
        ? 0
        : startTimeRef.current !== null
          ? Math.floor((Date.now() - startTimeRef.current) / 1000)
          : 0;

      if (res.hitMine) {
        setGrid(res.grid);
        finishGame(false, secondsNow);
      } else if (isWinState(res.grid, activeConfig.mines)) {
        setGrid(autoFlagOnWin(res.grid));
        finishGame(true, secondsNow);
      } else {
        setGrid(res.grid);
        playSound('reveal');
      }
    },
    [activeConfig, finishGame, grid, phase],
  );

  const handleCellClick = (row: number, col: number) => {
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      return;
    }
    if (flagMode && !grid[row][col].isRevealed) {
      toggleFlag(row, col);
      return;
    }
    handleReveal(row, col);
  };

  const handleContextMenu = (e: React.MouseEvent, row: number, col: number) => {
    e.preventDefault();
    toggleFlag(row, col);
  };

  const handleTouchStart = (row: number, col: number) => {
    longPressFiredRef.current = false;
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
    }
    longPressTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      toggleFlag(row, col);
    }, 380);
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const r = Math.min(24, Math.max(5, Math.floor(Number(customRows) || 9)));
    const c = Math.min(36, Math.max(5, Math.floor(Number(customCols) || 9)));
    const maxMines = Math.max(1, r * c - 9);
    const m = Math.floor(Number(customMines) || 10);

    if (m < 1 || m > maxMines) {
      setCustomError(`Mines must be between 1 and ${maxMines} for a ${r}×${c} board.`);
      return;
    }
    setCustomError(null);
    setCustomRows(r);
    setCustomCols(c);
    setCustomMines(m);
    setAppliedCustom({ rows: r, cols: c, mines: m });
  };

  const stats = useMemo(() => countStats(grid), [grid]);
  const minesRemaining = activeConfig.mines - stats.flagged;
  const totalSafe = activeConfig.rows * activeConfig.cols - activeConfig.mines;
  const clearPct = totalSafe > 0 ? Math.round((stats.revealed / totalSafe) * 100) : 0;
  const currentRecord = records[difficulty];

  const cellSizeClass =
    activeConfig.cols <= 9
      ? 'h-10 w-10 sm:h-11 sm:w-11 text-[15px]'
      : activeConfig.cols <= 16
        ? 'h-8 w-8 sm:h-9 sm:w-9 text-[13px]'
        : 'h-7 w-7 sm:h-[30px] sm:w-[30px] text-[12px]';

  const iconSizeClass = activeConfig.cols <= 9 ? 'h-4 w-4' : 'h-3.5 w-3.5';

  return (
    <section className="animate-panel-in">
      {/* Page Heading & Quiet Metadata */}
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#f5f7fb] sm:text-4xl">
            Minesweeper
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#8e9ab0]">
            <span>
              {activeConfig.rows}×{activeConfig.cols} grid
            </span>
            <span aria-hidden="true">·</span>
            <span>{activeConfig.mines} mines</span>
            <span aria-hidden="true">·</span>
            <span>First click is always safe</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Best {formatSeconds(currentRecord.bestSeconds)}
            </span>
          </p>
        </div>

        {/* Difficulty Segmented Control */}
        <div
          role="group"
          aria-label="Difficulty"
          className="inline-flex w-fit items-center gap-1 rounded-lg border border-[#1f2938] bg-[#121721] p-1"
        >
          {DIFFICULTY_LABELS.map((item) => {
            const active = difficulty === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onDifficultyChange(item.id);
                  playSound('click');
                }}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#222c3e] text-amber-400 shadow-sm'
                    : 'text-[#8e9ab0] hover:text-[#e6ecf5]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Board Controls */}
      {difficulty === 'custom' && (
        <form
          onSubmit={handleApplyCustom}
          className="mb-5 flex flex-wrap items-end gap-3 rounded-xl border border-[#1f2938] bg-[#121721] p-4"
        >
          <label className="flex flex-col gap-1 text-xs text-[#9aa6bc]">
            <span>Rows (5–24)</span>
            <input
              type="number"
              min={5}
              max={24}
              value={customRows}
              onChange={(e) => setCustomRows(Number(e.target.value))}
              className="w-24 rounded-md border border-[#2a364b] bg-[#0d1118] px-2.5 py-1.5 font-mono text-sm tabular-nums text-[#f3f6fb] focus:border-amber-500 focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-[#9aa6bc]">
            <span>Columns (5–36)</span>
            <input
              type="number"
              min={5}
              max={36}
              value={customCols}
              onChange={(e) => setCustomCols(Number(e.target.value))}
              className="w-24 rounded-md border border-[#2a364b] bg-[#0d1118] px-2.5 py-1.5 font-mono text-sm tabular-nums text-[#f3f6fb] focus:border-amber-500 focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-[#9aa6bc]">
            <span>Mines</span>
            <input
              type="number"
              min={1}
              max={Math.max(1, customRows * customCols - 9)}
              value={customMines}
              onChange={(e) => setCustomMines(Number(e.target.value))}
              className="w-24 rounded-md border border-[#2a364b] bg-[#0d1118] px-2.5 py-1.5 font-mono text-sm tabular-nums text-[#f3f6fb] focus:border-amber-500 focus:outline-none"
            />
          </label>
          <button
            type="submit"
            className="whitespace-nowrap rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-[#0b0e14] transition-colors hover:bg-amber-400"
          >
            Apply Board
          </button>
          {customError && (
            <p className="w-full text-xs text-rose-400" role="alert">
              {customError}
            </p>
          )}
        </form>
      )}

      {/* Main Play Surface */}
      <div className="rounded-xl border border-[#1f2938] bg-[#121721] p-4 sm:p-6">
        {/* Toolbar HUD */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-[#1d2636] pb-4">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <div className="text-xs text-[#7d8aa1]">Mines left</div>
              <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-amber-400">
                {minesRemaining}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#7d8aa1]">Time</div>
              <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-[#f3f6fb]">
                {formatSeconds(elapsed)}
              </div>
            </div>
            <div className="hidden sm:block">
              <div className="text-xs text-[#7d8aa1]">Cleared</div>
              <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-[#cbd5e1]">
                {clearPct}%
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Dig / Flag Mode Switch (great for touch & trackpad) */}
            <div className="inline-flex items-center gap-0.5 rounded-lg border border-[#243044] bg-[#0d1118] p-0.5">
              <button
                type="button"
                onClick={() => setFlagMode(false)}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  !flagMode
                    ? 'bg-[#222c3e] text-[#f3f6fb]'
                    : 'text-[#8e9ab0] hover:text-[#dce3ef]'
                }`}
                aria-pressed={!flagMode}
              >
                <Pickaxe className="h-3.5 w-3.5" />
                <span>Dig</span>
              </button>
              <button
                type="button"
                onClick={() => setFlagMode(true)}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  flagMode
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'text-[#8e9ab0] hover:text-[#dce3ef]'
                }`}
                aria-pressed={flagMode}
              >
                <Flag className="h-3.5 w-3.5" />
                <span>Flag</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#243044] bg-[#0d1118] text-[#9aa6bc] transition-colors hover:border-[#374761] hover:text-[#f3f6fb]"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                resetBoard(activeConfig);
                playSound('click');
              }}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-[#0b0e14] transition-colors hover:bg-amber-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>New Game</span>
            </button>
          </div>
        </div>

        {/* Win / Loss Non-Blocking Status Banner */}
        {(phase === 'won' || phase === 'lost') && (
          <div
            role="status"
            className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 ${
              phase === 'won'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2.5 text-sm font-medium">
              {phase === 'won' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
              )}
              <span>
                {phase === 'won'
                  ? `Board cleared in ${formatSeconds(elapsed)}${isNewBest ? ' — new best time' : ''}`
                  : `Mine triggered after ${formatSeconds(elapsed)}`}
              </span>
              <span className="hidden text-xs opacity-75 sm:inline">
                · {clicks} {clicks === 1 ? 'click' : 'clicks'} · {clearPct}% cleared
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                resetBoard(activeConfig);
                playSound('click');
              }}
              className="whitespace-nowrap rounded-md bg-[#0b0e14]/70 px-3 py-1.5 text-xs font-semibold text-[#f3f6fb] transition-colors hover:bg-[#0b0e14]"
            >
              Play Again
            </button>
          </div>
        )}

        {/* Board Tray */}
        <div className="flex justify-center overflow-x-auto pb-2">
          <div
            className="inline-grid select-none gap-[3px] rounded-lg border border-[#1d2636] bg-[#090c11] p-2"
            style={{
              gridTemplateColumns: `repeat(${activeConfig.cols}, max-content)`,
            }}
            role="grid"
            aria-label="Minesweeper board"
            onContextMenu={(e) => e.preventDefault()}
          >
            {grid.map((row, r) =>
              row.map((cell, c) => {
                const isRevealed = cell.isRevealed;
                let bgClass =
                  'bg-[#1c2433] hover:bg-[#253044] active:scale-[0.95] border-t border-l border-[#2d3a50] border-b border-r border-[#121822]';

                if (cell.isExploded) {
                  bgClass = 'bg-rose-600/90 border border-rose-400/70 text-white';
                } else if (cell.isWrongFlag) {
                  bgClass = 'bg-rose-950/70 border border-rose-500/40 text-rose-300';
                } else if (isRevealed) {
                  bgClass = 'bg-[#0f141d] border border-[#171f2c]';
                }

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    role="gridcell"
                    aria-label={
                      cell.isFlagged
                        ? `Row ${r + 1} column ${c + 1}, flagged`
                        : isRevealed
                          ? cell.isMine
                            ? `Row ${r + 1} column ${c + 1}, mine`
                            : `Row ${r + 1} column ${c + 1}, ${cell.adjacent} adjacent mines`
                          : `Row ${r + 1} column ${c + 1}, hidden`
                    }
                    onClick={() => handleCellClick(r, c)}
                    onContextMenu={(e) => handleContextMenu(e, r, c)}
                    onTouchStart={() => handleTouchStart(r, c)}
                    onTouchEnd={cancelLongPress}
                    onTouchMove={cancelLongPress}
                    className={`flex items-center justify-center rounded-[4px] font-mono font-semibold leading-none transition-[background-color,transform] duration-100 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-0 ${cellSizeClass} ${bgClass} ${
                      isRevealed && !cell.isMine && cell.adjacent > 0
                        ? `animate-tile-pop ${NUMBER_COLORS[cell.adjacent] || 'text-slate-200'}`
                        : ''
                    }`}
                  >
                    {cell.isWrongFlag ? (
                      <X className={`${iconSizeClass} text-rose-400`} strokeWidth={2.5} />
                    ) : cell.isFlagged ? (
                      <Flag className={`${iconSizeClass} text-amber-400`} fill="currentColor" />
                    ) : isRevealed && cell.isMine ? (
                      <Bomb
                        className={`${iconSizeClass} ${cell.isExploded ? 'text-white' : 'text-rose-300'}`}
                      />
                    ) : isRevealed && cell.adjacent > 0 ? (
                      cell.adjacent
                    ) : null}
                  </button>
                );
              }),
            )}
          </div>
        </div>

        {/* Footer Hints & Local Stats Line */}
        <div className="mt-4 flex flex-col items-start justify-between gap-2 border-t border-[#1d2636] pt-4 text-xs text-[#7d8aa1] sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>Left-click to dig</span>
            <span aria-hidden="true">·</span>
            <span>Right-click or long-press to flag</span>
            <span aria-hidden="true">·</span>
            <span>Click a number to chord</span>
            <span aria-hidden="true">·</span>
            <span>Keys: R restart, F flag mode</span>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-x-2 tabular-nums text-[#9aa6bc]">
            <span>
              Wins {currentRecord.wins}/{currentRecord.played}
            </span>
            <span aria-hidden="true">·</span>
            <span>Streak {records.currentStreak}</span>
            <span aria-hidden="true">·</span>
            <span>Best streak {records.bestStreak}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
