import { useCallback, useEffect, useState } from 'react';
import { RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { GameRecords } from '../../lib/types';
import { playSound } from '../../lib/sound';

type Mark = 'X' | 'O' | null;
type Mode = 'hard' | 'easy' | 'pvp';

interface TicTacToeGameProps {
  record: GameRecords['tictactoe'];
  onResult: (outcome: 'win' | 'loss' | 'draw') => void;
  muted: boolean;
  onToggleMute: () => void;
}

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function checkWinner(board: Mark[]): { winner: Mark; line: number[] | null } {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  return { winner: null, line: null };
}

function minimax(board: Mark[], isMax: boolean, depth: number): number {
  const { winner } = checkWinner(board);
  if (winner === 'O') return 10 - depth;
  if (winner === 'X') return depth - 10;
  if (board.every((c) => c !== null)) return 0;

  let best = isMax ? -Infinity : Infinity;
  for (let i = 0; i < 9; i++) {
    if (board[i] !== null) continue;
    board[i] = isMax ? 'O' : 'X';
    const score = minimax(board, !isMax, depth + 1);
    board[i] = null;
    best = isMax ? Math.max(best, score) : Math.min(best, score);
  }
  return best;
}

function pickBotMove(board: Mark[], mode: Mode): number {
  const empties = board.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);
  if (empties.length === 0) return -1;
  if (mode === 'easy' && Math.random() < 0.65) {
    return empties[Math.floor(Math.random() * empties.length)];
  }
  let bestScore = -Infinity;
  let bestIdx = empties[0];
  for (const idx of empties) {
    const copy = [...board];
    copy[idx] = 'O';
    const score = minimax(copy, false, 0);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  }
  return bestIdx;
}

export function TicTacToeGame({
  record,
  onResult,
  muted,
  onToggleMute,
}: TicTacToeGameProps) {
  const [board, setBoard] = useState<Mark[]>(Array(9).fill(null));
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [mode, setMode] = useState<Mode>('hard');
  const [winLine, setWinLine] = useState<number[] | null>(null);
  const [statusText, setStatusText] = useState<string>('Your turn (X)');
  const [finished, setFinished] = useState(false);

  const reset = useCallback((nextMode?: Mode) => {
    const m = nextMode ?? mode;
    setBoard(Array(9).fill(null));
    setTurn('X');
    setWinLine(null);
    setFinished(false);
    setStatusText(m === 'pvp' ? 'Player X turn' : 'Your turn (X)');
  }, [mode]);

  const applyOutcome = useCallback(
    (nextBoard: Mark[], nextTurn: 'X' | 'O', activeMode: Mode) => {
      const { winner, line } = checkWinner(nextBoard);
      if (winner) {
        setWinLine(line);
        setFinished(true);
        if (activeMode === 'pvp') {
          setStatusText(`Player ${winner} wins`);
          playSound('win');
        } else if (winner === 'X') {
          setStatusText('You win');
          onResult('win');
          playSound('win');
        } else {
          setStatusText('Bot wins');
          onResult('loss');
          playSound('lose');
        }
        return true;
      }
      if (nextBoard.every((c) => c !== null)) {
        setFinished(true);
        setStatusText('Draw game');
        if (activeMode !== 'pvp') onResult('draw');
        playSound('mismatch');
        return true;
      }
      setTurn(nextTurn);
      if (activeMode === 'pvp') {
        setStatusText(`Player ${nextTurn} turn`);
      } else {
        setStatusText(nextTurn === 'X' ? 'Your turn (X)' : 'Bot thinking...');
      }
      return false;
    },
    [onResult],
  );

  // Bot move effect
  useEffect(() => {
    if (finished || mode === 'pvp' || turn !== 'O') return;
    const id = window.setTimeout(() => {
      const move = pickBotMove(board, mode);
      if (move < 0) return;
      const next = [...board];
      next[move] = 'O';
      setBoard(next);
      playSound('click');
      applyOutcome(next, 'X', mode);
    }, 360);
    return () => window.clearTimeout(id);
  }, [applyOutcome, board, finished, mode, turn]);

  const handleCell = (idx: number) => {
    if (finished || board[idx] !== null) return;
    if (mode !== 'pvp' && turn !== 'X') return;
    const next = [...board];
    next[idx] = turn;
    setBoard(next);
    playSound('click');
    applyOutcome(next, turn === 'X' ? 'O' : 'X', mode);
  };

  return (
    <section className="animate-panel-in">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#f5f7fb] sm:text-4xl">
            Tic-Tac-Toe
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm text-[#8e9ab0]">
            <span>3×3 classic grid</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Record {record.wins}W · {record.losses}L · {record.draws}D
            </span>
          </p>
        </div>

        <div className="inline-flex w-fit items-center gap-1 rounded-lg border border-[#1f2938] bg-[#121721] p-1">
          {(
            [
              { id: 'hard', label: 'Unbeatable Bot' },
              { id: 'easy', label: 'Easy Bot' },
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

      <div className="mx-auto max-w-[460px] rounded-xl border border-[#1f2938] bg-[#121721] p-5 sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-4 border-b border-[#1d2636] pb-4">
          <div className="text-sm font-semibold text-[#f3f6fb]">{statusText}</div>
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

        <div className="grid grid-cols-3 gap-2.5 rounded-xl border border-[#1d2636] bg-[#090c11] p-2.5">
          {board.map((val, idx) => {
            const isWinCell = winLine?.includes(idx);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleCell(idx)}
                aria-label={`Cell ${idx + 1}, ${val ?? 'empty'}`}
                className={`flex aspect-square items-center justify-center rounded-lg border font-display text-5xl font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
                  isWinCell
                    ? 'border-emerald-400/70 bg-emerald-500/18 text-emerald-300'
                    : val === 'X'
                      ? 'border-[#283449] bg-[#161e2c] text-amber-400'
                      : val === 'O'
                        ? 'border-[#283449] bg-[#161e2c] text-sky-400'
                        : 'border-[#1f2938] bg-[#111620] hover:border-[#33435e] hover:bg-[#192130]'
                }`}
              >
                {val}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
