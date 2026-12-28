import { useMemo, useRef, useState } from 'react';
import { Bomb, Gem, Shuffle } from 'lucide-react';
import { formatMoney, formatSignedMoney } from '../../lib/storage';
import { playSound } from '../../lib/sound';
import { fairRandomInt } from '../../lib/fairRng';
import { provablyFairShuffle } from '../../lib/provablyFair';
import { OriginalsShell, useProvablyFair } from './OriginalsShell';

interface MinesOriginalGameProps {
  balance: number;
  onSettle: (game: string, wager: number, delta: number, note: string) => void;
  onResetBankroll: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

const TOTAL_TILES = 25;

/**
 * Exact Stake Mines multiplier formula with 1% house edge:
 * 0.99 * C(25, k) / C(25 - m, k)
 */
function minesMultiplier(mines: number, gemsRevealed: number): number {
  if (gemsRevealed <= 0) return 1;
  let num = 1;
  let den = 1;
  for (let i = 0; i < gemsRevealed; i++) {
    num *= TOTAL_TILES - i;
    den *= TOTAL_TILES - mines - i;
  }
  return Math.max(1.01, Math.floor((0.99 * (num / den)) * 100) / 100);
}

export function MinesOriginalGame({
  balance,
  onSettle,
  onResetBankroll,
  muted,
  onToggleMute,
}: MinesOriginalGameProps) {
  const { pfState, consumeNonce, rotateSeeds } = useProvablyFair();

  const [betInput, setBetInput] = useState('100');
  const [mineCount, setMineCount] = useState(3);
  const [active, setActive] = useState(false);
  const [activeBet, setActiveBet] = useState(0);
  const [mineSet, setMineSet] = useState<Set<number>>(new Set());
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [boomTile, setBoomTile] = useState<number | null>(null);
  const [roundResult, setRoundResult] = useState<{ won: boolean; mult: number; delta: number } | null>(null);
  const startingRef = useRef(false);

  const betAmount = Math.max(1, Math.min(25000, Math.round(Number(betInput) || 100)));
  const gemsFound = active ? revealed.size : 0;
  const currentMult = useMemo(() => minesMultiplier(mineCount, gemsFound), [mineCount, gemsFound]);
  const nextMult = useMemo(() => minesMultiplier(mineCount, gemsFound + 1), [mineCount, gemsFound]);
  const currentPayout = Math.round(activeBet * currentMult);

  const startGame = async () => {
    if (active || startingRef.current || betAmount > balance) return;
    startingRef.current = true;
    try {
      const { serverSeed, clientSeed, nonce } = consumeNonce();
      const indices = Array.from({ length: TOTAL_TILES }, (_, i) => i);
      const shuffled = await provablyFairShuffle(indices, serverSeed, clientSeed, nonce);
      const mines = new Set(shuffled.slice(0, mineCount));

      setMineSet(mines);
      setRevealed(new Set());
      setBoomTile(null);
      setRoundResult(null);
      setActiveBet(betAmount);
      setActive(true);
      playSound('chip');
    } finally {
      startingRef.current = false;
    }
  };

  const cashOut = () => {
    if (!active || revealed.size === 0) return;
    const payout = Math.round(activeBet * currentMult);
    const delta = payout - activeBet;
    setActive(false);
    setRoundResult({ won: true, mult: currentMult, delta });
    onSettle('Mines', activeBet, delta, `${revealed.size} gems · ${currentMult.toFixed(2)}×`);
    playSound(currentMult >= 5 ? 'jackpot' : 'cashout');
  };

  const revealTile = (idx: number) => {
    if (!active || revealed.has(idx)) return;
    if (mineSet.has(idx)) {
      setBoomTile(idx);
      setActive(false);
      setRoundResult({ won: false, mult: 0, delta: -activeBet });
      onSettle('Mines', activeBet, -activeBet, `Hit mine (${mineCount} mines)`);
      playSound('lose');
      return;
    }

    const next = new Set(revealed);
    next.add(idx);
    setRevealed(next);
    playSound('reveal');

    // Auto cashout if every safe tile is cleared!
    if (next.size >= TOTAL_TILES - mineCount) {
      const winMult = minesMultiplier(mineCount, next.size);
      const payout = Math.round(activeBet * winMult);
      const delta = payout - activeBet;
      setActive(false);
      setRoundResult({ won: true, mult: winMult, delta });
      onSettle('Mines', activeBet, delta, `Cleared all ${next.size} gems · ${winMult.toFixed(2)}×`);
      playSound('jackpot');
    }
  };

  const pickRandomTile = () => {
    if (!active) return;
    const hidden = Array.from({ length: TOTAL_TILES }, (_, i) => i).filter((i) => !revealed.has(i));
    if (hidden.length === 0) return;
    const idx = hidden[fairRandomInt(hidden.length)];
    revealTile(idx);
  };

  const setScaled = (factor: number) => {
    const next = Math.max(10, Math.min(balance > 0 ? balance : 25000, Math.round(betAmount * factor)));
    setBetInput(String(next));
    playSound('chip');
  };

  const shownBalance = active ? Math.max(0, balance - activeBet) : balance;

  const sidebar = (
    <>
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-medium text-[#9ca3af]">Bet Amount</span>
          <span className="font-mono tabular-nums text-[#9ca3af]">{formatMoney(shownBalance)}</span>
        </div>
        <div className="flex items-stretch overflow-hidden rounded bg-[#090b0e] ring-1 ring-[#262b36]">
          <input
            type="number"
            min={10}
            max={25000}
            step={10}
            disabled={active}
            value={betInput}
            onChange={(e) => setBetInput(e.target.value)}
            className="w-full bg-transparent px-3 py-2 font-mono text-sm font-semibold tabular-nums text-white focus:outline-none disabled:opacity-60"
          />
          <button
            type="button"
            disabled={active}
            onClick={() => setScaled(0.5)}
            className="border-l border-[#262b36] bg-[#15181e] px-3 text-xs font-semibold text-[#e2e5ea] hover:bg-[#262b36] disabled:opacity-40"
          >
            ½
          </button>
          <button
            type="button"
            disabled={active}
            onClick={() => setScaled(2)}
            className="border-l border-[#262b36] bg-[#15181e] px-3 text-xs font-semibold text-[#e2e5ea] hover:bg-[#262b36] disabled:opacity-40"
          >
            2×
          </button>
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-medium text-[#9ca3af]">Mines</span>
          <span className="font-mono tabular-nums text-white">{mineCount}</span>
        </div>
        <select
          disabled={active}
          value={mineCount}
          onChange={(e) => setMineCount(Number(e.target.value))}
          className="w-full rounded border border-[#262b36] bg-[#090b0e] px-3 py-2 text-sm font-semibold text-white focus:outline-none disabled:opacity-60"
        >
          {Array.from({ length: 24 }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n} {n === 1 ? 'Mine' : 'Mines'}
            </option>
          ))}
        </select>
      </div>

      {active && (
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded bg-[#090b0e] p-2.5">
            <div className="text-[11px] text-[#6b7280]">Gems</div>
            <div className="font-mono text-sm font-bold tabular-nums text-white">
              {revealed.size} / {TOTAL_TILES - mineCount}
            </div>
          </div>
          <div className="rounded bg-[#090b0e] p-2.5">
            <div className="text-[11px] text-[#6b7280]">Next Mult</div>
            <div className="font-mono text-sm font-bold tabular-nums text-[#34d399]">
              {nextMult.toFixed(2)}×
            </div>
          </div>
        </div>
      )}

      {!active && balance < betAmount ? (
        <button
          type="button"
          onClick={onResetBankroll}
          className="w-full rounded bg-[#2563eb] py-3.5 text-sm font-bold text-[#ffffff] hover:bg-[#3b82f6]"
        >
          New Life ($10,000)
        </button>
      ) : active ? (
        <>
          <button
            type="button"
            disabled={revealed.size === 0}
            onClick={cashOut}
            className="w-full rounded bg-[#2563eb] py-3.5 text-sm font-bold text-[#ffffff] hover:bg-[#3b82f6] disabled:opacity-45"
          >
            Cashout {revealed.size > 0 ? `${formatMoney(currentPayout)} (${currentMult.toFixed(2)}×)` : ''}
          </button>
          <button
            type="button"
            onClick={pickRandomTile}
            className="flex w-full items-center justify-center gap-2 rounded border border-[#262b36] bg-[#0e1014] py-2.5 text-xs font-semibold text-white hover:bg-[#262b36]"
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span>Pick Random Tile</span>
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={startGame}
          className="w-full rounded bg-[#2563eb] py-3.5 text-sm font-bold text-[#ffffff] hover:bg-[#3b82f6]"
        >
          Bet
        </button>
      )}

      {roundResult && !active && (
        <div className="mt-auto rounded bg-[#090b0e] p-3 text-xs">
          <div className="flex justify-between">
            <span className="text-[#6b7280]">Last Result</span>
            <span className={`font-mono font-bold tabular-nums ${roundResult.won ? 'text-[#34d399]' : 'text-[#ed4163]'}`}>
              {roundResult.won ? `${roundResult.mult.toFixed(2)}×` : 'Busted'}
            </span>
          </div>
          <div className="mt-1 flex justify-between">
            <span className="text-[#6b7280]">Profit</span>
            <span className={`font-mono font-bold tabular-nums ${roundResult.delta >= 0 ? 'text-[#34d399]' : 'text-[#ed4163]'}`}>
              {formatSignedMoney(roundResult.delta)}
            </span>
          </div>
        </div>
      )}
    </>
  );

  return (
    <OriginalsShell
      title="Mines"
      subtitle="5×5 grid · 99% RTP · HMAC-SHA256 fair"
      sidebar={sidebar}
      pfState={pfState}
      onRotateSeeds={rotateSeeds}
      muted={muted}
      onToggleMute={onToggleMute}
    >
      <div className="relative w-full max-w-[440px]">
        <div className="grid grid-cols-5 gap-2.5 sm:gap-3">
          {Array.from({ length: TOTAL_TILES }, (_, i) => {
            const isRevealed = revealed.has(i);
            const isMine = mineSet.has(i);
            const showEnd = !active && roundResult !== null;
            const isBoom = boomTile === i;

            return (
              <button
                key={i}
                type="button"
                disabled={!active || isRevealed}
                onClick={() => revealTile(i)}
                className={`flex aspect-square items-center justify-center rounded-lg border-b-4 transition-all duration-150 ${
                  isBoom
                    ? 'border-[#8f0a25] bg-[#e9113c]/25 text-[#ff5a7a]'
                    : isRevealed
                      ? 'border-[#059669] bg-[#0e2620] text-[#34d399] animate-tile-pop'
                      : showEnd && isMine
                        ? 'border-[#1c2028] bg-[#12151a] text-[#ed4163]/80 opacity-85'
                        : showEnd
                          ? 'border-[#1c2028] bg-[#12151a] text-[#34d399]/45 opacity-60'
                          : 'border-[#1d222b] bg-[#262b36] hover:-translate-y-0.5 hover:bg-[#343b49] active:translate-y-0'
                } disabled:cursor-default`}
              >
                {isRevealed ? (
                  <Gem className="h-7 w-7 sm:h-8 sm:w-8" strokeWidth={2.2} />
                ) : showEnd && isMine ? (
                  <Bomb className="h-7 w-7 sm:h-8 sm:w-8" />
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Clean End-of-Round Multiplier Overlay */}
        {roundResult && roundResult.won && !active && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="animate-win-pop rounded-xl border-2 border-[#2563eb] bg-[#090b0e]/95 px-6 py-4 text-center shadow-2xl">
              <div className="font-mono text-3xl font-bold text-[#34d399]">
                {roundResult.mult.toFixed(2)}×
              </div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-white">
                {formatSignedMoney(roundResult.delta)}
              </div>
            </div>
          </div>
        )}
      </div>
    </OriginalsShell>
  );
}
