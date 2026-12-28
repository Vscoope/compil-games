import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { GameRecords } from '../../lib/types';
import { playSound } from '../../lib/sound';

interface SimonGameProps {
  record: GameRecords['simon'];
  onRoundEnd: (levelReached: number) => void;
  muted: boolean;
  onToggleMute: () => void;
}

type Phase = 'idle' | 'showing' | 'input' | 'over';

const PADS = [
  {
    id: 0,
    label: 'Emerald',
    idle: 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300',
    lit: 'bg-emerald-400 border-emerald-100 text-[#07140f] scale-[0.98]',
    sound: 'simon0' as const,
  },
  {
    id: 1,
    label: 'Amber',
    idle: 'bg-amber-500/20 border-amber-500/40 text-amber-300',
    lit: 'bg-amber-400 border-amber-100 text-[#0b0e14] scale-[0.98]',
    sound: 'simon1' as const,
  },
  {
    id: 2,
    label: 'Sky',
    idle: 'bg-sky-500/20 border-sky-500/40 text-sky-300',
    lit: 'bg-sky-400 border-sky-100 text-[#07131e] scale-[0.98]',
    sound: 'simon2' as const,
  },
  {
    id: 3,
    label: 'Rose',
    idle: 'bg-rose-500/20 border-rose-500/40 text-rose-300',
    lit: 'bg-rose-400 border-rose-100 text-[#1b080b] scale-[0.98]',
    sound: 'simon3' as const,
  },
];

export function SimonGame({ record, onRoundEnd, muted, onToggleMute }: SimonGameProps) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [sequence, setSequence] = useState<number[]>([]);
  const [userIndex, setUserIndex] = useState(0);
  const [activePad, setActivePad] = useState<number | null>(null);
  const [levelReached, setLevelReached] = useState(0);

  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  useEffect(() => clearTimers, []);

  const playSequence = useCallback((seq: number[]) => {
    clearTimers();
    setPhase('showing');
    setUserIndex(0);
    const stepDelay = Math.max(330, 580 - seq.length * 16);
    const litMs = Math.max(190, stepDelay - 140);

    seq.forEach((padId, i) => {
      const start = window.setTimeout(() => {
        setActivePad(padId);
        playSound(PADS[padId].sound);
      }, 320 + i * stepDelay);
      const end = window.setTimeout(() => {
        setActivePad(null);
      }, 320 + i * stepDelay + litMs);
      timersRef.current.push(start, end);
    });

    const done = window.setTimeout(
      () => {
        setPhase('input');
      },
      320 + seq.length * stepDelay + 60,
    );
    timersRef.current.push(done);
  }, []);

  const startGame = () => {
    const first = [Math.floor(Math.random() * 4)];
    setSequence(first);
    setLevelReached(0);
    playSequence(first);
  };

  const handlePadClick = (padId: number) => {
    if (phase !== 'input') return;

    setActivePad(padId);
    playSound(PADS[padId].sound);
    const offTimer = window.setTimeout(() => setActivePad(null), 160);
    timersRef.current.push(offTimer);

    if (padId !== sequence[userIndex]) {
      clearTimers();
      setPhase('over');
      onRoundEnd(levelReached);
      playSound('lose');
      return;
    }

    const nextIdx = userIndex + 1;
    if (nextIdx === sequence.length) {
      const cleared = sequence.length;
      setLevelReached(cleared);
      const nextSeq = [...sequence, Math.floor(Math.random() * 4)];
      setSequence(nextSeq);
      const delay = window.setTimeout(() => playSequence(nextSeq), 420);
      timersRef.current.push(delay);
    } else {
      setUserIndex(nextIdx);
    }
  };

  return (
    <section className="animate-panel-in">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#f5f7fb] sm:text-4xl">
            Simon Says
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm text-[#8e9ab0]">
            <span>Repeat the light and tone sequence</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Best level {record.bestLevel > 0 ? record.bestLevel : '—'}
            </span>
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-[480px] rounded-xl border border-[#1f2938] bg-[#121721] p-5 sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-4 border-b border-[#1d2636] pb-4">
          <div className="flex items-center gap-6">
            <div>
              <div className="text-xs text-[#7d8aa1]">Level</div>
              <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-amber-400">
                {sequence.length || 0}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#7d8aa1]">Best</div>
              <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-[#f3f6fb]">
                {Math.max(record.bestLevel, levelReached)}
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
              onClick={startGame}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-[#0b0e14] hover:bg-amber-400"
            >
              {phase === 'idle' ? (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>Start</span>
                </>
              ) : (
                <>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Restart</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="mb-4 text-center text-sm font-medium text-[#cbd5e1]">
          {phase === 'idle' && 'Press Start to watch the first sequence.'}
          {phase === 'showing' && 'Watch carefully...'}
          {phase === 'input' && `Repeat (${userIndex}/${sequence.length})`}
          {phase === 'over' && `Wrong pad — you cleared ${levelReached} ${levelReached === 1 ? 'level' : 'levels'}.`}
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#1d2636] bg-[#090c11] p-3">
          {PADS.map((pad) => {
            const lit = activePad === pad.id;
            return (
              <button
                key={pad.id}
                type="button"
                disabled={phase !== 'input'}
                onClick={() => handlePadClick(pad.id)}
                className={`flex aspect-square items-center justify-center rounded-xl border font-display text-lg font-semibold transition-[background-color,border-color,transform] duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default ${
                  lit ? pad.lit : `${pad.idle} ${phase === 'input' ? 'hover:brightness-125' : ''}`
                }`}
              >
                {pad.label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
