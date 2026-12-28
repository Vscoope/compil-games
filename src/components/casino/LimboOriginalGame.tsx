import { useEffect, useRef, useState } from 'react';
import { formatMoney, formatSignedMoney } from '../../lib/storage';
import { playSound } from '../../lib/sound';
import { provablyFairFloats } from '../../lib/provablyFair';
import { OriginalsShell, useProvablyFair } from './OriginalsShell';

interface LimboOriginalGameProps {
  balance: number;
  onSettle: (game: string, wager: number, delta: number, note: string) => void;
  onResetBankroll: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

export function LimboOriginalGame({
  balance,
  onSettle,
  onResetBankroll,
  muted,
  onToggleMute,
}: LimboOriginalGameProps) {
  const { pfState, consumeNonce, rotateSeeds } = useProvablyFair();

  const [betInput, setBetInput] = useState('100');
  const [targetInput, setTargetInput] = useState('2.00');
  const [displayMult, setDisplayMult] = useState(1.0);
  const [resultState, setResultState] = useState<'idle' | 'win' | 'loss'>('idle');
  const [resultMeta, setResultMeta] = useState<{ delta: number; target: number }>({
    delta: 0,
    target: 2,
  });
  const [instant, setInstant] = useState(false);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<{ id: number; mult: number; won: boolean }[]>([]);
  const rafRef = useRef<number>(0);
  const nextIdRef = useRef(1);

  useEffect(() => () => window.cancelAnimationFrame(rafRef.current), []);

  const betAmount = Math.max(1, Math.min(25000, Math.round(Number(betInput) || 100)));
  const targetMult = Math.max(1.01, Math.min(1000000, Math.round((Number(targetInput) || 2) * 100) / 100));
  const winChance = Math.min(98.02, 99 / targetMult);
  const profitOnWin = Math.round(betAmount * targetMult - betAmount);

  const playRound = async () => {
    if (busy || betAmount > balance) return;
    setBusy(true);
    setResultState('idle');

    const { serverSeed, clientSeed, nonce } = consumeNonce();
    const [f] = await provablyFairFloats(serverSeed, clientSeed, nonce, 1);
    // Authentic 1% house-edge crash/limbo curve: floor((0.99 / (1 - f)) * 100) / 100
    const raw = Math.floor((0.99 / Math.max(1e-7, 1 - f)) * 100) / 100;
    const outcome = Math.max(1.0, Math.min(1000000, raw));
    const wager = betAmount;
    const lockedTarget = targetMult;
    const lockedProfit = profitOnWin;
    const won = outcome >= lockedTarget;
    const delta = won ? lockedProfit : -wager;

    const finalize = () => {
      const id = nextIdRef.current++;
      setDisplayMult(outcome);
      setResultMeta({ delta, target: lockedTarget });
      setResultState(won ? 'win' : 'loss');
      setHistory((prev) => [{ id, mult: outcome, won }, ...prev].slice(0, 8));
      onSettle('Limbo', wager, delta, `Target ${lockedTarget.toFixed(2)}× · Hit ${outcome.toFixed(2)}×`);
      playSound(won ? (lockedTarget >= 10 ? 'jackpot' : 'cashout') : 'lose');
      setBusy(false);
    };

    if (instant) {
      finalize();
      return;
    }

    const start = performance.now();
    const duration = 320;
    const anim = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayMult(1 + (outcome - 1) * eased);
      if (t < 1) {
        rafRef.current = window.requestAnimationFrame(anim);
      } else {
        finalize();
      }
    };
    rafRef.current = window.requestAnimationFrame(anim);
  };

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
          <span className="font-mono tabular-nums text-[#b1bad3]">{formatMoney(balance)}</span>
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
        <label className="mb-1.5 block text-xs font-medium text-[#b1bad3]">Profit on Win</label>
        <div className="rounded border border-[#2f4553] bg-[#0f212e] px-3 py-2 font-mono text-sm font-semibold tabular-nums text-[#00e701]">
          {formatSignedMoney(profitOnWin)}
        </div>
      </div>

      {balance < betAmount ? (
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
          disabled={busy}
          onClick={playRound}
          className="w-full rounded bg-[#00e701] py-3.5 text-sm font-bold text-[#013e01] transition-colors hover:bg-[#1fff20] active:scale-[0.99] disabled:opacity-45"
        >
          Bet
        </button>
      )}
    </>
  );

  return (
    <OriginalsShell
      title="Limbo"
      subtitle="Target multiplier · 99% RTP · HMAC-SHA256 fair"
      sidebar={sidebar}
      pfState={pfState}
      onRotateSeeds={rotateSeeds}
      muted={muted}
      onToggleMute={onToggleMute}
      instant={instant}
      onToggleInstant={() => setInstant((v) => !v)}
    >
      <div className="flex w-full max-w-[640px] flex-1 flex-col justify-between gap-8">
        <div className="flex min-h-[28px] flex-wrap justify-end gap-1.5">
          {history.map((h) => (
            <span
              key={h.id}
              className={`rounded-full px-2.5 py-1 font-mono text-xs font-bold tabular-nums ${
                h.won ? 'bg-[#00e701] text-[#013e01]' : 'bg-[#213743] text-[#d5dceb]'
              }`}
            >
              {h.mult.toFixed(2)}×
            </span>
          ))}
        </div>

        <div className="my-auto text-center">
          <div
            className={`font-mono text-6xl font-bold tabular-nums transition-colors sm:text-8xl ${
              resultState === 'win'
                ? 'text-[#00e701]'
                : resultState === 'loss'
                  ? 'text-[#ed4163]'
                  : 'text-white'
            }`}
          >
            {displayMult.toFixed(2)}×
          </div>
          {resultState !== 'idle' && (
            <div className={`mt-2 text-sm font-semibold ${resultState === 'win' ? 'text-[#00e701]' : 'text-[#ed4163]'}`}>
              {resultState === 'win'
                ? `Hit ${formatSignedMoney(resultMeta.delta)}`
                : `Missed ${resultMeta.target.toFixed(2)}× target`}
            </div>
          )}
        </div>

        <div className="grid gap-3 rounded-lg border border-[#2f4553] bg-[#213743] p-4 sm:grid-cols-2">
          <div>
            <label htmlFor="limbo-target" className="mb-1 block text-xs font-medium text-[#b1bad3]">
              Target Multiplier
            </label>
            <input
              id="limbo-target"
              type="number"
              min={1.01}
              max={1000000}
              step={0.1}
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              className="w-full rounded bg-[#0f212e] px-3 py-2 font-mono text-sm font-bold tabular-nums text-white focus:outline-none focus:ring-1 focus:ring-[#557086]"
            />
          </div>
          <div>
            <div className="mb-1 text-xs font-medium text-[#b1bad3]">Win Chance</div>
            <div className="rounded bg-[#0f212e] px-3 py-2 font-mono text-sm font-bold tabular-nums text-white">
              {winChance.toFixed(4)}%
            </div>
          </div>
        </div>
      </div>
    </OriginalsShell>
  );
}
