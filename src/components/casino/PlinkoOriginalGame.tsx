import { useCallback, useEffect, useRef, useState } from 'react';
import { formatMoney, formatSignedMoney } from '../../lib/storage';
import { playSound } from '../../lib/sound';
import { provablyFairFloats } from '../../lib/provablyFair';
import { OriginalsShell, useProvablyFair } from './OriginalsShell';

interface PlinkoOriginalGameProps {
  balance: number;
  onSettle: (game: string, wager: number, delta: number, note: string) => void;
  onResetBankroll: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

type RiskLevel = 'low' | 'medium' | 'high';
type RowCount = 8 | 12 | 16;

// Authentic Plinko multiplier tables (symmetric around center)
const MULTIPLIERS: Record<RowCount, Record<RiskLevel, number[]>> = {
  8: {
    low: [5.6, 2.1, 1.1, 1, 0.5, 1, 1.1, 2.1, 5.6],
    medium: [13, 3, 1.3, 0.7, 0.4, 0.7, 1.3, 3, 13],
    high: [29, 4, 1.5, 0.3, 0.2, 0.3, 1.5, 4, 29],
  },
  12: {
    low: [10, 3, 1.6, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 1.6, 3, 10],
    medium: [33, 11, 4, 2, 1.1, 0.6, 0.3, 0.6, 1.1, 2, 4, 11, 33],
    high: [170, 24, 8.1, 2, 0.7, 0.2, 0.2, 0.2, 0.7, 2, 8.1, 24, 170],
  },
  16: {
    low: [16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1, 0.5, 1, 1.1, 1.2, 1.4, 1.4, 2, 9, 16],
    medium: [110, 41, 10, 5, 3, 1.5, 1, 0.5, 0.3, 0.5, 1, 1.5, 3, 5, 10, 41, 110],
    high: [1000, 130, 26, 9, 4, 2, 0.2, 0.2, 0.2, 0.2, 0.2, 2, 4, 9, 26, 130, 1000],
  },
};

function bucketColor(mult: number, maxMult: number): string {
  const ratio = mult / maxMult;
  if (ratio >= 0.4) return '#e9113c';
  if (ratio >= 0.12) return '#ff6a00';
  if (ratio >= 0.04) return '#ff9d00';
  if (mult >= 1) return '#f5c400';
  return '#e6a800';
}

interface ActiveBall {
  id: number;
  path: number[]; // 0=left, 1=right per row
  progress: number; // 0..rows
  bet: number;
  mult: number;
  color: string;
}

export function PlinkoOriginalGame({
  balance,
  onSettle,
  onResetBankroll,
  muted,
  onToggleMute,
}: PlinkoOriginalGameProps) {
  const { pfState, consumeNonce, rotateSeeds } = useProvablyFair();

  const [betInput, setBetInput] = useState('100');
  const [risk, setRisk] = useState<RiskLevel>('medium');
  const [rows, setRows] = useState<RowCount>(16);
  const [instant, setInstant] = useState(false);
  const [recentHits, setRecentHits] = useState<{ id: number; mult: number; profit: number }[]>([]);
  const [inFlightTotal, setInFlightTotal] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ballsRef = useRef<ActiveBall[]>([]);
  const hitGlowRef = useRef<Map<number, number>>(new Map());
  const nextIdRef = useRef(1);
  const inFlightRef = useRef(0);
  const scheduleFrameRef = useRef<() => void>(() => {});
  const onSettleRef = useRef(onSettle);
  const rowsRef = useRef<RowCount>(rows);
  const riskRef = useRef<RiskLevel>(risk);

  useEffect(() => {
    onSettleRef.current = onSettle;
  }, [onSettle]);
  useEffect(() => {
    rowsRef.current = rows;
    scheduleFrameRef.current();
  }, [rows]);
  useEffect(() => {
    riskRef.current = risk;
    scheduleFrameRef.current();
  }, [risk]);

  const betAmount = Math.max(1, Math.min(25000, Math.round(Number(betInput) || 100)));
  const buckets = MULTIPLIERS[rows][risk];

  const dropBall = useCallback(async () => {
    const wager = betAmount;
    if (wager > balance - inFlightRef.current) return;
    inFlightRef.current += wager;
    setInFlightTotal(inFlightRef.current);

    const curRows = rowsRef.current;
    const curRisk = riskRef.current;
    const curBuckets = MULTIPLIERS[curRows][curRisk];

    const { serverSeed, clientSeed, nonce } = consumeNonce();
    const floats = await provablyFairFloats(serverSeed, clientSeed, nonce, curRows);
    const path: number[] = floats.map((f) => (f < 0.5 ? 0 : 1));
    const bucketIdx = path.reduce<number>((a, b) => a + b, 0);
    const mult = curBuckets[bucketIdx];
    const id = nextIdRef.current++;

    playSound('click');

    if (instant) {
      inFlightRef.current = Math.max(0, inFlightRef.current - wager);
      setInFlightTotal(inFlightRef.current);
      const payout = Math.round(wager * mult);
      const delta = payout - wager;
      hitGlowRef.current.set(bucketIdx, 1);
      scheduleFrameRef.current();
      setRecentHits((prev) => [{ id, mult, profit: delta }, ...prev].slice(0, 6));
      onSettleRef.current('Plinko', wager, delta, `${curRows}r ${curRisk} · ${mult}×`);
      playSound(mult >= 10 ? 'jackpot' : mult >= 1 ? 'cashout' : 'click');
      return;
    }

    ballsRef.current.push({
      id,
      path,
      progress: 0,
      bet: wager,
      mult,
      color: mult >= 10 ? '#00e701' : '#ffc800',
    });
    scheduleFrameRef.current();
  }, [balance, betAmount, consumeNonce, instant]);

  // On-demand 60fps Canvas Pegboard Renderer (sleeps when idle)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      rafId = 0;
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const curRows = rowsRef.current;
      const curBuckets = MULTIPLIERS[curRows][riskRef.current];
      const maxMult = Math.max(...curBuckets);

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 560;
      const cssH = canvas.clientHeight || 420;
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      const padTop = 28;
      const padBottom = 46;
      const usableH = cssH - padTop - padBottom;
      const rowGap = usableH / curRows;
      const maxCols = curRows + 2;
      const colGap = Math.min((cssW - 36) / maxCols, rowGap * 1.18);
      const cx = cssW / 2;
      const pegRadius = curRows === 16 ? 3.2 : curRows === 12 ? 3.8 : 4.6;

      // Draw pegs
      ctx.fillStyle = '#ffffff';
      for (let r = 0; r < curRows; r++) {
        const pegsInRow = r + 3;
        const y = padTop + r * rowGap;
        const startX = cx - ((pegsInRow - 1) * colGap) / 2;
        for (let i = 0; i < pegsInRow; i++) {
          ctx.beginPath();
          ctx.arc(startX + i * colGap, y, pegRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Advance & draw active balls
      const remaining: ActiveBall[] = [];
      for (const ball of ballsRef.current) {
        ball.progress += dt * (curRows === 16 ? 7.2 : 5.6);
        if (ball.progress >= curRows) {
          const bIdx = ball.path.reduce((a, b) => a + b, 0);
          const payout = Math.round(ball.bet * ball.mult);
          const delta = payout - ball.bet;
          hitGlowRef.current.set(bIdx, 1);
          inFlightRef.current = Math.max(0, inFlightRef.current - ball.bet);
          setInFlightTotal(inFlightRef.current);
          setRecentHits((prev) => [{ id: ball.id, mult: ball.mult, profit: delta }, ...prev].slice(0, 6));
          onSettleRef.current('Plinko', ball.bet, delta, `${curRows}r ${riskRef.current} · ${ball.mult}×`);
          playSound(ball.mult >= 10 ? 'jackpot' : ball.mult >= 1 ? 'cashout' : 'click');
          continue;
        }

        const stepIdx = Math.floor(ball.progress);
        const frac = ball.progress - stepIdx;
        let rightsBefore = 0;
        for (let i = 0; i < stepIdx; i++) rightsBefore += ball.path[i];
        const dir = ball.path[stepIdx];
        const xOffsetSteps = rightsBefore + frac * dir - (stepIdx + frac) / 2;
        const bx = cx + xOffsetSteps * colGap;
        const arc = -Math.sin(frac * Math.PI) * (rowGap * 0.24);
        const by = padTop + (stepIdx + frac) * rowGap + arc;

        ctx.beginPath();
        ctx.arc(bx, by, curRows === 16 ? 5.5 : 6.8, 0, Math.PI * 2);
        ctx.fillStyle = ball.color;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#0f212e';
        ctx.stroke();

        remaining.push(ball);
      }
      ballsRef.current = remaining;

      // Draw multiplier buckets along the bottom
      const bucketCount = curBuckets.length;
      const bucketY = cssH - 34;
      const bucketW = colGap - 3;
      const bucketStartX = cx - (bucketCount * colGap) / 2 + 1.5;
      let hasGlow = false;

      for (let i = 0; i < bucketCount; i++) {
        const glow = hitGlowRef.current.get(i) || 0;
        if (glow > 0) {
          const nextGlow = Math.max(0, glow - dt * 2.8);
          if (nextGlow > 0) {
            hitGlowRef.current.set(i, nextGlow);
            hasGlow = true;
          } else {
            hitGlowRef.current.delete(i);
          }
        }

        const x = bucketStartX + i * colGap;
        const yBounce = glow * 5;
        ctx.fillStyle = bucketColor(curBuckets[i], maxMult);
        ctx.beginPath();
        ctx.roundRect(x, bucketY + yBounce, bucketW, 26, 4);
        ctx.fill();

        if (glow > 0.05) {
          ctx.strokeStyle = `rgba(255,255,255,${glow})`;
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        ctx.fillStyle = '#0f212e';
        ctx.font = `700 ${curRows === 16 ? 9 : 11}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const label = curBuckets[i] >= 100 ? `${curBuckets[i]}` : `${curBuckets[i]}×`;
        ctx.fillText(label, x + bucketW / 2, bucketY + yBounce + 13.5);
      }

      if (ballsRef.current.length > 0 || hasGlow) {
        rafId = window.requestAnimationFrame(frame);
      }
    };

    const scheduleFrame = () => {
      if (rafId === 0) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(frame);
      }
    };

    scheduleFrameRef.current = scheduleFrame;
    scheduleFrame();

    const onResize = () => scheduleFrame();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      scheduleFrameRef.current = () => {};
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const setScaled = (factor: number) => {
    const next = Math.max(10, Math.min(balance > 0 ? balance : 25000, Math.round(betAmount * factor)));
    setBetInput(String(next));
    playSound('chip');
  };

  const sidebar = (
    <>
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-medium text-[#b1bad3]">Bet Amount</span>
          <span className="font-mono tabular-nums text-[#b1bad3]">
            {formatMoney(Math.max(0, balance - inFlightTotal))}
          </span>
        </div>
        <div className="flex items-stretch overflow-hidden rounded bg-[#0f212e] ring-1 ring-[#2f4553]">
          <input
            type="number"
            min={10}
            max={25000}
            step={10}
            value={betInput}
            onChange={(e) => setBetInput(e.target.value)}
            className="w-full bg-transparent px-3 py-2 font-mono text-sm font-semibold tabular-nums text-white focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setScaled(0.5)}
            className="border-l border-[#2f4553] bg-[#213743] px-3 text-xs font-semibold text-[#d5dceb] hover:bg-[#2f4553]"
          >
            ½
          </button>
          <button
            type="button"
            onClick={() => setScaled(2)}
            className="border-l border-[#2f4553] bg-[#213743] px-3 text-xs font-semibold text-[#d5dceb] hover:bg-[#2f4553]"
          >
            2×
          </button>
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-[#b1bad3]">Risk</label>
        <div className="grid grid-cols-3 gap-1 rounded bg-[#0f212e] p-1">
          {(['low', 'medium', 'high'] as RiskLevel[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setRisk(lvl)}
              className={`rounded py-1.5 text-xs font-semibold capitalize transition-colors ${
                risk === lvl ? 'bg-[#2f4553] text-white' : 'text-[#b1bad3] hover:text-white'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-[#b1bad3]">Rows</label>
        <div className="grid grid-cols-3 gap-1 rounded bg-[#0f212e] p-1">
          {([8, 12, 16] as RowCount[]).map((cnt) => (
            <button
              key={cnt}
              type="button"
              disabled={inFlightTotal > 0}
              onClick={() => setRows(cnt)}
              className={`rounded py-1.5 font-mono text-xs font-semibold tabular-nums transition-colors disabled:opacity-40 ${
                rows === cnt ? 'bg-[#2f4553] text-white' : 'text-[#b1bad3] hover:text-white'
              }`}
            >
              {cnt}
            </button>
          ))}
        </div>
      </div>

      {balance - inFlightTotal < betAmount && inFlightTotal === 0 ? (
        <button
          type="button"
          onClick={onResetBankroll}
          className="w-full rounded bg-[#00e701] py-3.5 text-sm font-bold text-[#013e01] hover:bg-[#1fff20]"
        >
          New Life ($10,000)
        </button>
      ) : (
        <button
          type="button"
          disabled={balance - inFlightTotal < betAmount}
          onClick={dropBall}
          className="w-full rounded bg-[#00e701] py-3.5 text-sm font-bold text-[#013e01] transition-colors hover:bg-[#1fff20] active:scale-[0.99] disabled:opacity-45"
        >
          Drop Ball
        </button>
      )}

      <div className="mt-auto space-y-1.5 rounded bg-[#0f212e] p-3 text-xs">
        <div className="flex justify-between text-[#879cb0]">
          <span>Max Bucket</span>
          <span className="font-mono font-bold text-amber-300">{Math.max(...buckets)}×</span>
        </div>
        {recentHits.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-1">
            {recentHits.map((h) => (
              <span
                key={h.id}
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                  h.mult >= 10
                    ? 'bg-[#e9113c]/30 text-[#ff6b86]'
                    : h.mult >= 1
                      ? 'bg-[#00e701]/20 text-[#00e701]'
                      : 'bg-[#213743] text-[#b1bad3]'
                }`}
                title={formatSignedMoney(h.profit)}
              >
                {h.mult}×
              </span>
            ))}
          </div>
        )}
      </div>
    </>
  );

  return (
    <OriginalsShell
      title="Plinko"
      subtitle={`${rows} rows · ${risk} risk · up to ${Math.max(...buckets)}×`}
      sidebar={sidebar}
      pfState={pfState}
      onRotateSeeds={rotateSeeds}
      muted={muted}
      onToggleMute={onToggleMute}
      instant={instant}
      onToggleInstant={() => setInstant((v) => !v)}
    >
      <div className="w-full max-w-[600px]">
        <canvas ref={canvasRef} className="block h-[420px] w-full" />
      </div>
    </OriginalsShell>
  );
}
