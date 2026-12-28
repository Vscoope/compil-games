import { useCallback, useEffect, useState } from 'react';
import { RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { GameRecords } from '../../lib/types';
import { playSound } from '../../lib/sound';

const ROWS = 6;
const COLS = 7;

type Disc = 1 | 2 | null; // 1 = amber (player), 2 = rose (bot / P2)
type Mode = 'ai' | 'pvp';

interface ConnectFourGameProps {
  record: GameRecords['connectfour'];
  onResult: (outcome: 'win' | 'loss' | 'draw') => void;
  muted: boolean;
  onToggleMute: () => void;
}

function emptyBoard(): Disc[][] {
  return Array.from({ length: ROWS }, () => Array<Disc>(COLS).fill(null));
}

function dropRow(board: Disc[][], col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r][col] === null) return r;
  }
  return -1;
}

function findWinner(board: Disc[][]): { winner: Disc; cells: [number, number][] | null } {
  const dirs: [number, number][] = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const player = board[r][c];
      if (!player) continue;
      for (const [dr, dc] of dirs) {
        const line: [number, number][] = [[r, c]];
        for (let k = 1; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || board[nr][nc] !== player) break;
          line.push([nr, nc]);
        }
        if (line.length === 4) return { winner: player, cells: line };
      }
    }
  }
  return { winner: null, cells: null };
}

function pickBotColumn(board: Disc[][]): number {
  const validCols = [];
  for (let c = 0; c < COLS; c++) {
    if (dropRow(board, c) >= 0) validCols.push(c);
  }
  if (validCols.length === 0) return -1;

  // 1. Take immediate win
  for (const c of validCols) {
    const r = dropRow(board, c);
    const copy = board.map((row) => [...row]);
    copy[r][c] = 2;
    if (findWinner(copy).winner === 2) return c;
  }
  // 2. Block player immediate win
  for (const c of validCols) {
    const r = dropRow(board, c);
    const copy = board.map((row) => [...row]);
    copy[r][c] = 1;
    if (findWinner(copy).winner === 1) return c;
  }
  // 3. Avoid giving opponent an immediate win right above
  const safeCols = validCols.filter((c) => {
    const r = dropRow(board, c);
    if (r === 0) return true;
    const copy = board.map((row) => [...row]);
    copy[r][c] = 2;
    copy[r - 1][c] = 1;
    return findWinner(copy).winner !== 1;
  });
  const pool = safeCols.length > 0 ? safeCols : validCols;
  // Prefer center columns slightly
  pool.sort((a, b) => Math.abs(a - 3) - Math.abs(b - 3) + (Math.random() - 0.5) * 1.4);
  return pool[0];
}

export function ConnectFourGame({
  record,
  onResult,
  muted,
  onToggleMute,
}: ConnectFourGameProps) {
  const [board, setBoard] = useState<Disc[][]>(() => emptyBoard());
  const [turn, setTurn] = useState<1 | 2>(1);
  const [mode, setMode] = useState<Mode>('ai');
  const [winCells, setWinCells] = useState<[number, number][] | null>(null);
  const [finished, setFinished] = useState(false);
  const [statusText, setStatusText] = useState('Your turn (Amber)');
  const [hoverCol, setHoverCol] = useState<number | null>(null);

  const reset = useCallback(
    (nextMode?: Mode) => {
      const m = nextMode ?? mode;
      setBoard(emptyBoard());
      setTurn(1);
      setWinCells(null);
      setFinished(false);
      setStatusText(m === 'pvp' ? 'Amber turn' : 'Your turn (Amber)');
    },
    [mode],
  );

  const applyDrop = useCallback(
    (col: number, player: 1 | 2, currentBoard: Disc[][], activeMode: Mode) => {
      const r = dropRow(currentBoard, col);
      if (r < 0) return;
      const next = currentBoard.map((row) => [...row]);
      next[r][col] = player;
      setBoard(next);
      playSound('move');

      const { winner, cells } = findWinner(next);
      if (winner) {
        setWinCells(cells);
        setFinished(true);
        if (activeMode === 'pvp') {
          setStatusText(winner === 1 ? 'Amber wins' : 'Rose wins');
          playSound('win');
        } else if (winner === 1) {
          setStatusText('You win');
          onResult('win');
          playSound('win');
        } else {
          setStatusText('Bot wins');
          onResult('loss');
          playSound('lose');
        }
        return;
      }

      if (next[0].every((v) => v !== null)) {
        setFinished(true);
        setStatusText('Board full — draw');
        if (activeMode === 'ai') onResult('draw');
        playSound('mismatch');
        return;
      }

      const nextPlayer: 1 | 2 = player === 1 ? 2 : 1;
      setTurn(nextPlayer);
      if (activeMode === 'pvp') {
        setStatusText(nextPlayer === 1 ? 'Amber turn' : 'Rose turn');
      } else {
        setStatusText(nextPlayer === 1 ? 'Your turn (Amber)' : 'Bot thinking...');
      }
    },
    [onResult],
  );

  useEffect(() => {
    if (finished || mode !== 'ai' || turn !== 2) return;
    const id = window.setTimeout(() => {
      const col = pickBotColumn(board);
      if (col >= 0) applyDrop(col, 2, board, mode);
    }, 380);
    return () => window.clearTimeout(id);
  }, [applyDrop, board, finished, mode, turn]);

  const handleColumnClick = (col: number) => {
    if (finished) return;
    if (mode === 'ai' && turn !== 1) return;
    applyDrop(col, turn, board, mode);
  };

  const isWinCell = (r: number, c: number) =>
    winCells ? winCells.some(([wr, wc]) => wr === r && wc === c) : false;

  return (
    <section className="animate-panel-in">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#f5f7fb] sm:text-4xl">
            Connect Four
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm text-[#8e9ab0]">
            <span>7×6 drop grid</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Record {record.wins}W · {record.losses}L · {record.draws}D
            </span>
          </p>
        </div>

        <div className="inline-flex w-fit items-center gap-1 rounded-lg border border-[#1f2938] bg-[#121721] p-1">
          {(
            [
              { id: 'ai', label: 'Vs Bot' },
              { id: 'pvp', label: '2 Players' },
            ] as { id: Mode; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMode(item.id);
                reset(item.id);
                playSound('click');
              }}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === item.id
                  ? 'bg-[#222c3e] text-amber-400'
                  : 'text-[#8e9ab0] hover:text-[#e6ecf5]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-[580px] rounded-xl border border-[#1f2938] bg-[#121721] p-4 sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-4 border-b border-[#1d2636] pb-4">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-[#f3f6fb]">
            <span
              className={`h-3 w-3 rounded-full ${turn === 1 ? 'bg-amber-400' : 'bg-rose-400'}`}
              aria-hidden="true"
            />
            <span>{statusText}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#243044] bg-[#0d1118] text-[#9aa6bc] hover:border-[#374761] hover:text-[#f3f6fb]"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                reset();
                playSound('click');
              }}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-[#0b0e14] hover:bg-amber-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{finished ? 'Play Again' : 'Reset'}</span>
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-[#263349] bg-[#162032] p-2.5 sm:p-3.5">
          <div className="grid grid-cols-7 gap-2">
            {board.map((row, r) =>
              row.map((cell, c) => {
                const win = isWinCell(r, c);
                const colActive = hoverCol === c && !finished && dropRow(board, c) >= 0;
                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => handleColumnClick(c)}
                    onMouseEnter={() => setHoverCol(c)}
                    onMouseLeave={() => setHoverCol(null)}
                    aria-label={`Column ${c + 1}, row ${r + 1}, ${cell === 1 ? 'Amber' : cell === 2 ? 'Rose' : 'empty'}`}
                    className={`flex aspect-square items-center justify-center rounded-full border transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 ${
                      win
                        ? cell === 1
                          ? 'border-white bg-amber-400 ring-2 ring-emerald-400'
                          : 'border-white bg-rose-400 ring-2 ring-emerald-400'
                        : cell === 1
                          ? 'animate-tile-pop border-amber-300/70 bg-amber-500'
                          : cell === 2
                            ? 'animate-tile-pop border-rose-300/70 bg-rose-500'
                            : colActive
                              ? 'border-[#384a68] bg-[#111927]'
                              : 'border-[#1f2b3f] bg-[#0b0f17]'
                    }`}
                  />
                );
              }),
            )}
          </div>
        </div>
        <p className="mt-4 border-t border-[#1d2636] pt-3 text-center text-xs text-[#7d8aa1]">
          Click any column to drop a disc · Connect four in a row to win
        </p>
      </div>
    </section>
  );
}
