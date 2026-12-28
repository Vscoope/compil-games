import { useCallback, useEffect, useRef, useState } from 'react';
import { formatMoney, formatSignedMoney } from '../../lib/storage';
import { fairRandomInt } from '../../lib/fairRng';
import { playSound } from '../../lib/sound';
import { BankrollBar } from './BankrollBar';

interface CrashGameProps {
  balance: number;
  onSettle: (game: string, wager: number, delta: number, note: string) => void;
  onResetBankroll: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

type Phase = 'idle' | 'running' | 'cashed' | 'crashed';

function sampleCrashPoint(): number {
  const r = fairRandomInt(1_000_000) / 1_000_000;
  // 3% house edge distribution, capped at 50x
  const raw = 0.97 / Math.max(0.0194, 1 - r);
  return Math.max(1.0, Math.min(50, Math.floor(raw * 100) / 100));
}

export function CrashGame({
  balance,
  onSettle,
  onResetBankroll,
  muted,
  onToggleMute,
}: CrashGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef(0);
  const crashAtRef = useRef(1.5);
  const activeBetRef = useRef(0);
  const cashedOutRef = useRef(false);
  const autoTargetRef = useRef<number | null>(null);

  const [bet, setBet] = useState(100);
  const [autoCashout, setAutoCashout] = useState('2.00');
  const [useAuto, setUseAuto] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [multiplier, setMultiplier] = useState(1.0);
  const [cashoutMult, setCashoutMult] = useState<number | null>(null);
  const [crashPoint, setCrashPoint] = useState<number | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  const [lastDelta, setLastDelta] = useState(0);

  const drawCurve = useCallback((mult: number, crashed: boolean, cashed: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 680;
    const h = canvas.clientHeight || 280;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#090c11';
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal grid
    ctx.strokeStyle = '#151c29';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 4; i++) {
      const y = (h / 5) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const maxY = Math.max(2.0, mult * 1.15);

    const padL = 24;
    const padB = 24;
    const padT = 24;
    const padR = 24;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const steps = 60;
    const strokeColor = crashed ? '#f43f5e' : cashed ? '#10b981' : '#f59e0b';
    const fillColor = crashed
      ? 'rgba(244, 63, 94, 0.14)'
      : cashed
        ? 'rgba(16, 185, 129, 0.16)'
        : 'rgba(245, 158, 11, 0.14)';

    ctx.beginPath();
    ctx.moveTo(padL, h - padB);
    for (let i = 0; i <= steps; i++) {
      const progress = i / steps;
      const curM = 1 + (mult - 1) * Math.pow(progress, 1.55);
      const x = padL + plotW * progress;
      const y = h - padB - plotH * ((curM - 1) / (maxY - 1));
      ctx.lineTo(x, y);
    }
    const endX = padL + plotW;
    const endY = h - padB - plotH * ((mult - 1) / (maxY - 1));
    ctx.lineTo(endX, h - padB);
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();

    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const progress = i / steps;
      const curM = 1 + (mult - 1) * Math.pow(progress, 1.55);
      const x = padL + plotW * progress;
      const y = h - padB - plotH * ((curM - 1) / (maxY - 1));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Tip dot
    ctx.fillStyle = strokeColor;
    ctx.beginPath();
    ctx.arc(endX, endY, 5, 0, Math.PI * 2);
    ctx.fill();

    // Quiet axis labels
    ctx.fillStyle = '#64748b';
    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.fillText(`${maxY.toFixed(1)}×`, padL, padT - 6);
    ctx.fillText('1.0×', padL, h - 8);
  }, []);

  useEffect(() => {
    drawCurve(1.0, false, false);
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, [drawCurve]);

  const stopLoop = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const settleCashout = useCallback(
    (mult: number) => {
      if (cashedOutRef.current) return;
      cashedOutRef.current = true;
      stopLoop();
      const wager = activeBetRef.current;
      const payout = Math.round(wager * mult);
      const delta = payout - wager;
      setMultiplier(mult);
      setCashoutMult(mult);
      setLastDelta(delta);
      setPhase('cashed');
      setHistory((prev) => [crashAtRef.current, ...prev].slice(0, 10));
      onSettle('Crash', wager, delta, `Cashed out at ${mult.toFixed(2)}×`);
      playSound('cashout');
    },
    [onSettle],
  );

  const handleStart = () => {
    const wager = Math.min(bet, balance);
    if (wager <= 0 || phase === 'running') return;
    stopLoop();

    activeBetRef.current = wager;
    cashedOutRef.current = false;
    const crashAt = sampleCrashPoint();
    crashAtRef.current = crashAt;
    const parsedAuto = Number(autoCashout);
    autoTargetRef.current =
      useAuto && Number.isFinite(parsedAuto) && parsedAuto >= 1.05 ? parsedAuto : null;

    setCrashPoint(null);
    setCashoutMult(null);
    setLastDelta(0);
    setMultiplier(1.0);
    setPhase('running');
    startTimeRef.current = performance.now();
    playSound('chip');

    const loop = (now: number) => {
      if (cashedOutRef.current) return;
      const elapsedSec = (now - startTimeRef.current) / 1000;
      const current = Math.floor(Math.exp(elapsedSec * 0.22) * 100) / 100;

      if (autoTargetRef.current !== null && current >= autoTargetRef.current && autoTargetRef.current <= crashAtRef.current) {
        drawCurve(autoTargetRef.current, false, true);
        settleCashout(autoTargetRef.current);
        return;
      }

      if (current >= crashAtRef.current) {
        stopLoop();
        const wagerFinal = activeBetRef.current;
        setMultiplier(crashAtRef.current);
        setCrashPoint(crashAtRef.current);
        setLastDelta(-wagerFinal);
        setPhase('crashed');
        setHistory((prev) => [crashAtRef.current, ...prev].slice(0, 10));
        drawCurve(crashAtRef.current, true, false);
        onSettle('Crash', wagerFinal, -wagerFinal, `Crashed at ${crashAtRef.current.toFixed(2)}×`);
        playSound('lose');
        return;
      }

      setMultiplier(current);
      drawCurve(current, false, false);
      rafRef.current = window.requestAnimationFrame(loop);
    };

    rafRef.current = window.requestAnimationFrame(loop);
  };

  const handleCashout = () => {
    if (phase !== 'running') return;
    drawCurve(multiplier, false, true);
    settleCashout(multiplier);
  };

  const effectiveBalance = phase === 'running' ? balance - activeBetRef.current : balance;
  const shownBet = phase === 'running' ? activeBetRef.current : bet;

  return (
    <section className="animate-panel-in">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-[#f5f7fb] sm:text-4xl">
          Crash
        </h1>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm text-[#8e9ab0]">
          <span>Free play · Paper multiplier run</span>
          <span aria-hidden="true">·</span>
          <span>Cash out before the curve crashes</span>
        </p>
      </div>

      <div className="mx-auto max-w-[760px] rounded-xl border border-[#1f2938] bg-[#121721] p-4 sm:p-6">
        <BankrollBar
          balance={effectiveBalance}
          bet={shownBet}
          onBetChange={(val) => {
            setBet(val);
            playSound('chip');
          }}
          disabled={phase === 'running'}
          muted={muted}
          onToggleMute={onToggleMute}
          onResetBankroll={onResetBankroll}
        />

        {/* Graph Display */}
        <div className="relative overflow-hidden rounded-xl border border-[#1d2636] bg-[#090c11]">
          <canvas
            ref={canvasRef}
            width={680}
            height={280}
            className="block h-[240px] w-full sm:h-[280px]"
            aria-label="Crash multiplier chart"
          />
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <div
              className={`font-mono text-5xl font-bold tabular-nums sm:text-6xl ${
                phase === 'crashed'
                  ? 'text-rose-400'
                  : phase === 'cashed'
                    ? 'text-emerald-400'
                    : phase === 'running'
                      ? 'text-amber-300'
                      : 'text-[#e6ecf5]'
              }`}
            >
              {multiplier.toFixed(2)}×
            </div>
            {phase === 'crashed' && crashPoint !== null && (
              <div className="mt-2 text-sm font-medium text-rose-300">
                Crashed · {formatSignedMoney(lastDelta)}
              </div>
            )}
            {phase === 'cashed' && cashoutMult !== null && (
              <div className="mt-2 text-sm font-medium text-emerald-300">
                Cashed out at {cashoutMult.toFixed(2)}× · {formatSignedMoney(lastDelta)}
              </div>
            )}
          </div>
        </div>

        {/* Action Bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-xs text-[#9aa6bc]">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={useAuto}
                disabled={phase === 'running'}
                onChange={(e) => setUseAuto(e.target.checked)}
                className="accent-amber-500"
              />
              <span>Auto cash out at</span>
            </label>
            <input
              type="number"
              min={1.05}
              max={50}
              step={0.1}
              value={autoCashout}
              disabled={!useAuto || phase === 'running'}
              onChange={(e) => setAutoCashout(e.target.value)}
              className="w-20 rounded-md border border-[#2a364b] bg-[#0d1118] px-2 py-1 font-mono text-xs tabular-nums text-[#f3f6fb] disabled:opacity-40"
            />
            <span>×</span>
          </div>

          {phase === 'running' ? (
            <button
              type="button"
              onClick={handleCashout}
              className="min-w-[200px] whitespace-nowrap rounded-lg bg-emerald-500 px-6 py-2.5 text-sm font-semibold text-[#07140f] hover:bg-emerald-400"
            >
              Cash Out ({formatMoney(Math.round(activeBetRef.current * multiplier))})
            </button>
          ) : (
            <button
              type="button"
              disabled={balance < 1}
              onClick={handleStart}
              className="min-w-[200px] whitespace-nowrap rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-semibold text-[#0b0e14] hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Place Bet ({formatMoney(Math.min(bet, balance))})
            </button>
          )}
        </div>

        {/* Previous Crash Points */}
        {history.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#1d2636] pt-4">
            <span className="text-xs text-[#7d8aa1]">Previous</span>
            {history.map((val, i) => (
              <span
                key={`${val}-${i}`}
                className={`font-mono text-xs font-semibold tabular-nums ${
                  val >= 2 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {val.toFixed(2)}×
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
