import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Volume2, VolumeX, Zap } from 'lucide-react';
import type { GameRecords } from '../../lib/types';
import { playSound } from '../../lib/sound';

interface ReactionGameProps {
  record: GameRecords['reaction'];
  onResult: (ms: number, sessionAverageMs: number | null) => void;
  muted: boolean;
  onToggleMute: () => void;
}

type Stage = 'idle' | 'waiting' | 'ready' | 'early' | 'result';

const ROUND_TARGET = 5;

export function ReactionGame({ record, onResult, muted, onToggleMute }: ReactionGameProps) {
  const [stage, setStage] = useState<Stage>('idle');
  const [lastMs, setLastMs] = useState<number | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  const [isNewBest, setIsNewBest] = useState(false);

  const timerRef = useRef<number | null>(null);
  const readyAtRef = useRef<number>(0);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => clearTimer, []);

  const startRound = useCallback(() => {
    clearTimer();
    setIsNewBest(false);
    setStage('waiting');
    const delay = 1800 + Math.random() * 2900;
    timerRef.current = window.setTimeout(() => {
      readyAtRef.current = performance.now();
      setStage('ready');
      playSound('signal');
      timerRef.current = null;
    }, delay);
  }, []);

  const handlePadPress = () => {
    if (stage === 'idle' || stage === 'early' || stage === 'result') {
      if (history.length >= ROUND_TARGET && stage === 'result') {
        setHistory([]);
      }
      startRound();
      return;
    }

    if (stage === 'waiting') {
      clearTimer();
      setStage('early');
      playSound('early');
      return;
    }

    if (stage === 'ready') {
      const ms = Math.max(1, Math.round(performance.now() - readyAtRef.current));
      setLastMs(ms);
      const nextHistory = [...history, ms].slice(-ROUND_TARGET);
      setHistory(nextHistory);
      const avg =
        nextHistory.length === ROUND_TARGET
          ? Math.round(nextHistory.reduce((a, b) => a + b, 0) / nextHistory.length)
          : null;

      if (record.bestMs === null || ms < record.bestMs) {
        setIsNewBest(true);
      }
      setStage('result');
      onResult(ms, avg);
      playSound('click');
    }
  };

  const resetSession = () => {
    clearTimer();
    setStage('idle');
    setLastMs(null);
    setHistory([]);
    setIsNewBest(false);
  };

  const currentAverage =
    history.length > 0 ? Math.round(history.reduce((a, b) => a + b, 0) / history.length) : null;

  let padClasses = 'border-[#253042] bg-[#161e2c] hover:bg-[#1b2536] text-[#f3f6fb]';
  let headline = 'Click to start';
  let subline = 'Wait until the panel turns emerald, then click as fast as you can.';

  if (stage === 'waiting') {
    padClasses = 'border-amber-500/50 bg-amber-500/15 text-amber-100';
    headline = 'Wait for green...';
    subline = 'Do not click yet.';
  } else if (stage === 'ready') {
    padClasses = 'border-emerald-300 bg-emerald-500 text-[#07140f]';
    headline = 'Click now';
    subline = 'Hit the panel immediately.';
  } else if (stage === 'early') {
    padClasses = 'border-rose-500/50 bg-rose-500/15 text-rose-100';
    headline = 'Too early';
    subline = 'Click again to retry this round.';
  } else if (stage === 'result' && lastMs !== null) {
    padClasses = 'border-[#2c3950] bg-[#161e2c] hover:bg-[#1b2536] text-[#f3f6fb]';
    headline = `${lastMs} ms`;
    subline =
      history.length >= ROUND_TARGET
        ? `5-round average: ${currentAverage} ms. Click to start a new set.`
        : `${isNewBest ? 'New personal best. ' : ''}Click for round ${history.length + 1} of ${ROUND_TARGET}.`;
  }

  return (
    <section className="animate-panel-in">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#f5f7fb] sm:text-4xl">
            Reaction Test
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm text-[#8e9ab0]">
            <span>5-round visual reflex benchmark</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Best {record.bestMs !== null ? `${record.bestMs} ms` : '—'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Best 5-round avg {record.bestAverageMs !== null ? `${record.bestAverageMs} ms` : '—'}
            </span>
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-[700px] rounded-xl border border-[#1f2938] bg-[#121721] p-4 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-[#1d2636] pb-4">
          <div className="flex items-center gap-6">
            <div>
              <div className="text-xs text-[#7d8aa1]">Round</div>
              <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-amber-400">
                {history.length}/{ROUND_TARGET}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#7d8aa1]">Session avg</div>
              <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-[#f3f6fb]">
                {currentAverage !== null ? `${currentAverage} ms` : '—'}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#7d8aa1]">All-time best</div>
              <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-[#cbd5e1]">
                {record.bestMs !== null ? `${record.bestMs} ms` : '—'}
              </div>
            </div>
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
              onClick={resetSession}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#243044] bg-[#0d1118] px-3 py-2 text-xs font-medium text-[#cbd5e1] hover:border-[#374761] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Set</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          onPointerDown={(e) => {
            if (e.button === 0 || e.pointerType === 'touch') {
              handlePadPress();
            }
          }}
          className={`flex min-h-[300px] w-full select-none flex-col items-center justify-center rounded-xl border p-8 text-center transition-colors duration-75 focus-visible:outline-2 focus-visible:outline-offset-2 sm:min-h-[340px] ${padClasses}`}
        >
          <Zap
            className={`mb-4 h-9 w-9 ${stage === 'ready' ? 'text-[#07140f]' : stage === 'waiting' ? 'text-amber-400' : stage === 'early' ? 'text-rose-400' : 'text-amber-400'}`}
            strokeWidth={1.75}
          />
          <span className="font-display text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
            {headline}
          </span>
          <span
            className={`mt-3 max-w-sm text-sm ${stage === 'ready' ? 'text-[#0b261b]' : 'opacity-80'}`}
          >
            {subline}
          </span>
        </button>

        {/* Attempt Strip */}
        <div className="mt-5 grid grid-cols-5 gap-2 border-t border-[#1d2636] pt-4">
          {Array.from({ length: ROUND_TARGET }).map((_, idx) => {
            const val = history[idx];
            return (
              <div
                key={idx}
                className="rounded-lg border border-[#1d2636] bg-[#0d1118] px-2 py-2.5 text-center"
              >
                <div className="text-[11px] text-[#6d7990]">Try {idx + 1}</div>
                <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#e6ecf5]">
                  {val !== undefined ? `${val} ms` : '—'}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
