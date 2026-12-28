import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Clover, Crown, Flame, Gem, ShieldCheck, Star, Zap, type LucideIcon } from 'lucide-react';
import { formatMoney, formatSignedMoney } from '../../lib/storage';
import { fairRandomInt } from '../../lib/fairRng';
import { playSound } from '../../lib/sound';
import { BankrollBar } from './BankrollBar';

interface SlotsGameProps {
  balance: number;
  onSettle: (game: string, wager: number, delta: number, note: string) => void;
  onResetBankroll: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

interface SlotSymbol {
  id: string;
  label: string;
  Icon: LucideIcon;
  color: string;
  stops: number;
  payout3: number;
  payout2: number;
}

const BONUS_BUY_MULT = 25;
const BONUS_SPINS = 5;
const BONUS_PAY_MULT = 2;

const SYMBOLS: SlotSymbol[] = [
  { id: 'crown', label: 'Crown', Icon: Crown, color: 'text-amber-300', stops: 1, payout3: 160, payout2: 3.5 },
  { id: 'gem', label: 'Diamond', Icon: Gem, color: 'text-sky-300', stops: 2, payout3: 50, payout2: 2 },
  { id: 'star', label: 'Star', Icon: Star, color: 'text-emerald-300', stops: 3, payout3: 22, payout2: 1.5 },
  { id: 'bell', label: 'Bell', Icon: Bell, color: 'text-amber-400', stops: 4, payout3: 12, payout2: 1.2 },
  { id: 'clover', label: 'Clover', Icon: Clover, color: 'text-emerald-400', stops: 5, payout3: 8, payout2: 0.9 },
  { id: 'flame', label: 'Flame', Icon: Flame, color: 'text-rose-400', stops: 5, payout3: 6, payout2: 0.75 },
];

const REEL_STRIP: number[] = SYMBOLS.flatMap((s, idx) => Array<number>(s.stops).fill(idx));

function computeExactRtp(): number {
  let ev = 0;
  const total = REEL_STRIP.length ** 3;
  for (let a = 0; a < SYMBOLS.length; a++) {
    for (let b = 0; b < SYMBOLS.length; b++) {
      for (let c = 0; c < SYMBOLS.length; c++) {
        const ways = SYMBOLS[a].stops * SYMBOLS[b].stops * SYMBOLS[c].stops;
        let pay = 0;
        if (a === b && b === c) pay = SYMBOLS[a].payout3;
        else if (a === b || b === c || a === c) {
          const m = a === b ? a : b === c ? b : a;
          pay = SYMBOLS[m].payout2;
        }
        ev += ways * pay;
      }
    }
  }
  return (ev / total) * 100;
}

function scoreReels(r: [number, number, number]): { multiplier: number; label: string } {
  const [a, b, c] = r;
  if (a === b && b === c) {
    return { multiplier: SYMBOLS[a].payout3, label: `3× ${SYMBOLS[a].label}` };
  }
  if (a === b || b === c || a === c) {
    const m = a === b ? a : b === c ? b : a;
    return { multiplier: SYMBOLS[m].payout2, label: `2× ${SYMBOLS[m].label}` };
  }
  return { multiplier: 0, label: 'No match' };
}

function spinGuaranteedPair(): { stopIdx: [number, number, number]; reels: [number, number, number] } {
  while (true) {
    const stopIdx: [number, number, number] = [
      fairRandomInt(REEL_STRIP.length),
      fairRandomInt(REEL_STRIP.length),
      fairRandomInt(REEL_STRIP.length),
    ];
    const reels: [number, number, number] = [
      REEL_STRIP[stopIdx[0]],
      REEL_STRIP[stopIdx[1]],
      REEL_STRIP[stopIdx[2]],
    ];
    if (reels[0] === reels[1] || reels[1] === reels[2] || reels[0] === reels[2]) {
      return { stopIdx, reels };
    }
  }
}

export function SlotsGame({
  balance,
  onSettle,
  onResetBankroll,
  muted,
  onToggleMute,
}: SlotsGameProps) {
  const [bet, setBet] = useState(50);
  const [reels, setReels] = useState<[number, number, number]>([0, 1, 2]);
  const [lastStops, setLastStops] = useState<[number, number, number] | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [bonusActive, setBonusActive] = useState(false);
  const [bonusLeft, setBonusLeft] = useState(0);
  const [bonusTotalWin, setBonusTotalWin] = useState(0);
  const [bonusCost, setBonusCost] = useState(0);
  const [showFairness, setShowFairness] = useState(false);
  const [lastResult, setLastResult] = useState<{ label: string; delta: number } | null>(null);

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
    setLastResult(null);
    playSound('spin');

    const stopIdx: [number, number, number] = [
      fairRandomInt(REEL_STRIP.length),
      fairRandomInt(REEL_STRIP.length),
      fairRandomInt(REEL_STRIP.length),
    ];
    const finalReels: [number, number, number] = [
      REEL_STRIP[stopIdx[0]],
      REEL_STRIP[stopIdx[1]],
      REEL_STRIP[stopIdx[2]],
    ];
    const locked = [false, false, false];

    const ticker = window.setInterval(() => {
      setReels((prev) => [
        locked[0] ? finalReels[0] : (prev[0] + 1) % SYMBOLS.length,
        locked[1] ? finalReels[1] : (prev[1] + 2) % SYMBOLS.length,
        locked[2] ? finalReels[2] : (prev[2] + 1) % SYMBOLS.length,
      ]);
    }, 62);
    intervalsRef.current.push(ticker);

    [380, 680, 980].forEach((delay, idx) => {
      const t = window.setTimeout(() => {
        locked[idx] = true;
        setReels((prev) => {
          const next: [number, number, number] = [...prev];
          next[idx] = finalReels[idx];
          return next;
        });
        playSound('click');

        if (idx === 2) {
          clearAll();
          setSpinning(false);
          setLastStops(stopIdx);
          const { multiplier, label } = scoreReels(finalReels);
          const returned = Math.round(wager * multiplier);
          const delta = returned - wager;
          setLastResult({
            label: multiplier > 0 ? `${label} (${multiplier}×)` : label,
            delta,
          });
          onSettle('Classic Slots', wager, delta, label);
          if (multiplier >= 20) playSound('jackpot');
          else if (delta > 0) playSound('cashout');
          else if (delta === 0) playSound('mismatch');
          else playSound('lose');
        }
      }, delay);
      timersRef.current.push(t);
    });
  };

  const handleBuyBonus = () => {
    const baseBet = bet;
    const cost = baseBet * BONUS_BUY_MULT;
    if (spinning || bonusActive || cost <= 0 || cost > balance) return;

    clearAll();
    setBonusActive(true);
    setBonusCost(cost);
    setBonusLeft(BONUS_SPINS);
    setBonusTotalWin(0);
    setLastResult(null);
    playSound('jackpot');

    let cumulative = 0;

    const runOne = (remaining: number) => {
      if (remaining <= 0) {
        setBonusActive(false);
        setBonusLeft(0);
        const delta = cumulative - cost;
        setLastResult({
          label: `Bonus round complete (${BONUS_SPINS} spins at ${BONUS_PAY_MULT}×) — won ${formatMoney(cumulative)}`,
          delta,
        });
        onSettle('Classic Slots', cost, delta, `Bonus Buy (${BONUS_SPINS} respins)`);
        playSound(delta >= 0 ? 'jackpot' : 'lose');
        return;
      }

      setSpinning(true);
      setBonusLeft(remaining);
      const { stopIdx, reels: targetReels } = spinGuaranteedPair();

      const ticker = window.setInterval(() => {
        setReels([
          fairRandomInt(SYMBOLS.length),
          fairRandomInt(SYMBOLS.length),
          fairRandomInt(SYMBOLS.length),
        ]);
      }, 65);
      intervalsRef.current.push(ticker);

      const t = window.setTimeout(() => {
        window.clearInterval(ticker);
        setSpinning(false);
        setReels(targetReels);
        setLastStops(stopIdx);
        const { multiplier } = scoreReels(targetReels);
        const winAmt = Math.round(baseBet * multiplier * BONUS_PAY_MULT);
        cumulative += winAmt;
        setBonusTotalWin(cumulative);
        playSound(multiplier >= 12 ? 'jackpot' : 'cashout');

        const nextT = window.setTimeout(() => runOne(remaining - 1), 460);
        timersRef.current.push(nextT);
      }, 540);
      timersRef.current.push(t);
    };

    const kick = window.setTimeout(() => runOne(BONUS_SPINS), 260);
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
            Classic Slots
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-[#7f8ba1]">
            <span>3-reel strip · 20 stops</span>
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

      <div className="mx-auto max-w-[700px] rounded-xl border border-[#1c2331] bg-[#0e1219] p-4 sm:p-6">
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
          <div className="mb-4 flex items-center justify-between border-b border-amber-500/25 pb-3 text-xs">
            <span className="font-semibold text-amber-300">
              Bonus Round · {BONUS_PAY_MULT}× Multiplier · {bonusLeft} left
            </span>
            <span className="font-mono font-semibold tabular-nums text-emerald-400">
              Won {formatMoney(bonusTotalWin)}
            </span>
          </div>
        )}

        {/* Studio Reel Cabinet */}
        <div className="grid grid-cols-3 gap-3 rounded-lg border border-[#1f2837] bg-[#07090d] p-4 sm:gap-4 sm:p-6">
          {reels.map((symbolIdx, i) => {
            const sym = SYMBOLS[symbolIdx];
            const Icon = sym.Icon;
            return (
              <div
                key={i}
                className="flex aspect-square flex-col items-center justify-center rounded-lg border border-[#222c3c] bg-[#10151e] p-4"
              >
                <Icon
                  className={`h-11 w-11 sm:h-14 sm:w-14 ${sym.color} ${
                    spinning ? 'opacity-65' : 'animate-tile-pop'
                  }`}
                  strokeWidth={1.6}
                />
                <span className="mt-2.5 text-[11px] font-medium text-[#6f7b91]">{sym.label}</span>
              </div>
            );
          })}
        </div>

        {lastResult && !bonusActive && (
          <div
            role="status"
            className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-md border px-4 py-2.5 text-sm font-medium ${
              lastResult.delta > 0
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : lastResult.delta === 0
                  ? 'border-[#253042] bg-[#131823] text-[#dce3ef]'
                  : 'border-rose-500/25 bg-rose-500/8 text-rose-200'
            }`}
          >
            <span>{lastResult.label}</span>
            <span className="font-mono tabular-nums">{formatSignedMoney(lastResult.delta)}</span>
          </div>
        )}

        <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            disabled={spinning || bonusActive || balance < 1}
            onClick={handleSpin}
            className="whitespace-nowrap rounded-md bg-amber-500 px-6 py-3 text-sm font-semibold text-[#090b0f] transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {spinning && !bonusActive
              ? 'Spinning...'
              : `Spin · ${formatMoney(Math.min(bet, balance))}`}
          </button>

          <button
            type="button"
            disabled={spinning || bonusActive || buyCost > balance}
            onClick={handleBuyBonus}
            className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-amber-500/40 bg-amber-500/10 px-6 py-3 text-sm font-semibold text-amber-300 transition-colors hover:bg-amber-500/18 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Zap className="h-4 w-4" />
            <span>Buy Bonus · {formatMoney(buyCost)}</span>
          </button>
        </div>

        <p className="mt-2.5 text-center text-[11px] text-[#6d7990]">
          Bonus Buy triggers {BONUS_SPINS} guaranteed-win respins at {BONUS_PAY_MULT}× multiplier.
        </p>

        {/* Exact Paytable */}
        <div className="mt-6 overflow-x-auto border-t border-[#1c2331] pt-4">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-[#6f7b91]">
                <th className="pb-2 font-medium">Symbol</th>
                <th className="pb-2 font-medium">Reel Stops</th>
                <th className="pb-2 font-medium text-right">2×</th>
                <th className="pb-2 font-medium text-right">3×</th>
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
                        <span>{s.label}</span>
                      </span>
                    </td>
                    <td className="py-1.5 font-mono tabular-nums text-[#7f8ba1]">
                      {s.stops}/20 ({((s.stops / 20) * 100).toFixed(0)}%)
                    </td>
                    <td className="py-1.5 text-right font-mono tabular-nums">{s.payout2}×</td>
                    <td className="py-1.5 text-right font-mono font-semibold tabular-nums text-amber-300">
                      {s.payout3}×
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {showFairness && (
          <div className="mt-4 rounded-md border border-emerald-500/20 bg-emerald-500/6 p-3.5 text-xs leading-relaxed text-[#b2d1c5]">
            Reels sample uniformly with <code className="font-mono text-emerald-300">crypto.getRandomValues</code>{' '}
            and rejection sampling. Exact RTP over all 8,000 base outcomes is{' '}
            <strong className="font-mono text-emerald-300">{exactRtp.toFixed(2)}%</strong>.
            {lastStops && (
              <div className="mt-1 font-mono text-[11px] text-[#e6ebf4]">
                Last stop indices: [{lastStops.join(', ')}]
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
