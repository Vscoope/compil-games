import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameRecords, SnakeSpeed } from '../../lib/types';
import { playSound } from '../../lib/sound';

interface SnakeGameProps {
  speed: SnakeSpeed;
  onSpeedChange: (speed: SnakeSpeed) => void;
  wrapWalls: boolean;
  onToggleWrap: () => void;
  record: GameRecords['snake'];
  onGameOver: (speed: SnakeSpeed, score: number) => void;
  muted: boolean;
  onToggleMute: () => void;
}

interface Point {
  x: number;
  y: number;
}

type Status = 'ready' | 'playing' | 'paused' | 'over';

const GRID_SIZE = 20;
const TICK_MS: Record<SnakeSpeed, number> = {
  chill: 155,
  classic: 105,
  turbo: 68,
};

function spawnFood(snake: Point[]): Point {
  const occupied = new Set(snake.map((p) => `${p.x},${p.y}`));
  const free: Point[] = [];
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return { x: 0, y: 0 };
  return free[Math.floor(Math.random() * free.length)];
}

function initialSnake(): Point[] {
  return [
    { x: 10, y: 10 },
    { x: 9, y: 10 },
    { x: 8, y: 10 },
  ];
}

export function SnakeGame({
  speed,
  onSpeedChange,
  wrapWalls,
  onToggleWrap,
  record,
  onGameOver,
  muted,
  onToggleMute,
}: SnakeGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<Status>('ready');
  const [score, setScore] = useState(0);
  const [isNewBest, setIsNewBest] = useState(false);

  const snakeRef = useRef<Point[]>(initialSnake());
  const dirRef = useRef<Point>({ x: 1, y: 0 });
  const nextDirRef = useRef<Point>({ x: 1, y: 0 });
  const foodRef = useRef<Point>(spawnFood(snakeRef.current));
  const scoreRef = useRef(0);
  const statusRef = useRef<Status>('ready');

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const cell = size / GRID_SIZE;

    ctx.fillStyle = '#090c11';
    ctx.fillRect(0, 0, size, size);

    // Subtle grid lines
    ctx.strokeStyle = '#141b27';
    ctx.lineWidth = 1;
    for (let i = 1; i < GRID_SIZE; i++) {
      const pos = Math.round(i * cell) + 0.5;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(size, pos);
      ctx.stroke();
    }

    // Food
    const f = foodRef.current;
    const fx = f.x * cell + cell / 2;
    const fy = f.y * cell + cell / 2;
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(fx, fy, cell * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(fx - cell * 0.08, fy - cell * 0.08, cell * 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Snake segments
    const snake = snakeRef.current;
    for (let i = snake.length - 1; i >= 0; i--) {
      const p = snake[i];
      const pad = i === 0 ? 1.5 : 2.2;
      const w = cell - pad * 2;
      const r = i === 0 ? 6 : 4;
      const x = p.x * cell + pad;
      const y = p.y * cell + pad;

      if (i === 0) {
        ctx.fillStyle = '#34d399';
      } else {
        const fade = Math.max(0.42, 1 - i * 0.025);
        ctx.fillStyle = `rgba(16, 185, 129, ${fade.toFixed(2)})`;
      }

      ctx.beginPath();
      ctx.roundRect(x, y, w, w, r);
      ctx.fill();

      // Subtle eyes on head
      if (i === 0) {
        const d = dirRef.current;
        const cx = p.x * cell + cell / 2;
        const cy = p.y * cell + cell / 2;
        const perpX = -d.y;
        const perpY = d.x;
        ctx.fillStyle = '#090c11';
        ctx.beginPath();
        ctx.arc(
          cx + d.x * cell * 0.16 + perpX * cell * 0.15,
          cy + d.y * cell * 0.16 + perpY * cell * 0.15,
          2,
          0,
          Math.PI * 2,
        );
        ctx.arc(
          cx + d.x * cell * 0.16 - perpX * cell * 0.15,
          cy + d.y * cell * 0.16 - perpY * cell * 0.15,
          2,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
  }, []);

  const resetGame = useCallback(
    (autoStart = false) => {
      const fresh = initialSnake();
      snakeRef.current = fresh;
      dirRef.current = { x: 1, y: 0 };
      nextDirRef.current = { x: 1, y: 0 };
      foodRef.current = spawnFood(fresh);
      scoreRef.current = 0;
      setScore(0);
      setIsNewBest(false);
      setStatus(autoStart ? 'playing' : 'ready');
      draw();
    },
    [draw],
  );

  const steer = useCallback((dx: number, dy: number) => {
    const cur = dirRef.current;
    if (cur.x + dx === 0 && cur.y + dy === 0) return;
    nextDirRef.current = { x: dx, y: dy };
    if (statusRef.current === 'ready') {
      setStatus('playing');
    }
  }, []);

  useEffect(() => {
    draw();
  }, [draw]);

  // Fixed-timestep loop
  useEffect(() => {
    if (status !== 'playing') return;
    const stepMs = TICK_MS[speed];
    let lastTime = performance.now();
    let acc = 0;
    let rafId = 0;

    const tick = () => {
      const snake = snakeRef.current;
      dirRef.current = nextDirRef.current;
      const head = snake[0];
      let nx = head.x + dirRef.current.x;
      let ny = head.y + dirRef.current.y;

      if (wrapWalls) {
        nx = (nx + GRID_SIZE) % GRID_SIZE;
        ny = (ny + GRID_SIZE) % GRID_SIZE;
      } else if (nx < 0 || ny < 0 || nx >= GRID_SIZE || ny >= GRID_SIZE) {
        const finalScore = scoreRef.current;
        if (finalScore > record.highScore[speed]) setIsNewBest(true);
        setStatus('over');
        onGameOver(speed, finalScore);
        playSound('lose');
        return;
      }

      const willEat = nx === foodRef.current.x && ny === foodRef.current.y;
      const bodyToCheck = willEat ? snake : snake.slice(0, snake.length - 1);
      if (bodyToCheck.some((p) => p.x === nx && p.y === ny)) {
        const finalScore = scoreRef.current;
        if (finalScore > record.highScore[speed]) setIsNewBest(true);
        setStatus('over');
        onGameOver(speed, finalScore);
        playSound('lose');
        return;
      }

      const nextSnake = [{ x: nx, y: ny }, ...snake];
      if (willEat) {
        scoreRef.current += 10;
        setScore(scoreRef.current);
        foodRef.current = spawnFood(nextSnake);
        playSound('merge');
      } else {
        nextSnake.pop();
      }

      snakeRef.current = nextSnake;
      draw();
    };

    const loop = (now: number) => {
      if (statusRef.current !== 'playing') return;
      acc += now - lastTime;
      lastTime = now;
      if (acc >= stepMs) {
        acc = Math.min(acc - stepMs, stepMs);
        tick();
      }
      if (statusRef.current === 'playing') {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [draw, onGameOver, record.highScore, speed, status, wrapWalls]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          e.preventDefault();
          steer(0, -1);
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          e.preventDefault();
          steer(0, 1);
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          e.preventDefault();
          steer(-1, 0);
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          e.preventDefault();
          steer(1, 0);
          break;
        case ' ':
        case 'p':
        case 'P':
          e.preventDefault();
          if (statusRef.current === 'playing') setStatus('paused');
          else if (statusRef.current === 'paused') setStatus('playing');
          else if (statusRef.current === 'ready') setStatus('playing');
          else if (statusRef.current === 'over') resetGame(true);
          break;
        case 'r':
        case 'R':
          e.preventDefault();
          resetGame(false);
          playSound('click');
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [resetGame, steer]);

  const highScore = record.highScore[speed];

  return (
    <section className="animate-panel-in">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#f5f7fb] sm:text-4xl">
            Snake
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm text-[#8e9ab0]">
            <span>20×20 grid</span>
            <span aria-hidden="true">·</span>
            <span>{wrapWalls ? 'Wrap edges on' : 'Solid walls'}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Best ({speed}) {highScore > 0 ? highScore : '—'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-lg border border-[#1f2938] bg-[#121721] p-1">
            {(['chill', 'classic', 'turbo'] as SnakeSpeed[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  onSpeedChange(s);
                  resetGame(false);
                  playSound('click');
                }}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  speed === s
                    ? 'bg-[#222c3e] text-amber-400'
                    : 'text-[#8e9ab0] hover:text-[#e6ecf5]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              onToggleWrap();
              playSound('click');
            }}
            className={`whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
              wrapWalls
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-[#1f2938] bg-[#121721] text-[#9aa6bc] hover:text-[#e6ecf5]'
            }`}
          >
            Wrap {wrapWalls ? 'On' : 'Off'}
          </button>
        </div>
      </div>

      <div className="mx-auto max-w-[540px] rounded-xl border border-[#1f2938] bg-[#121721] p-4 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-[#1d2636] pb-4">
          <div className="flex items-center gap-6">
            <div>
              <div className="text-xs text-[#7d8aa1]">Score</div>
              <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-amber-400">
                {score}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#7d8aa1]">Best</div>
              <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-[#f3f6fb]">
                {Math.max(score, highScore)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(status === 'playing' || status === 'paused') && (
              <button
                type="button"
                onClick={() => setStatus((s) => (s === 'playing' ? 'paused' : 'playing'))}
                className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#243044] bg-[#0d1118] px-3 text-xs font-medium text-[#cbd5e1] hover:border-[#374761] hover:text-white"
              >
                {status === 'playing' ? (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    <span>Resume</span>
                  </>
                )}
              </button>
            )}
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
                resetGame(true);
                playSound('click');
              }}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-[#0b0e14] hover:bg-amber-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{status === 'ready' ? 'Start' : 'Restart'}</span>
            </button>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-xl border border-[#1d2636] bg-[#090c11]">
          <canvas
            ref={canvasRef}
            width={480}
            height={480}
            className="block aspect-square w-full"
            aria-label="Snake game board"
          />

          {status === 'ready' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#090c11]/72 p-6 text-center backdrop-blur-[2px]">
              <p className="font-display text-2xl font-semibold text-[#f5f7fb]">Ready to play</p>
              <p className="mt-1.5 text-sm text-[#9aa6bc]">
                Press any arrow key, WASD, or Space to launch.
              </p>
              <button
                type="button"
                onClick={() => setStatus('playing')}
                className="mt-4 whitespace-nowrap rounded-lg bg-amber-500 px-5 py-2 text-xs font-semibold text-[#0b0e14] hover:bg-amber-400"
              >
                Start Game
              </button>
            </div>
          )}

          {status === 'paused' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#090c11]/80 p-6 text-center backdrop-blur-[2px]">
              <p className="font-display text-2xl font-semibold text-[#f5f7fb]">Paused</p>
              <button
                type="button"
                onClick={() => setStatus('playing')}
                className="mt-4 whitespace-nowrap rounded-lg bg-amber-500 px-5 py-2 text-xs font-semibold text-[#0b0e14] hover:bg-amber-400"
              >
                Resume
              </button>
            </div>
          )}

          {status === 'over' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#090c11]/86 p-6 text-center backdrop-blur-sm">
              <p className="font-display text-3xl font-semibold text-[#f5f7fb]">Game over</p>
              <p className="mt-2 text-sm text-[#cbd5e1]">
                Score <span className="font-mono font-semibold text-amber-400">{score}</span>
                {isNewBest ? ' — new high score' : ''}
              </p>
              <button
                type="button"
                onClick={() => resetGame(true)}
                className="mt-5 whitespace-nowrap rounded-lg bg-amber-500 px-5 py-2.5 text-xs font-semibold text-[#0b0e14] hover:bg-amber-400"
              >
                Play Again
              </button>
            </div>
          )}
        </div>

        {/* Touch D-Pad */}
        <div className="mt-5 flex flex-col items-center gap-2 sm:hidden">
          <button
            type="button"
            onClick={() => steer(0, -1)}
            aria-label="Steer up"
            className="flex h-11 w-14 items-center justify-center rounded-lg border border-[#253042] bg-[#171f2d] text-[#e6ecf5] active:bg-[#232e42]"
          >
            <ArrowUp className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => steer(-1, 0)}
              aria-label="Steer left"
              className="flex h-11 w-14 items-center justify-center rounded-lg border border-[#253042] bg-[#171f2d] text-[#e6ecf5] active:bg-[#232e42]"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => steer(0, 1)}
              aria-label="Steer down"
              className="flex h-11 w-14 items-center justify-center rounded-lg border border-[#253042] bg-[#171f2d] text-[#e6ecf5] active:bg-[#232e42]"
            >
              <ArrowDown className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => steer(1, 0)}
              aria-label="Steer right"
              className="flex h-11 w-14 items-center justify-center rounded-lg border border-[#253042] bg-[#171f2d] text-[#e6ecf5] active:bg-[#232e42]"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        <p className="mt-4 border-t border-[#1d2636] pt-3 text-center text-xs text-[#7d8aa1]">
          Arrow keys or WASD to steer · Space to pause · R to reset
        </p>
      </div>
    </section>
  );
}
