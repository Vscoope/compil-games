import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Clover, Crown, Flame, Gem, ShieldCheck, Star, Zap, type LucideIcon } from 'lucide-react';
import { formatMoney, formatSignedMoney } from '../../lib/storage';
import { fairRandomInt } from '../../lib/fairRng';
import { playSound } from '../../lib/sound';
import { BankrollBar } from './BankrollBar';

interface DiamondSlotsGameProps {
  balance: number;
  onSettle: (game: string, wager: number, delta: number, note: string) => void;
  onResetBankroll: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

interface SymbolDef {
  id: string;
  label: string;
  Icon: LucideIcon;
  color: string;
  stops: number;
  pay3: number;
  pay4: number;
  pay5: number;
}

const BONUS_BUY_MULT = 40;
const BONUS_FREE_SPINS = 8;
const BONUS_LINE_MULT = 2;

const SYMBOLS: SymbolDef[] = [
  { id: 'gem', label: 'Wild', Icon: Gem, color: 'text-sky-300', stops: 2, pay3: 30, pay4: 120, pay5: 400 },
  { id: 'crown', label: 'Crown', Icon: Crown, color: 'text-amber-300', stops: 2, pay3: 15, pay4: 48, pay5: 140 },
  { id: 'star', label: 'Star', Icon: Star, color: 'text-emerald-300', stops: 3, pay3: 8, pay4: 22, pay5: 60 },
  { id: 'bell', label: 'Bell', Icon: Bell, color: 'text-amber-400', stops: 4, pay3: 5, pay4: 12, pay5: 32 },
  { id: 'clover', label: 'Clover', Icon: Clover, color: 'text-emerald-400', stops: 4, pay3: 3, pay4: 8, pay5: 20 },
  { id: 'flame', label: 'Flame', Icon: Flame, color: 'text-rose-400', stops: 5, pay3: 2.5, pay4: 6, pay5: 14 },
];

const REEL_STRIP: number[] = SYMBOLS.flatMap((s, idx) => Array<number>(s.stops).fill(idx));

const PAYLINES: { name: string; rows: number[] }[] = [
  { name: 'Middle', rows: [1, 1, 1, 1, 1] },
  { name: 'Top', rows: [0, 0, 0, 0, 0] },
  { name: 'Bottom', rows: [2, 2, 2, 2, 2] },
  { name: 'V', rows: [0, 1, 2, 1, 0] },
  { name: 'Inv V', rows: [2, 1, 0, 1, 2] },
];

function evalPayline(syms: number[]): { mult: number; count: number; target: number } {
  const firstNonWild = syms.find((s) => s !== 0);
  const target = firstNonWild === undefined ? 0 : firstNonWild;
  let count = 0;
  for (const s of syms) {
    if (s === 0 || s === target) count++;
    else break;
  }
  if (count === 5) return { mult: SYMBOLS[target].pay5, count, target };
  if (count === 4) return { mult: SYMBOLS[target].pay4, count, target };
  if (count === 3) return { mult: SYMBOLS[target].pay3, count, target };
  return { mult: 0, count: 0, target };
}

function computeExactRtp(): number {
  let ev = 0;
  const total = REEL_STRIP.length ** 5;
  for (let a = 0; a < 6; a++) {
    for (let b = 0; b < 6; b++) {
      for (let c = 0; c < 6; c++) {
        for (let d = 0; d < 6; d++) {
          for (let e = 0; e < 6; e++) {
            const ways =
              SYMBOLS[a].stops *
              SYMBOLS[b].stops *
              SYMBOLS[c].stops *
              SYMBOLS[d].stops *
              SYMBOLS[e].stops;
            ev += ways * evalPayline([a, b, c, d, e]).mult;
          }
        }
      }
    }
  }
  return (ev / total) * 100;
}

function rollBoard(stickyCenterWild: boolean): { board: number[][]; stops: number[] } {
  const stops: number[] = [];
  const board: number[][] = Array.from({ length: 3 }, () => Array<number>(5).fill(0));
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 5; c++) {
      if (stickyCenterWild && r === 1 && c === 2) {
        stops.push(0);
        board[r][c] = 0;
      } else {
        const stop = fairRandomInt(REEL_STRIP.length);
        stops.push(stop);
        board[r][c] = REEL_STRIP[stop];
      }
    }
  }
  return { board, stops };
}

function scoreBoard(board: number[][], wager: number, lineMultiplier = 1) {
  const lineBet = wager / PAYLINES.length;
  let totalReturn = 0;
  const winSet = new Set<string>();
  const summary: string[] = [];

  for (const line of PAYLINES) {
    const syms = line.rows.map((r, c) => board[r][c]);
    const res = evalPayline(syms);
    if (res.mult > 0) {
      totalReturn += lineBet * res.mult * lineMultiplier;
      summary.push(`${line.name}: ${res.count}× ${SYMBOLS[res.target].label}`);
      for (let c = 0; c < res.count; c++) winSet.add(`${line.rows[c]}-${c}`);
    }
  }
  return { payout: Math.round(totalReturn), winSet, summary };
}

function makeInitialBoard(): number[][] {
  return [
    [1, 2, 0, 2, 1],
    [3, 0, 1, 0, 3],
    [5, 4, 3, 4, 5],
  ];
}

export function DiamondSlotsGame({
  balance,
  onSettle,
  onResetBankroll,
  muted,
  onToggleMute,
}: DiamondSlotsGameProps) {
  const [bet, setBet] = useState(50);
  const [board, setBoard] = useState<number[][]>(() => makeInitialBoard());
  const [spinning, setSpinning] = useState(false);
  const [bonusActive, setBonusActive] = useState(false);
  const [bonusLeft, setBonusLeft] = useState(0);
  const [bonusTotalWin, setBonusTotalWin] = useState(0);
  const [bonusCost, setBonusCost] = useState(0);
  const [winningCells, setWinningCells] = useState<Set<string>>(new Set());
  const [winLinesSummary, setWinLinesSummary] = useState<string[]>([]);
  const [lastDelta, setLastDelta] = useState<number | null>(null);
  const [showFairness, setShowFairness] = useState(false);
  const [lastStopGrid, setLastStopGrid] = useState<number[] | null>(null);

  const exactRtp = useMemo(() => computeExactRtp(), []);
  const timersRef = useRef<number[]>([]);
  const intervalsRef = useRef<number[]>([]);

  const clearAll = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    for (const id of intervalsRef.current) window.clearInterval(id);
    timersRef.current = [];
    intervalsRef.current = [];
  };

  useEffect(() => clearAll, []);

  const handleSpin = () => {
    const wager = Math.min(bet, balance);
    if (spinning || bonusActive || wager <= 0) return;

    clearAll();
    setSpinning(true);
    setWinningCells(new Set());
    setWinLinesSummary([]);
    setLastDelta(null);
    playSound('spin');

    const { board: finalBoard, stops } = rollBoard(false);

    const iv = window.setInterval(() => {
      setBoard(rollBoard(false).board);
    }, 68);
    intervalsRef.current.push(iv);

    const t = window.setTimeout(() => {
      clearAll();
      setBoard(finalBoard);
      setLastStopGrid(stops);
      setSpinning(false);

      const { payout, winSet, summary } = scoreBoard(finalBoard, wager, 1);
      const delta = payout - wager;
      setWinningCells(winSet);
      setWinLinesSummary(summary);
      setLastDelta(delta);

      const note =
        summary.length > 0 ? `${summary.length} winning line${summary.length === 1 ? '' : 's'}` : 'No hit';
      onSettle('Diamond 5×3', wager, delta, note);

      if (payout >= wager * 10) playSound('jackpot');
      else if (delta > 0) playSound('cashout');
      else if (delta === 0) playSound('mismatch');
      else playSound('lose');
    }, 700);
    timersRef.current.push(t);
  };

  const handleBuyBonus = () => {
    const baseBet = bet;
    const cost = baseBet * BONUS_BUY_MULT;
    if (spinning || bonusActive || cost <= 0 || cost > balance) return;

    clearAll();
    setBonusActive(true);
    setBonusCost(cost);
    setBonusLeft(BONUS_FREE_SPINS);
    setBonusTotalWin(0);
    setLastDelta(null);
    setWinningCells(new Set());
    setWinLinesSummary([]);
    playSound('jackpot');

    let cumulative = 0;

    const runFree = (remaining: number) => {
      if (remaining <= 0) {
        setBonusActive(false);
        setBonusLeft(0);
        const delta = cumulative - cost;
        setLastDelta(delta);
        setWinLinesSummary([
          `Bonus complete (${BONUS_FREE_SPINS} Sticky Wild spins) — won ${formatMoney(cumulative)}`,
        ]);
        onSettle('Diamond 5×3', cost, delta, `Bonus Buy (${BONUS_FREE_SPINS} Free Spins)`);
        playSound(delta >= 0 ? 'jackpot' : 'lose');
        return;
      }

      setSpinning(true);
      setBonusLeft(remaining);
      setWinningCells(new Set());
      const { board: finalBoard, stops } = rollBoard(true);

      const iv = window.setInterval(() => {
        setBoard(rollBoard(true).board);
      }, 65);
      intervalsRef.current.push(iv);

      const t = window.setTimeout(() => {
        window.clearInterval(iv);
        setSpinning(false);
        setBoard(finalBoard);
        setLastStopGrid(stops);
        const { payout, winSet, summary } = scoreBoard(finalBoard, baseBet, BONUS_LINE_MULT);
        cumulative += payout;
        setBonusTotalWin(cumulative);
        setWinningCells(winSet);
        setWinLinesSummary(summary);
        if (payout > 0) playSound(payout >= baseBet * 15 ? 'jackpot' : 'cashout');
        else playSound('click');

        const nextT = window.setTimeout(() => runFree(remaining - 1), 460);
        timersRef.current.push(nextT);
      }, 500);
      timersRef.current.push(t);
    };

    const kick = window.setTimeout(() => runFree(BONUS_FREE_SPINS), 240);
    timersRef.current.push(kick);
  };

  const buyCost = bet * BONUS_BUY_MULT;
  const effectiveBalance = bonusActive
    ? balance - bonusCost
    : spinning
      ? balance - Math.min(bet, balance)
      : balance;

  return (
    <section className="animate-panel-in">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#f4f6fb]">
            Diamond 5×3
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-[#7f8ba1]">
            <span>5 paylines · Wild Diamonds</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums text-emerald-400">RTP {exactRtp.toFixed(2)}%</span>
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

      <div className="mx-auto max-w-[780px] rounded-xl border border-[#1c2331] bg-[#0e1219] p-4 sm:p-6">
        <BankrollBar
          balance={effectiveBalance}
          bet={Math.min(bet, balance)}
          onBetChange={(val) => {
            setBet(val);
            playSound('chip');
          }}
          disabled={spinning || bonusActive}
          muted={muted}
          onToggleMute={onToggleMute}
          onResetBankroll={onResetBankroll}
        />

        {bonusActive && (
          <div className="mb-4 flex items-center justify-between border-b border-sky-500/25 pb-3 text-xs">
            <span className="font-semibold text-sky-300">
              Free Spins · Sticky Center Wild · {BONUS_LINE_MULT}× Line Pays · {bonusLeft} left
            </span>
            <span className="font-mono font-semibold tabular-nums text-emerald-400">
              Won {formatMoney(bonusTotalWin)}
            </span>
          </div>
        )}

        {/* 5x3 Reel Matrix */}
        <div className="rounded-lg border border-[#1f2837] bg-[#07090d] p-3 sm:p-4">
          <div className="grid grid-cols-5 gap-2 sm:gap-2.5">
            {board.map((row, r) =>
              row.map((symIdx, c) => {
                const sym = SYMBOLS[symIdx];
                const Icon = sym.Icon;
                const isWin = winningCells.has(`${r}-${c}`);
                const isSticky = bonusActive && r === 1 && c === 2;
                return (
                  <div
                    key={`${r}-${c}`}
                    className={`flex aspect-square flex-col items-center justify-center rounded-lg border transition-colors ${
                      isSticky
                        ? 'border-sky-300 bg-sky-500/20 ring-1 ring-sky-400/60'
                        : isWin
                          ? 'border-amber-400 bg-amber-500/18 ring-1 ring-amber-400/40'
                          : symIdx === 0
                            ? 'border-sky-500/30 bg-sky-500/6'
                            : 'border-[#1d2534] bg-[#10151e]'
                    }`}
                  >
                    <Icon
                      className={`h-7 w-7 sm:h-9 sm:w-9 ${sym.color} ${
                        spinning && !isSticky ? 'opacity-60' : 'animate-tile-pop'
                      }`}
                      strokeWidth={1.65}
                    />
                    <span className="mt-1 hidden text-[10px] font-medium text-[#6f7b91] sm:block">
                      {isSticky ? 'LOCKED' : symIdx === 0 ? 'WILD' : sym.label}
                    </span>
                  </div>
                );
              }),
            )}
          </div>
        </div>

        {lastDelta !== null && !bonusActive && (
          <div
            role="status"
            className={`mt-4 rounded-md border px-4 py-2.5 text-sm ${
              lastDelta > 0
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : lastDelta === 0
                  ? 'border-[#253042] bg-[#131823] text-[#dce3ef]'
                  : 'border-rose-500/25 bg-rose-500/8 text-rose-200'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 font-medium">
              <span>{winLinesSummary.length > 0 ? winLinesSummary[0] : 'No winning lines'}</span>
              <span className="font-mono tabular-nums">{formatSignedMoney(lastDelta)}</span>
            </div>
            {winLinesSummary.length > 1 && (
              <div className="mt-1 flex flex-wrap gap-x-3 text-xs opacity-85">
                {winLinesSummary.slice(1).map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            disabled={spinning || bonusActive || balance < 1}
            onClick={handleSpin}
            className="whitespace-nowrap rounded-md bg-amber-500 px-6 py-3 text-sm font-semibold text-[#090b0f] hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {spinning && !bonusActive
              ? 'Spinning...'
              : `Spin · ${formatMoney(Math.min(bet, balance))}`}
          </button>
          <button
            type="button"
            disabled={spinning || bonusActive || buyCost > balance}
            onClick={handleBuyBonus}
            className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-sky-500/40 bg-sky-500/10 px-6 py-3 text-sm font-semibold text-sky-300 hover:bg-sky-500/18 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Zap className="h-4 w-4" />
            <span>Buy Free Spins · {formatMoney(buyCost)}</span>
          </button>
        </div>

        <p className="mt-2.5 text-center text-[11px] text-[#6d7990]">
          Bonus Buy grants {BONUS_FREE_SPINS} Free Spins with a locked center Wild and{' '}
          {BONUS_LINE_MULT}× line payouts.
        </p>

        {/* Line Paytable */}
        <div className="mt-6 overflow-x-auto border-t border-[#1c2331] pt-4">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-[#6f7b91]">
                <th className="pb-2 font-medium">Symbol</th>
                <th className="pb-2 font-medium">Stops</th>
                <th className="pb-2 font-medium text-right">3×</th>
                <th className="pb-2 font-medium text-right">4×</th>
                <th className="pb-2 font-medium text-right">5×</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#151b26] text-[#c7d0e0]">
              {SYMBOLS.map((s) => {
                const Icon = s.Icon;
                return (
                  <tr key={s.id}>
                    <td className="py-1.5">
                      <span className="inline-flex items-center gap-1.5">
                        <Icon className={`h-3.5 w-3.5 ${s.color}`} />
                        <span>{s.id === 'gem' ? 'Diamond (Wild)' : s.label}</span>
                      </span>
                    </td>
                    <td className="py-1.5 font-mono tabular-nums text-[#7f8ba1]">{s.stops}/20</td>
                    <td className="py-1.5 text-right font-mono tabular-nums">{s.pay3}×</td>
                    <td className="py-1.5 text-right font-mono tabular-nums">{s.pay4}×</td>
                    <td className="py-1.5 text-right font-mono font-semibold tabular-nums text-amber-300">
                      {s.pay5}×
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {showFairness && (
          <div className="mt-4 rounded-md border border-emerald-500/20 bg-emerald-500/6 p-3.5 text-xs leading-relaxed text-[#b2d1c5]">
            Each position samples uniformly from the 20-stop strip using{' '}
            <code className="font-mono text-emerald-300">crypto.getRandomValues</code>. Exact base
            RTP across 3,200,000 payline combos is{' '}
            <strong className="font-mono text-emerald-300">{exactRtp.toFixed(2)}%</strong>.
            {lastStopGrid && (
              <div className="mt-1 break-all font-mono text-[11px] text-[#e6ebf4]">
                Last 15 stops: [{lastStopGrid.join(', ')}]
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
