import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Anchor,
  CheckCircle2,
  Compass,
  Cpu,
  Diamond,
  Feather,
  Flame,
  Hexagon,
  KeyRound,
  Moon,
  Mountain,
  Music2,
  RotateCcw,
  Sun,
  Volume2,
  VolumeX,
  type LucideIcon,
} from 'lucide-react';
import type { GameRecords, MemorySize } from '../../lib/types';
import { formatSeconds } from '../../lib/storage';
import { playSound } from '../../lib/sound';

interface MemoryGameProps {
  size: MemorySize;
  onSizeChange: (size: MemorySize) => void;
  record: GameRecords['memory'];
  onWin: (size: MemorySize, moves: number, seconds: number) => void;
  muted: boolean;
  onToggleMute: () => void;
}

interface CardItem {
  id: number;
  pairId: number;
  iconKey: string;
  matched: boolean;
}

const ICONS: { key: string; Icon: LucideIcon }[] = [
  { key: 'anchor', Icon: Anchor },
  { key: 'compass', Icon: Compass },
  { key: 'cpu', Icon: Cpu },
  { key: 'diamond', Icon: Diamond },
  { key: 'feather', Icon: Feather },
  { key: 'flame', Icon: Flame },
  { key: 'hexagon', Icon: Hexagon },
  { key: 'key', Icon: KeyRound },
  { key: 'moon', Icon: Moon },
  { key: 'mountain', Icon: Mountain },
  { key: 'music', Icon: Music2 },
  { key: 'sun', Icon: Sun },
];

const ICON_MAP = Object.fromEntries(ICONS.map((item) => [item.key, item.Icon]));

function buildDeck(size: MemorySize): CardItem[] {
  const pairCount = size === '4x4' ? 8 : 12;
  const chosen = ICONS.slice(0, pairCount);
  const deck: CardItem[] = [];
  let id = 0;
  for (let p = 0; p < chosen.length; p++) {
    deck.push({ id: id++, pairId: p, iconKey: chosen[p].key, matched: false });
    deck.push({ id: id++, pairId: p, iconKey: chosen[p].key, matched: false });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function MemoryGame({
  size,
  onSizeChange,
  record,
  onWin,
  muted,
  onToggleMute,
}: MemoryGameProps) {
  const [cards, setCards] = useState<CardItem[]>(() => buildDeck(size));
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [started, setStarted] = useState(false);
  const [won, setWon] = useState(false);
  const [isNewBest, setIsNewBest] = useState(false);

  const lockedRef = useRef(false);
  const startTimeRef = useRef<number | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const resetGame = useCallback((targetSize: MemorySize) => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    lockedRef.current = false;
    setCards(buildDeck(targetSize));
    setFlipped([]);
    setMoves(0);
    setElapsed(0);
    setStarted(false);
    setWon(false);
    setIsNewBest(false);
    startTimeRef.current = null;
  }, []);

  useEffect(() => {
    resetGame(size);
  }, [size, resetGame]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (!started || won) return;
    if (startTimeRef.current === null) startTimeRef.current = Date.now();
    const id = window.setInterval(() => {
      if (startTimeRef.current !== null) {
        setElapsed(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [started, won]);

  const handleCardClick = (index: number) => {
    if (lockedRef.current || won) return;
    const card = cards[index];
    if (card.matched || flipped.includes(index)) return;

    if (!started) {
      setStarted(true);
      startTimeRef.current = Date.now();
    }

    const nextFlipped = [...flipped, index];
    setFlipped(nextFlipped);
    playSound('click');

    if (nextFlipped.length < 2) return;

    const [aIdx, bIdx] = nextFlipped;
    const a = cards[aIdx];
    const b = cards[bIdx];
    const nextMoves = moves + 1;
    setMoves(nextMoves);

    if (a.pairId === b.pairId) {
      const nextCards = cards.map((c, idx) =>
        idx === aIdx || idx === bIdx ? { ...c, matched: true } : c,
      );
      setCards(nextCards);
      setFlipped([]);

      const allMatched = nextCards.every((c) => c.matched);
      if (allMatched) {
        const finalSecs =
          startTimeRef.current !== null ? Math.floor((Date.now() - startTimeRef.current) / 1000) : 0;
        setElapsed(finalSecs);
        setWon(true);
        const prevBest = record[size].bestMoves;
        if (prevBest === null || nextMoves < prevBest) setIsNewBest(true);
        onWin(size, nextMoves, finalSecs);
        playSound('win');
      } else {
        playSound('match');
      }
    } else {
      lockedRef.current = true;
      playSound('mismatch');
      timeoutRef.current = window.setTimeout(() => {
        setFlipped([]);
        lockedRef.current = false;
        timeoutRef.current = null;
      }, 650);
    }
  };

  const matchedPairs = cards.filter((c) => c.matched).length / 2;
  const totalPairs = cards.length / 2;
  const activeRecord = record[size];

  return (
    <section className="animate-panel-in">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#f5f7fb] sm:text-4xl">
            Memory Match
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm text-[#8e9ab0]">
            <span>{size} grid</span>
            <span aria-hidden="true">·</span>
            <span>{totalPairs} pairs</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Best moves {activeRecord.bestMoves ?? '—'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Best time {formatSeconds(activeRecord.bestSeconds)}
            </span>
          </p>
        </div>

        <div className="inline-flex w-fit items-center gap-1 rounded-lg border border-[#1f2938] bg-[#121721] p-1">
          {(['4x4', '6x4'] as MemorySize[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                onSizeChange(s);
                playSound('click');
              }}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                size === s
                  ? 'bg-[#222c3e] text-amber-400'
                  : 'text-[#8e9ab0] hover:text-[#e6ecf5]'
              }`}
            >
              {s === '4x4' ? '4×4 (8 pairs)' : '6×4 (12 pairs)'}
            </button>
          ))}
        </div>
      </div>

      <div
        className={`mx-auto rounded-xl border border-[#1f2938] bg-[#121721] p-4 sm:p-6 ${
          size === '6x4' ? 'max-w-[700px]' : 'max-w-[540px]'
        }`}
      >
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-[#1d2636] pb-4">
          <div className="flex items-center gap-6">
            <div>
              <div className="text-xs text-[#7d8aa1]">Pairs</div>
              <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-amber-400">
                {matchedPairs}/{totalPairs}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#7d8aa1]">Moves</div>
              <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-[#f3f6fb]">
                {moves}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#7d8aa1]">Time</div>
              <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-[#cbd5e1]">
                {formatSeconds(elapsed)}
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
              onClick={() => {
                resetGame(size);
                playSound('click');
              }}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-[#0b0e14] hover:bg-amber-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Shuffle</span>
            </button>
          </div>
        </div>

        {won && (
          <div
            role="status"
            className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-emerald-200"
          >
            <div className="flex items-center gap-2 text-sm font-medium">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <span>
                Cleared in {moves} moves and {formatSeconds(elapsed)}
                {isNewBest ? ' — new best moves' : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={() => resetGame(size)}
              className="whitespace-nowrap rounded-md bg-[#0b0e14]/70 px-3 py-1.5 text-xs font-semibold text-[#f3f6fb] hover:bg-[#0b0e14]"
            >
              Play Again
            </button>
          </div>
        )}

        <div
          className={`grid gap-2.5 sm:gap-3 ${
            size === '4x4' ? 'grid-cols-4' : 'grid-cols-4 sm:grid-cols-6'
          }`}
        >
          {cards.map((card, index) => {
            const isOpen = card.matched || flipped.includes(index);
            const Icon = ICON_MAP[card.iconKey];
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => handleCardClick(index)}
                aria-label={
                  card.matched
                    ? `Matched ${card.iconKey} card`
                    : isOpen
                      ? `${card.iconKey} card`
                      : `Hidden card ${index + 1}`
                }
                className={`flex aspect-square items-center justify-center rounded-xl border transition-[background-color,border-color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 ${
                  card.matched
                    ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
                    : isOpen
                      ? 'animate-tile-pop border-amber-500/60 bg-[#202a3c] text-amber-300'
                      : 'border-[#253042] bg-[#181f2c] text-transparent hover:border-[#374761] hover:bg-[#202a3b] active:scale-[0.96]'
                }`}
              >
                {isOpen && Icon ? (
                  <Icon className="h-7 w-7 sm:h-8 sm:w-8" strokeWidth={1.75} />
                ) : (
                  <span className="h-2 w-2 rounded-[2px] bg-[#2c384e]" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
