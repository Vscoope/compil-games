import { useRef, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { formatMoney, formatSignedMoney } from '../../lib/storage';
import { playSound } from '../../lib/sound';
import { provablyFairFloats } from '../../lib/provablyFair';
import { OriginalsShell, useProvablyFair } from './OriginalsShell';

interface DiceOriginalGameProps {
  balance: number;
  onSettle: (game: string, wager: number, delta: number, note: string) => void;
  onResetBankroll: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

export function DiceOriginalGame({
  balance,
  onSettle,
  onResetBankroll,
  muted,
  onToggleMute,
}: DiceOriginalGameProps) {
  const { pfState, consumeNonce, rotateSeeds } = useProvablyFair();

  const [betInput, setBetInput] = useState('100');
  const [target, setTarget] = useState(50.5);
  const [mode, setMode] = useState<'over' | 'under'>('over');
  const [lastRoll, setLastRoll] = useState<{ value: number; won: boolean } | null>(null);
  const [history, setHistory] = useState<{ id: number; value: number; won: boolean }[]>([]);
  const [rolling, setRolling] = useState(false);
  const nextIdRef = useRef(1);

  const betAmount = Math.max(1, Math.min(25000, Math.round(Number(betInput) || 100)));
  const winChance = mode === 'over' ? 100 - target : target;
  const clampedChance = Math.max(2, Math.min(98, winChance));
  const multiplier = Math.round((99 / clampedChance) * 10000) / 10000;
  const profitOnWin = Math.round(betAmount * multiplier - betAmount);

  const roll = async () => {
    if (rolling || betAmount > balance) return;
    setRolling(true);
    const { serverSeed, clientSeed, nonce } = consumeNonce();
    const [f] = await provablyFairFloats(serverSeed, clientSeed, nonce, 1);
    const value = Math.floor(f * 10001) / 100; // 0.00 - 100.00
    const won = mode === 'over' ? value > target : value < target;
    const delta = won ? profitOnWin : -betAmount;

    const id = nextIdRef.current++;
    setLastRoll({ value, won });
    setHistory((prev) => [{ id, value, won }, ...prev].slice(0, 8));
    onSettle('Dice', betAmount, delta, `${mode === 'over' ? '>' : '<'} ${target.toFixed(2)} · Rolled ${value.toFixed(2)}`);
    playSound(won ? 'cashout' : 'lose');
    setRolling(false);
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
          <span className="font-medium text-[#9ca3af]">Bet Amount</span>
          <span className="font-mono tabular-nums text-[#9ca3af]">{formatMoney(balance)}</span>
        </div>
        <div className="flex items-stretch overflow-hidden rounded bg-[#090b0e] ring-1 ring-[#262b36]">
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
            className="border-l border-[#262b36] bg-[#15181e] px-3 text-xs font-semibold text-[#e2e5ea] hover:bg-[#262b36]"
          >
            ½
          </button>
          <button
            type="button"
            onClick={() => setScaled(2)}
            className="border-l border-[#262b36] bg-[#15181e] px-3 text-xs font-semibold text-[#e2e5ea] hover:bg-[#262b36]"
          >
            2×
          </button>
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-[#9ca3af]">Profit on Win</label>
        <div className="rounded border border-[#262b36] bg-[#090b0e] px-3 py-2 font-mono text-sm font-semibold tabular-nums text-[#34d399]">
          {formatSignedMoney(profitOnWin)}
        </div>
      </div>

      {balance < betAmount ? (
        <button
          type="button"
          onClick={onResetBankroll}
          className="w-full rounded bg-[#2563eb] py-3.5 text-sm font-bold text-[#ffffff] hover:bg-[#3b82f6]"
        >
          New Life ($10,000)
        </button>
      ) : (
        <button
          type="button"
          disabled={rolling}
          onClick={roll}
          className="w-full rounded bg-[#2563eb] py-3.5 text-sm font-bold text-[#ffffff] transition-colors hover:bg-[#3b82f6] active:scale-[0.99] disabled:opacity-45"
        >
          Roll Dice
        </button>
      )}
    </>
  );

  return (
    <OriginalsShell
      title="Dice"
      subtitle="0.00–100.00 · 1% edge · HMAC-SHA256 fair"
      sidebar={sidebar}
      pfState={pfState}
      onRotateSeeds={rotateSeeds}
      muted={muted}
      onToggleMute={onToggleMute}
    >
      <div className="w-full max-w-[640px] space-y-10">
        {/* Recent roll history pills */}
        <div className="flex min-h-[28px] flex-wrap justify-end gap-1.5">
          {history.map((h) => (
            <span
              key={h.id}
              className={`rounded-full px-2.5 py-1 font-mono text-xs font-bold tabular-nums ${
                h.won ? 'bg-[#2563eb] text-[#ffffff]' : 'bg-[#15181e] text-[#e2e5ea]'
              }`}
            >
              {h.value.toFixed(2)}
            </span>
          ))}
        </div>

        {/* Iconic Horizontal Slider Bar */}
        <div className="relative pt-12">
          {/* Animated Roll Marker */}
          {lastRoll && (
            <div
              className="absolute top-0 -translate-x-1/2 transition-all duration-200"
              style={{ left: `${lastRoll.value}%` }}
            >
              <div
                className={`rounded-md px-2.5 py-1 font-mono text-sm font-bold tabular-nums shadow-lg ring-2 ${
                  lastRoll.won
                    ? 'bg-[#090b0e] text-[#34d399] ring-[#10b981]'
                    : 'bg-[#090b0e] text-[#ed4163] ring-[#ed4163]'
                }`}
              >
                {lastRoll.value.toFixed(2)}
              </div>
            </div>
          )}

          <div className="relative rounded-full bg-[#262b36] p-2.5 shadow-inner">
            <div className="relative h-3 w-full overflow-hidden rounded-full bg-[#e9113c]">
              <div
                className="h-full bg-[#2563eb]"
                style={
                  mode === 'under'
                    ? { width: `${target}%` }
                    : { width: `${100 - target}%`, marginLeft: `${target}%` }
                }
              />
            </div>
            <input
              type="range"
              min={2}
              max={98}
              step={0.5}
              value={target}
              onChange={(e) => setTarget(Number(e.target.value))}
              aria-label="Target roll value"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
            <div
              className="pointer-events-none absolute top-1/2 h-6 w-5 -translate-x-1/2 -translate-y-1/2 rounded bg-[#2563eb] shadow-md ring-2 ring-white"
              style={{ left: `${target}%` }}
            />
          </div>

          <div className="mt-2.5 flex justify-between font-mono text-xs tabular-nums text-[#9ca3af]">
            <span>0</span>
            <span>25</span>
            <span>50</span>
            <span>75</span>
            <span>100</span>
          </div>
        </div>

        {/* Linked Multiplier / Roll Over-Under / Win Chance Readouts */}
        <div className="grid gap-3 rounded-lg border border-[#262b36] bg-[#15181e] p-4 sm:grid-cols-3">
          <div>
            <div className="mb-1 text-xs font-medium text-[#9ca3af]">Multiplier</div>
            <div className="rounded bg-[#090b0e] px-3 py-2 font-mono text-sm font-bold tabular-nums text-white">
              {multiplier.toFixed(4)}×
            </div>
          </div>

          <div>
            <div className="mb-1 text-xs font-medium text-[#9ca3af]">
              {mode === 'over' ? 'Roll Over' : 'Roll Under'}
            </div>
            <button
              type="button"
              onClick={() => setMode((m) => (m === 'over' ? 'under' : 'over'))}
              className="flex w-full items-center justify-between rounded bg-[#090b0e] px-3 py-2 font-mono text-sm font-bold tabular-nums text-white hover:bg-[#161a21]"
            >
              <span>{target.toFixed(2)}</span>
              <ArrowLeftRight className="h-4 w-4 text-[#34d399]" />
            </button>
          </div>

          <div>
            <div className="mb-1 text-xs font-medium text-[#9ca3af]">Win Chance</div>
            <div className="rounded bg-[#090b0e] px-3 py-2 font-mono text-sm font-bold tabular-nums text-white">
              {clampedChance.toFixed(2)}%
            </div>
          </div>
        </div>
      </div>
    </OriginalsShell>
  );
}
