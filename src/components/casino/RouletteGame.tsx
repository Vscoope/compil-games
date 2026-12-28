import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Undo2 } from 'lucide-react';
import { formatMoney, formatSignedMoney } from '../../lib/storage';
import { fairRandomInt } from '../../lib/fairRng';
import { playSound } from '../../lib/sound';
import { BankrollBar } from './BankrollBar';

interface RouletteGameProps {
  balance: number;
  onSettle: (game: string, wager: number, delta: number, note: string) => void;
  onResetBankroll: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

// European single-zero wheel order
const WHEEL_ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14,
  31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];

const RED_NUMS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

type BetKey =
  | `num:${number}`
  | 'red'
  | 'black'
  | 'even'
  | 'odd'
  | 'low'
  | 'high'
  | 'd1'
  | 'd2'
  | 'd3';

interface PlacedBet {
  key: BetKey;
  amount: number;
}

function getColor(n: number): 'green' | 'red' | 'black' {
  if (n === 0) return 'green';
  return RED_NUMS.has(n) ? 'red' : 'black';
}

function evaluateBetReturn(key: BetKey, amount: number, result: number): number {
  if (key.startsWith('num:')) {
    const target = Number(key.slice(4));
    return target === result ? amount * 36 : 0;
  }
  if (result === 0) return 0;
  switch (key) {
    case 'red':
      return RED_NUMS.has(result) ? amount * 2 : 0;
    case 'black':
      return !RED_NUMS.has(result) ? amount * 2 : 0;
    case 'even':
      return result % 2 === 0 ? amount * 2 : 0;
    case 'odd':
      return result % 2 === 1 ? amount * 2 : 0;
    case 'low':
      return result >= 1 && result <= 18 ? amount * 2 : 0;
    case 'high':
      return result >= 19 && result <= 36 ? amount * 2 : 0;
    case 'd1':
      return result >= 1 && result <= 12 ? amount * 3 : 0;
    case 'd2':
      return result >= 13 && result <= 24 ? amount * 3 : 0;
    case 'd3':
      return result >= 25 && result <= 36 ? amount * 3 : 0;
    default:
      return 0;
  }
}

export function RouletteGame({
  balance,
  onSettle,
  onResetBankroll,
  muted,
  onToggleMute,
}: RouletteGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const angleRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  const [chip, setChip] = useState(50);
  const [bets, setBets] = useState<PlacedBet[]>([]);
  const [lastBets, setLastBets] = useState<PlacedBet[]>([]);
  const [spinning, setSpinning] = useState(false);
  const [recentResults, setRecentResults] = useState<number[]>([]);
  const [lastOutcome, setLastOutcome] = useState<{
    num: number;
    delta: number;
    wager: number;
  } | null>(null);

  const totalBet = useMemo(() => bets.reduce((s, b) => s + b.amount, 0), [bets]);
  const betMap = useMemo(() => {
    const map = new Map<BetKey, number>();
    for (const b of bets) map.set(b.key, (map.get(b.key) ?? 0) + b.amount);
    return map;
  }, [bets]);

  const drawWheel = useCallback((rotation: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 248;
    if (canvas.width !== Math.round(size * dpr) || canvas.height !== Math.round(size * dpr)) {
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cx = size / 2;
    const cy = size / 2;
    const outerR = size * 0.46;
    const innerR = size * 0.25;
    const slice = (Math.PI * 2) / WHEEL_ORDER.length;

    ctx.clearRect(0, 0, size, size);

    // Outer rim
    ctx.beginPath();
    ctx.arc(cx, cy, outerR + 6, 0, Math.PI * 2);
    ctx.fillStyle = '#1b2434';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#334155';
    ctx.stroke();

    WHEEL_ORDER.forEach((n, i) => {
      const start = rotation + i * slice - Math.PI / 2 - slice / 2;
      const end = start + slice;
      const color = getColor(n);

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, outerR, start, end);
      ctx.closePath();
      ctx.fillStyle = color === 'green' ? '#059669' : color === 'red' ? '#b91c1c' : '#111827';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#2c384e';
      ctx.stroke();

      // Label
      const mid = (start + end) / 2;
      ctx.save();
      ctx.translate(cx + Math.cos(mid) * (outerR * 0.82), cy + Math.sin(mid) * (outerR * 0.82));
      ctx.rotate(mid + Math.PI / 2);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(n), 0, 0);
      ctx.restore();
    });

    // Hub
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.fillStyle = '#0f1520';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#f59e0b';
    ctx.stroke();

    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();

    // Pointer triangle at top
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR + 6);
    ctx.lineTo(cx - 7, cy - outerR - 11);
    ctx.lineTo(cx + 7, cy - outerR - 11);
    ctx.closePath();
    ctx.fill();
  }, []);

  useEffect(() => {
    drawWheel(angleRef.current);
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, [drawWheel]);

  const addBet = (key: BetKey) => {
    if (spinning) return;
    if (totalBet + chip > balance) return;
    setBets((prev) => [...prev, { key, amount: chip }]);
    playSound('chip');
  };

  const betAmountFor = (key: BetKey) => betMap.get(key) ?? 0;

  const handleSpin = () => {
    if (spinning || bets.length === 0 || totalBet > balance) return;
    setSpinning(true);
    setLastOutcome(null);
    playSound('spin');

    const resultIndex = fairRandomInt(WHEEL_ORDER.length);
    const resultNumber = WHEEL_ORDER[resultIndex];
    const slice = (Math.PI * 2) / WHEEL_ORDER.length;

    const current = angleRef.current;
    const targetMod = ((-resultIndex * slice) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const currentMod = ((current % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    let deltaAngle = targetMod - currentMod;
    if (deltaAngle < 0) deltaAngle += Math.PI * 2;
    const totalRotation = deltaAngle + Math.PI * 2 * 5;

    const startTime = performance.now();
    const duration = 2600;
    const frozenBets = [...bets];
    const wager = totalBet;

    const animate = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      angleRef.current = current + totalRotation * eased;
      drawWheel(angleRef.current);

      if (t < 1) {
        rafRef.current = window.requestAnimationFrame(animate);
        return;
      }

      rafRef.current = null;
      let returned = 0;
      for (const b of frozenBets) {
        returned += evaluateBetReturn(b.key, b.amount, resultNumber);
      }
      const netDelta = returned - wager;
      setLastOutcome({ num: resultNumber, delta: netDelta, wager });
      setRecentResults((prev) => [resultNumber, ...prev].slice(0, 10));
      setLastBets(frozenBets);
      setBets([]);
      setSpinning(false);
      const color = getColor(resultNumber);
      onSettle('Roulette', wager, netDelta, `Landed ${resultNumber} (${color})`);
      playSound(netDelta > 0 ? 'cashout' : netDelta < 0 ? 'lose' : 'mismatch');
    };

    rafRef.current = window.requestAnimationFrame(animate);
  };

  const handleRebet = () => {
    if (spinning || lastBets.length === 0) return;
    const needed = lastBets.reduce((s, b) => s + b.amount, 0);
    if (needed > balance) return;
    setBets(lastBets);
    playSound('chip');
  };

  const effectiveBalance = spinning ? balance - totalBet : balance;

  return (
    <section className="animate-panel-in">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-[#f5f7fb] sm:text-4xl">
          Roulette
        </h1>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm text-[#8e9ab0]">
          <span>Free play · European single-zero (0–36)</span>
          <span aria-hidden="true">·</span>
          <span>Straight pays 35:1</span>
          <span aria-hidden="true">·</span>
          <span>Dozens pay 2:1</span>
        </p>
      </div>

      <div className="rounded-xl border border-[#1f2938] bg-[#121721] p-4 sm:p-6">
        <BankrollBar
          balance={effectiveBalance}
          bet={totalBet}
          onBetChange={(val) => {
            setChip(val);
            playSound('chip');
          }}
          disabled={spinning}
          muted={muted}
          onToggleMute={onToggleMute}
          onResetBankroll={onResetBankroll}
        />

        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          {/* Wheel Column */}
          <div className="flex flex-col items-center">
            <canvas
              ref={canvasRef}
              width={260}
              height={260}
              className="h-[248px] w-[248px]"
              aria-label="European roulette wheel"
            />

            <div className="mt-4 flex w-full flex-col gap-2">
              <button
                type="button"
                disabled={spinning || bets.length === 0 || totalBet > balance}
                onClick={handleSpin}
                className="w-full whitespace-nowrap rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-[#0b0e14] hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {spinning ? 'Spinning...' : `Spin (${formatMoney(totalBet)})`}
              </button>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={spinning || bets.length === 0}
                  onClick={() => setBets((prev) => prev.slice(0, -1))}
                  className="flex items-center justify-center gap-1 rounded-lg border border-[#243044] bg-[#0d1118] px-2 py-2 text-xs text-[#cbd5e1] hover:bg-[#1a2232] disabled:opacity-35"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  <span>Undo</span>
                </button>
                <button
                  type="button"
                  disabled={spinning || bets.length === 0}
                  onClick={() => setBets([])}
                  className="rounded-lg border border-[#243044] bg-[#0d1118] px-2 py-2 text-xs text-[#cbd5e1] hover:bg-[#1a2232] disabled:opacity-35"
                >
                  Clear
                </button>
                <button
                  type="button"
                  disabled={spinning || lastBets.length === 0}
                  onClick={handleRebet}
                  className="flex items-center justify-center gap-1 rounded-lg border border-[#243044] bg-[#0d1118] px-2 py-2 text-xs text-[#cbd5e1] hover:bg-[#1a2232] disabled:opacity-35"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Rebet</span>
                </button>
              </div>
            </div>

            {lastOutcome && (
              <div
                role="status"
                className={`mt-4 w-full rounded-lg border px-3.5 py-2.5 text-center text-xs ${
                  lastOutcome.delta > 0
                    ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-200'
                    : lastOutcome.delta < 0
                      ? 'border-rose-500/35 bg-rose-500/12 text-rose-200'
                      : 'border-[#2c3950] bg-[#161e2c] text-[#dce3ef]'
                }`}
              >
                Landed{' '}
                <strong className="font-mono text-sm">{lastOutcome.num}</strong> (
                {getColor(lastOutcome.num)}) ·{' '}
                <span className="font-mono font-semibold">
                  {formatSignedMoney(lastOutcome.delta)}
                </span>
              </div>
            )}

            {recentResults.length > 0 && (
              <div className="mt-4 w-full">
                <div className="mb-1.5 text-[11px] text-[#7d8aa1]">Recent spins</div>
                <div className="flex flex-wrap gap-1.5">
                  {recentResults.map((n, i) => {
                    const col = getColor(n);
                    return (
                      <span
                        key={`${n}-${i}`}
                        className={`inline-flex h-6 w-6 items-center justify-center rounded font-mono text-[11px] font-semibold tabular-nums text-white ${
                          col === 'green'
                            ? 'bg-emerald-600'
                            : col === 'red'
                              ? 'bg-rose-700'
                              : 'bg-[#1f293b]'
                        }`}
                      >
                        {n}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Betting Board */}
          <div className="overflow-x-auto">
            <div className="mb-2 text-xs text-[#7d8aa1]">
              Click any space to add a <span className="font-mono text-amber-400">${chip}</span> chip
            </div>

            {/* Outside Even-Money & Dozen Bets */}
            <div className="mb-2 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {(
                [
                  { key: 'low', label: '1–18', cls: 'bg-[#161e2c] hover:bg-[#1e283b]' },
                  { key: 'even', label: 'Even', cls: 'bg-[#161e2c] hover:bg-[#1e283b]' },
                  { key: 'red', label: 'Red', cls: 'bg-rose-800/80 hover:bg-rose-700/80' },
                  { key: 'black', label: 'Black', cls: 'bg-[#0b0f17] hover:bg-[#171f2e]' },
                  { key: 'odd', label: 'Odd', cls: 'bg-[#161e2c] hover:bg-[#1e283b]' },
                  { key: 'high', label: '19–36', cls: 'bg-[#161e2c] hover:bg-[#1e283b]' },
                ] as { key: BetKey; label: string; cls: string }[]
              ).map((item) => {
                const amt = betAmountFor(item.key);
                return (
                  <button
                    key={item.key}
                    type="button"
                    disabled={spinning}
                    onClick={() => addBet(item.key)}
                    className={`relative rounded-lg border px-2 py-2.5 text-xs font-semibold text-[#f3f6fb] transition-colors ${
                      amt > 0 ? 'border-amber-400' : 'border-[#253042]'
                    } ${item.cls}`}
                  >
                    <div>{item.label}</div>
                    {amt > 0 && (
                      <div className="mt-0.5 font-mono text-[10px] text-amber-300">
                        ${amt}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mb-3 grid grid-cols-3 gap-1.5">
              {(
                [
                  { key: 'd1', label: '1st 12 (2:1)' },
                  { key: 'd2', label: '2nd 12 (2:1)' },
                  { key: 'd3', label: '3rd 12 (2:1)' },
                ] as { key: BetKey; label: string }[]
              ).map((item) => {
                const amt = betAmountFor(item.key);
                return (
                  <button
                    key={item.key}
                    type="button"
                    disabled={spinning}
                    onClick={() => addBet(item.key)}
                    className={`rounded-lg border bg-[#161e2c] px-2 py-2 text-xs font-medium text-[#dce3ef] hover:bg-[#1f293c] ${
                      amt > 0 ? 'border-amber-400' : 'border-[#253042]'
                    }`}
                  >
                    {item.label}
                    {amt > 0 && (
                      <span className="ml-1.5 font-mono text-[10px] text-amber-300">
                        ${amt}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Zero + Numbers Grid */}
            <div className="mb-1.5">
              <button
                type="button"
                disabled={spinning}
                onClick={() => addBet('num:0')}
                className={`w-full rounded-lg border bg-emerald-700/80 py-2 font-mono text-xs font-semibold text-white hover:bg-emerald-600/80 ${
                  betAmountFor('num:0') > 0 ? 'border-amber-400' : 'border-emerald-500/40'
                }`}
              >
                0 {betAmountFor('num:0') > 0 ? `· $${betAmountFor('num:0')}` : ''}
              </button>
            </div>

            <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-9">
              {Array.from({ length: 36 }, (_, idx) => idx + 1).map((n) => {
                const key: BetKey = `num:${n}`;
                const amt = betAmountFor(key);
                const isRed = RED_NUMS.has(n);
                return (
                  <button
                    key={n}
                    type="button"
                    disabled={spinning}
                    onClick={() => addBet(key)}
                    className={`flex h-11 flex-col items-center justify-center rounded-md border font-mono text-xs font-semibold tabular-nums text-white transition-colors ${
                      amt > 0 ? 'border-amber-400 ring-1 ring-amber-400/50' : 'border-[#253042]'
                    } ${
                      isRed
                        ? 'bg-rose-800/80 hover:bg-rose-700'
                        : 'bg-[#0f141d] hover:bg-[#1b2434]'
                    }`}
                  >
                    <span>{n}</span>
                    {amt > 0 && (
                      <span className="text-[9px] leading-none text-amber-300">${amt}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
