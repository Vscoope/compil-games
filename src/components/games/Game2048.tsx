import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  RotateCcw,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameRecords } from '../../lib/types';
import { playSound } from '../../lib/sound';

interface Game2048Props {
  record: GameRecords['game2048'];
  onUpdateRecord: (score: number, maxTile: number, reached2048: boolean, isNewGameOver: boolean) => void;
  muted: boolean;
  onToggleMute: () => void;
}

type Direction = 'up' | 'down' | 'left' | 'right';
type Grid = number[][];

const TILE_STYLES: Record<number, string> = {
  0: 'bg-[#0f141d] text-transparent border border-[#171f2c]',
  2: 'bg-[#1f293b] text-[#e2e8f0] border border-[#2c3950]',
  4: 'bg-[#263349] text-[#f1f5f9] border border-[#34445e]',
  8: 'bg-[#543a1f] text-amber-200 border border-amber-600/40',
  16: 'bg-[#6e451d] text-amber-100 border border-amber-500/45',
  32: 'bg-[#8f4324] text-orange-100 border border-orange-500/50',
  64: 'bg-[#a6362b] text-rose-50 border border-rose-400/50',
  128: 'bg-amber-600/85 text-[#0b0e14] border border-amber-400/70',
  256: 'bg-amber-500/90 text-[#0b0e14] border border-amber-300/80',
  512: 'bg-amber-400 text-[#0b0e14] border border-amber-200',
  1024: 'bg-emerald-500 text-[#0b0e14] border border-emerald-300',
  2048: 'bg-emerald-400 text-[#0b0e14] border border-emerald-200',
};

function emptyGrid(): Grid {
  return Array.from({ length: 4 }, () => [0, 0, 0, 0]);
}

function addRandomTile(grid: Grid): Grid {
  const empties: [number, number][] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (grid[r][c] === 0) empties.push([r, c]);
    }
  }
  if (empties.length === 0) return grid;
  const [r, c] = empties[Math.floor(Math.random() * empties.length)];
  const next = grid.map((row) => [...row]);
  next[r][c] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function createInitialGrid(): Grid {
  return addRandomTile(addRandomTile(emptyGrid()));
}

function slideRowLeft(row: number[]): { row: number[]; scoreDelta: number; merged: boolean } {
  const filtered = row.filter((v) => v !== 0);
  const out: number[] = [];
  let scoreDelta = 0;
  let merged = false;

  for (let i = 0; i < filtered.length; i++) {
    if (i + 1 < filtered.length && filtered[i] === filtered[i + 1]) {
      const val = filtered[i] * 2;
      out.push(val);
      scoreDelta += val;
      merged = true;
      i++;
    } else {
      out.push(filtered[i]);
    }
  }
  while (out.length < 4) out.push(0);
  return { row: out, scoreDelta, merged };
}

function rotateCW(grid: Grid): Grid {
  const next = emptyGrid();
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      next[c][3 - r] = grid[r][c];
    }
  }
  return next;
}

function moveGrid(
  grid: Grid,
  dir: Direction,
): { grid: Grid; moved: boolean; scoreDelta: number; merged: boolean } {
  let working = grid.map((r) => [...r]);
  const rotations = dir === 'left' ? 0 : dir === 'down' ? 1 : dir === 'right' ? 2 : 3;

  for (let i = 0; i < rotations; i++) working = rotateCW(working);

  let scoreDelta = 0;
  let merged = false;
  const slid = working.map((row) => {
    const res = slideRowLeft(row);
    scoreDelta += res.scoreDelta;
    if (res.merged) merged = true;
    return res.row;
  });

  working = slid;
  for (let i = 0; i < (4 - rotations) % 4; i++) working = rotateCW(working);

  let moved = false;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (working[r][c] !== grid[r][c]) {
        moved = true;
        break;
      }
    }
    if (moved) break;
  }

  return { grid: working, moved, scoreDelta, merged };
}

function getMaxTile(grid: Grid): number {
  let max = 0;
  for (const row of grid) {
    for (const v of row) {
      if (v > max) max = v;
    }
  }
  return max;
}

function canMoveAny(grid: Grid): boolean {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (grid[r][c] === 0) return true;
      if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
      if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
    }
  }
  return false;
}

export function Game2048({ record, onUpdateRecord, muted, onToggleMute }: Game2048Props) {
  const [grid, setGrid] = useState<Grid>(() => createInitialGrid());
  const [score, setScore] = useState(0);
  const [prevState, setPrevState] = useState<{ grid: Grid; score: number } | null>(null);
  const [gameOver, setGameOver] = useState(false);
  const [wonShown, setWonShown] = useState(false);
  const [hasWonThisRun, setHasWonThisRun] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const resetGame = useCallback(() => {
    setGrid(createInitialGrid());
    setScore(0);
    setPrevState(null);
    setGameOver(false);
    setWonShown(false);
    setHasWonThisRun(false);
  }, []);

  const handleMove = useCallback(
    (dir: Direction) => {
      if (gameOver || wonShown) return;
      const res = moveGrid(grid, dir);
      if (!res.moved) return;

      const withNew = addRandomTile(res.grid);
      const nextScore = score + res.scoreDelta;
      const maxTile = getMaxTile(withNew);
      const reached2048Now = !hasWonThisRun && maxTile >= 2048;
      const lostNow = !canMoveAny(withNew);

      setPrevState({ grid, score });
      setGrid(withNew);
      setScore(nextScore);

      if (reached2048Now) {
        setHasWonThisRun(true);
        setWonShown(true);
        playSound('win');
      } else if (lostNow) {
        playSound('lose');
      } else if (res.merged) {
        playSound('merge');
      } else {
        playSound('move');
      }

      if (lostNow) {
        setGameOver(true);
      }
      onUpdateRecord(nextScore, maxTile, reached2048Now, lostNow);
    },
    [gameOver, grid, hasWonThisRun, onUpdateRecord, score, wonShown],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const map: Record<string, Direction> = {
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowLeft: 'left',
        ArrowRight: 'right',
        w: 'up',
        W: 'up',
        s: 'down',
        S: 'down',
        a: 'left',
        A: 'left',
        d: 'right',
        D: 'right',
      };
      const dir = map[e.key];
      if (dir) {
        e.preventDefault();
        handleMove(dir);
      } else if (e.key.toLowerCase() === 'r' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        resetGame();
        playSound('click');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleMove, resetGame]);

  const handleUndo = () => {
    if (!prevState) return;
    setGrid(prevState.grid);
    setScore(prevState.score);
    setPrevState(null);
    setGameOver(false);
    playSound('click');
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (Math.max(absX, absY) < 28) return;
    if (absX > absY) {
      handleMove(dx > 0 ? 'right' : 'left');
    } else {
      handleMove(dy > 0 ? 'down' : 'up');
    }
  };

  const maxTileNow = getMaxTile(grid);

  return (
    <section className="animate-panel-in">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#f5f7fb] sm:text-4xl">
            2048
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm text-[#8e9ab0]">
            <span>Slide matching numbers to reach 2048</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Best {record.bestScore > 0 ? record.bestScore.toLocaleString() : '—'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Highest tile {record.bestTile > 0 ? record.bestTile : '—'}
            </span>
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-[540px] rounded-xl border border-[#1f2938] bg-[#121721] p-4 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-[#1d2636] pb-4">
          <div className="flex items-center gap-6">
            <div>
              <div className="text-xs text-[#7d8aa1]">Score</div>
              <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-amber-400">
                {score.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#7d8aa1]">Best</div>
              <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-[#f3f6fb]">
                {Math.max(score, record.bestScore).toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#7d8aa1]">Peak</div>
              <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-[#cbd5e1]">
                {maxTileNow}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!prevState}
              className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#243044] bg-[#0d1118] px-3 text-xs font-medium text-[#cbd5e1] transition-colors hover:border-[#374761] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>Undo</span>
            </button>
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
                resetGame();
                playSound('click');
              }}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-[#0b0e14] transition-colors hover:bg-amber-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>New Game</span>
            </button>
          </div>
        </div>

        <div
          className="relative grid aspect-square grid-cols-4 gap-2.5 rounded-xl border border-[#1d2636] bg-[#090c11] p-2.5 touch-none select-none"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {grid.map((row, r) =>
            row.map((val, c) => {
              const style =
                TILE_STYLES[val] || 'bg-emerald-300 text-[#0b0e14] border border-emerald-100';
              const sizeText =
                val >= 1024 ? 'text-xl sm:text-2xl' : val >= 128 ? 'text-2xl sm:text-3xl' : 'text-2xl sm:text-3xl';
              return (
                <div
                  key={`${r}-${c}-${val}`}
                  className={`flex items-center justify-center rounded-lg font-mono font-semibold tabular-nums transition-transform duration-100 ${sizeText} ${style} ${
                    val > 0 ? 'animate-tile-pop' : ''
                  }`}
                >
                  {val > 0 ? val : ''}
                </div>
              );
            }),
          )}

          {wonShown && (
            <div className="absolute inset-0 flex flex-col items-center justify-center rounded-xl bg-[#0b0e14]/88 p-6 text-center backdrop-blur-sm">
              <h2 className="font-display text-3xl font-semibold text-emerald-400">You hit 2048</h2>
              <p className="mt-2 text-sm text-[#cbd5e1]">
                Score {score.toLocaleString()} · Keep merging or start a fresh board.
              </p>
              <div className="mt-5 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setWonShown(false)}
                  className="whitespace-nowrap rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-[#0b0e14] hover:bg-amber-400"
                >
                  Keep Playing
                </button>
                <button
                  type="button"
                  onClick={resetGame}
                  className="whitespace-nowrap rounded-lg border border-[#2c3950] bg-[#161e2b] px-4 py-2 text-xs font-medium text-[#e6ecf5] hover:bg-[#1f293b]"
                >
                  New Game
                </button>
              </div>
            </div>
          )}

          {gameOver && !wonShown && (
            <div className="absolute inset-0 flex flex-col items-center justify-center rounded-xl bg-[#0b0e14]/88 p-6 text-center backdrop-blur-sm">
              <h2 className="font-display text-3xl font-semibold text-[#f5f7fb]">No moves left</h2>
              <p className="mt-2 text-sm text-[#9aa6bc]">
                Final score {score.toLocaleString()} · Peak tile {maxTileNow}
              </p>
              <button
                type="button"
                onClick={resetGame}
                className="mt-5 whitespace-nowrap rounded-lg bg-amber-500 px-5 py-2.5 text-xs font-semibold text-[#0b0e14] hover:bg-amber-400"
              >
                Play Again
              </button>
            </div>
          )}
        </div>

        {/* Mobile / Clickable Arrow Controls */}
        <div className="mt-5 flex flex-col items-center gap-2 sm:hidden">
          <button
            type="button"
            onClick={() => handleMove('up')}
            aria-label="Move up"
            className="flex h-11 w-14 items-center justify-center rounded-lg border border-[#253042] bg-[#171f2d] text-[#e6ecf5] active:bg-[#232e42]"
          >
            <ArrowUp className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleMove('left')}
              aria-label="Move left"
              className="flex h-11 w-14 items-center justify-center rounded-lg border border-[#253042] bg-[#171f2d] text-[#e6ecf5] active:bg-[#232e42]"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => handleMove('down')}
              aria-label="Move down"
              className="flex h-11 w-14 items-center justify-center rounded-lg border border-[#253042] bg-[#171f2d] text-[#e6ecf5] active:bg-[#232e42]"
            >
              <ArrowDown className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => handleMove('right')}
              aria-label="Move right"
              className="flex h-11 w-14 items-center justify-center rounded-lg border border-[#253042] bg-[#171f2d] text-[#e6ecf5] active:bg-[#232e42]"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        <p className="mt-4 border-t border-[#1d2636] pt-3 text-center text-xs text-[#7d8aa1]">
          Arrow keys, WASD, or swipe to move · R to restart
        </p>
      </div>
    </section>
  );
}
