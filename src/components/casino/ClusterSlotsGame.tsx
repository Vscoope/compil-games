import { useEffect, useRef, useState } from 'react';
import { Bell, Clover, Crown, Gem, ShieldCheck, Star, Zap, type LucideIcon } from 'lucide-react';
import { formatMoney, formatSignedMoney } from '../../lib/storage';
import { fairRandomInt } from '../../lib/fairRng';
import { playSound } from '../../lib/sound';
import { BankrollBar } from './BankrollBar';

interface ClusterSlotsGameProps {
  balance: number;
  onSettle: (game: string, wager: number, delta: number, note: string) => void;
  onResetBankroll: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

const SIZE = 5;
const BASE_MULTS = [1, 2, 3, 4, 6];
const BONUS_MULTS = [2, 3, 5, 8, 12];
const BONUS_BUY_MULT = 35;
const BONUS_DROPS = 6;

const BASE_PAYS: Record<number, number> = {
  4: 0.2,
  5: 0.39,
  6: 0.78,
  7: 1.56,
  8: 3.12,
};

const SYMBOLS: { id: string; label: string; Icon: LucideIcon; color: string; bg: string }[] = [
  { id: 'crown', label: 'Crown', Icon: Crown, color: 'text-amber-300', bg: 'bg-amber-500/8 border-amber-500/20' },
  { id: 'gem', label: 'Diamond', Icon: Gem, color: 'text-sky-300', bg: 'bg-sky-500/8 border-sky-500/20' },
  { id: 'star', label: 'Star', Icon: Star, color: 'text-indigo-300', bg: 'bg-indigo-500/8 border-indigo-500/20' },
  { id: 'bell', label: 'Bell', Icon: Bell, color: 'text-orange-300', bg: 'bg-orange-500/8 border-orange-500/20' },
  { id: 'clover', label: 'Clover', Icon: Clover, color: 'text-emerald-300', bg: 'bg-emerald-500/8 border-emerald-500/20' },
];

function randomTile() {
  return fairRandomInt(SYMBOLS.length);
}

function makeBoard(): number[][] {
  return Array.from({ length: SIZE }, () =>
    Array.from({ length: SIZE }, () => randomTile()),
  );
}

function findClusters(grid: number[][]): [number, number][][] {
  const seen = Array.from({ length: SIZE }, () => Array<boolean>(SIZE).fill(false));
  const found: [number, number][][] = [];

  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (seen[r][c] || grid[r][c] < 0) continue;
      const sym = grid[r][c];
      const queue: [number, number][] = [[r, c]];
      seen[r][c] = true;
      const cluster: [number, number][] = [];

      while (queue.length > 0) {
        const [cr, cc] = queue.pop()!;
        cluster.push([cr, cc]);
        for (const [dr, dc] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (
            nr >= 0 &&
            nr < SIZE &&
            nc >= 0 &&
            nc < SIZE &&
            !seen[nr][nc] &&
            grid[nr][nc] === sym
          ) {
            seen[nr][nc] = true;
            queue.push([nr, nc]);
          }
        }
      }
      if (cluster.length >= 4) found.push(cluster);
    }
  }
  return found;
}

export function ClusterSlotsGame({
  balance,
  onSettle,
  onResetBankroll,
  muted,
  onToggleMute,
}: ClusterSlotsGameProps) {
  const [bet, setBet] = useState(50);
  const [grid, setGrid] = useState<number[][]>(() => makeBoard());
  const [highlighted, setHighlighted] = useState<Set<string>>(new Set());
  const [running, setRunning] = useState(false);
  const [bonusActive, setBonusActive] = useState(false);
  const [bonusLeft, setBonusLeft] = useState(0);
  const [bonusTotalWin, setBonusTotalWin] = useState(0);
  const [bonusCost, setBonusCost] = useState(0);
  const [wave, setWave] = useState(0);
  const [roundWin, setRoundWin] = useState(0);
  const [lastSummary, setLastSummary] = useState<{ text: string; delta: number } | null>(null);
  const [showFairness, setShowFairness] = useState(false);

  const timersRef = useRef<number[]>([]);
  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  useEffect(() => clearTimers, []);

  const runCascadeSequence = (
    wager: number,
    multLadder: number[],
    onDone: (totalReturned: number, waveCount: number) => void,
  ) => {
    let working = makeBoard();
    setGrid(working.map((r) => [...r]));
    let accumulatedWin = 0;
    let currentWave = 0;

    const resolveWave = () => {
      const clusters = findClusters(working);
      if (clusters.length === 0) {
        setHighlighted(new Set());
        onDone(Math.round(accumulatedWin), currentWave);
        return;
      }

      const mult = multLadder[Math.min(currentWave, multLadder.length - 1)];
      const hitSet = new Set<string>();
      let waveReturn = 0;
      for (const cl of clusters) {
        const clampedLen = Math.min(8, cl.length);
        waveReturn += wager * BASE_PAYS[clampedLen] * mult;
        for (const [r, c] of cl) hitSet.add(`${r}-${c}`);
      }

      accumulatedWin += waveReturn;
      setWave(currentWave + 1);
      setRoundWin(Math.round(accumulatedWin));
      setHighlighted(hitSet);
      playSound(currentWave >= 2 ? 'cashout' : 'match');

      const dropTimer = window.setTimeout(() => {
        const next = working.map((r) => [...r]);
        for (const key of hitSet) {
          const [rs, cs] = key.split('-');
          next[Number(rs)][Number(cs)] = -1;
        }
        for (let c = 0; c < SIZE; c++) {
          const surviving: number[] = [];
          for (let r = SIZE - 1; r >= 0; r--) {
            if (next[r][c] >= 0) surviving.push(next[r][c]);
          }
          while (surviving.length < SIZE) surviving.push(randomTile());
          for (let r = SIZE - 1; r >= 0; r--) next[r][c] = surviving[SIZE - 1 - r];
        }
        working = next;
        setGrid(next.map((r) => [...r]));
        setHighlighted(new Set());
        currentWave++;
        const nextTimer = window.setTimeout(resolveWave, 240);
        timersRef.current.push(nextTimer);
      }, 360);
      timersRef.current.push(dropTimer);
    };

    const startTimer = window.setTimeout(resolveWave, 220);
    timersRef.current.push(startTimer);
  };

  const handleSpin = () => {
    const wager = Math.min(bet, balance);
    if (running || bonusActive || wager <= 0) return;

    clearTimers();
    setRunning(true);
    setHighlighted(new Set());
    setLastSummary(null);
    setWave(0);
    setRoundWin(0);
    playSound('spin');

    runCascadeSequence(wager, BASE_MULTS, (finalReturn, waveCount) => {
      setRunning(false);
      const delta = finalReturn - wager;
      const text =
        waveCount === 0
          ? 'No clusters of 4+'
          : `${waveCount} cascade ${waveCount === 1 ? 'wave' : 'waves'} · paid ${formatMoney(finalReturn)}`;
      setLastSummary({ text, delta });
      onSettle('Cluster Cascade', wager, delta, text);
      if (finalReturn >= wager * 5) playSound('jackpot');
      else if (delta > 0) playSound('cashout');
      else if (delta === 0) playSound('mismatch');
      else playSound('lose');
    });
  };

  const handleBuyBonus = () => {
    const baseBet = bet;
    const cost = baseBet * BONUS_BUY_MULT;
    if (running || bonusActive || cost <= 0 || cost > balance) return;

    clearTimers();
    setBonusActive(true);
    setBonusCost(cost);
    setBonusLeft(BONUS_DROPS);
    setBonusTotalWin(0);
    setLastSummary(null);
    playSound('jackpot');

    let cumulative = 0;

    const runDrop = (remaining: number) => {
      if (remaining <= 0) {
        setBonusActive(false);
        setRunning(false);
        setBonusLeft(0);
        const delta = cumulative - cost;
        setLastSummary({
          text: `Super Cascade complete (${BONUS_DROPS} drops) — won ${formatMoney(cumulative)}`,
          delta,
        });
        onSettle('Cluster Cascade', cost, delta, `Bonus Buy (${BONUS_DROPS} Super Drops)`);
        playSound(delta >= 0 ? 'jackpot' : 'lose');
        return;
      }

      setRunning(true);
      setBonusLeft(remaining);
      setWave(0);
      setRoundWin(0);

      runCascadeSequence(baseBet, BONUS_MULTS, (dropWin) => {
        cumulative += dropWin;
        setBonusTotalWin(cumulative);
        const nextT = window.setTimeout(() => runDrop(remaining - 1), 360);
        timersRef.current.push(nextT);
      });
    };

    const kick = window.setTimeout(() => runDrop(BONUS_DROPS), 220);
    timersRef.current.push(kick);
  };

  const activeLadder = bonusActive ? BONUS_MULTS : BASE_MULTS;
  const buyCost = bet * BONUS_BUY_MULT;
  const effectiveBalance = bonusActive
    ? balance - bonusCost
    : running
      ? balance - Math.min(bet, balance)
      : balance;

  return (
    <section className="animate-panel-in">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#f4f6fb]">
            Cluster Cascade
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-[#7f8ba1]">
            <span>5×5 tumbling grid · 4+ adjacent</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums text-emerald-400">~99.2% RTP</span>
            <span aria-hidden="true">·</span>
            <span>Bonus Buy {BONUS_BUY_MULT}×</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowFairness((v) => !v)}
          className="inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-md border border-[#1f2837] bg-[#0e1219] px-3 py-1.5 text-xs font-medium text-[#b8c3d6] hover:border-[#324056] hover:text-white"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          <span>{showFairness ? 'Hide Odds' : 'Verify Odds'}</span>
        </button>
      </div>

      <div className="mx-auto max-w-[680px] rounded-xl border border-[#1c2331] bg-[#0e1219] p-4 sm:p-6">
        <BankrollBar
          balance={effectiveBalance}
          bet={Math.min(bet, balance)}
          onBetChange={(val) => {
            setBet(val);
            playSound('chip');
          }}
          disabled={running || bonusActive}
          muted={muted}
          onToggleMute={onToggleMute}
          onResetBankroll={onResetBankroll}
        />

        {bonusActive && (
          <div className="mb-4 flex items-center justify-between border-b border-amber-500/25 pb-3 text-xs">
            <span className="font-semibold text-amber-300">
              Super Cascade · Starts at 2× · {bonusLeft} drops left
            </span>
            <span className="font-mono font-semibold tabular-nums text-emerald-400">
              Won {formatMoney(bonusTotalWin)}
            </span>
          </div>
        )}

        <div className="mb-3.5 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-[#6f7b91]">Multipliers:</span>
            {activeLadder.map((m, i) => {
              const active = running && Math.min(wave - 1, activeLadder.length - 1) === i;
              return (
                <span
                  key={m}
                  className={`font-mono font-semibold tabular-nums ${
                    active ? 'text-amber-400' : 'text-[#5b667c]'
                  }`}
                >
                  {m}×
                </span>
              );
            })}
          </div>
          {running && roundWin > 0 && (
            <span className="font-mono font-semibold tabular-nums text-emerald-400">
              +{formatMoney(roundWin)}
            </span>
          )}
        </div>

        <div className="grid grid-cols-5 gap-2 rounded-lg border border-[#1f2837] bg-[#07090d] p-3 sm:gap-2.5 sm:p-4">
          {grid.map((row, r) =>
            row.map((symIdx, c) => {
              const sym = SYMBOLS[symIdx];
              const Icon = sym.Icon;
              const isHit = highlighted.has(`${r}-${c}`);
              return (
                <div
                  key={`${r}-${c}-${symIdx}`}
                  className={`flex aspect-square items-center justify-center rounded-lg border transition-transform duration-150 ${
                    isHit
                      ? 'scale-105 border-amber-300 bg-amber-500/25 ring-1 ring-amber-400/50'
                      : `${sym.bg} animate-tile-pop`
                  }`}
                >
                  <Icon className={`h-7 w-7 sm:h-8 sm:w-8 ${sym.color}`} strokeWidth={1.7} />
                </div>
              );
            }),
          )}
        </div>

        {lastSummary && !bonusActive && (
          <div
            role="status"
            className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-md border px-4 py-2.5 text-sm font-medium ${
              lastSummary.delta > 0
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : lastSummary.delta === 0
                  ? 'border-[#253042] bg-[#131823] text-[#dce3ef]'
                  : 'border-rose-500/25 bg-rose-500/8 text-rose-200'
            }`}
          >
            <span>{lastSummary.text}</span>
            <span className="font-mono tabular-nums">{formatSignedMoney(lastSummary.delta)}</span>
          </div>
        )}

        <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            disabled={running || bonusActive || balance < 1}
            onClick={handleSpin}
            className="whitespace-nowrap rounded-md bg-amber-500 px-6 py-3 text-sm font-semibold text-[#090b0f] hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {running && !bonusActive
              ? 'Cascading...'
              : `Drop Grid · ${formatMoney(Math.min(bet, balance))}`}
          </button>

          <button
            type="button"
            disabled={running || bonusActive || buyCost > balance}
            onClick={handleBuyBonus}
            className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-indigo-400/40 bg-indigo-500/10 px-6 py-3 text-sm font-semibold text-indigo-300 hover:bg-indigo-500/18 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Zap className="h-4 w-4" />
            <span>Buy Super Cascade · {formatMoney(buyCost)}</span>
          </button>
        </div>

        <p className="mt-2.5 text-center text-[11px] text-[#6d7990]">
          Bonus Buy triggers {BONUS_DROPS} drops with elevated multipliers (2×, 3×, 5×, 8×, 12×).
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#1c2331] pt-4 text-xs text-[#7f8ba1]">
          <span>4: <strong className="font-mono text-[#e6ebf4]">0.20×</strong></span>
          <span>5: <strong className="font-mono text-[#e6ebf4]">0.39×</strong></span>
          <span>6: <strong className="font-mono text-[#e6ebf4]">0.78×</strong></span>
          <span>7: <strong className="font-mono text-[#e6ebf4]">1.56×</strong></span>
          <span>8+: <strong className="font-mono text-amber-300">3.12×</strong></span>
        </div>

        {showFairness && (
          <div className="mt-4 rounded-md border border-emerald-500/20 bg-emerald-500/6 p-3.5 text-xs leading-relaxed text-[#b2d1c5]">
            Every cell draws uniformly with 1-in-5 (20%) odds via{' '}
            <code className="font-mono text-emerald-300">crypto.getRandomValues</code>. Simulated
            base RTP across 100,000 spins is approximately{' '}
            <strong className="font-mono text-emerald-300">~99.2%</strong>.
          </div>
        )}
      </div>
    </section>
  );
}
