import { useRef, useState } from 'react';
import { Bomb, Star } from 'lucide-react';
import { formatMoney, formatSignedMoney } from '../../lib/storage';
import { playSound } from '../../lib/sound';
import { provablyFairFloats } from '../../lib/provablyFair';
import { OriginalsShell, useProvablyFair } from './OriginalsShell';

interface TowersOriginalGameProps {
  balance: number;
  onSettle: (game: string, wager: number, delta: number, note: string) => void;
  onResetBankroll: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

type TowerDiff = 'easy' | 'medium' | 'hard';

const DIFF_CONFIG: Record<TowerDiff, { cols: number; safe: number; label: string }> = {
  easy: { cols: 4, safe: 3, label: 'Easy' },
  medium: { cols: 3, safe: 2, label: 'Medium' },
  hard: { cols: 2, safe: 1, label: 'Hard' },
};

const FLOORS = 8;

function towerMultiplier(diff: TowerDiff, clearedFloors: number): number {
  if (clearedFloors <= 0) return 1;
  const { cols, safe } = DIFF_CONFIG[diff];
  const raw = 0.99 * Math.pow(cols / safe, clearedFloors);
  return Math.floor(raw * 100) / 100;
}

export function TowersOriginalGame({
  balance,
  onSettle,
  onResetBankroll,
  muted,
  onToggleMute,
}: TowersOriginalGameProps) {
  const { pfState, consumeNonce, rotateSeeds } = useProvablyFair();

  const [betInput, setBetInput] = useState('100');
  const [diff, setDiff] = useState<TowerDiff>('easy');
  const [active, setActive] = useState(false);
  const [activeBet, setActiveBet] = useState(0);
  const [currentFloor, setCurrentFloor] = useState(0); // 0 = bottom floor
  const [traps, setTraps] = useState<number[]>([]); // trap col per floor
  const [pickedCols, setPickedCols] = useState<number[]>([]);
  const [ended, setEnded] = useState<{ won: boolean; mult: number; delta: number } | null>(null);
  const startingRef = useRef(false);

  const cfg = DIFF_CONFIG[diff];
  const betAmount = Math.max(1, Math.min(25000, Math.round(Number(betInput) || 100)));
  const currentMult = active ? towerMultiplier(diff, currentFloor) : 1;
  const cashoutAmt = Math.round(activeBet * currentMult);

  const startRun = async () => {
    if (active || startingRef.current || betAmount > balance) return;
    startingRef.current = true;
    try {
      const { serverSeed, clientSeed, nonce } = consumeNonce();
      const floats = await provablyFairFloats(serverSeed, clientSeed, nonce, FLOORS);
      const trapCols = floats.map((f) => Math.floor(f * cfg.cols));

      setTraps(trapCols);
      setPickedCols([]);
      setCurrentFloor(0);
      setActiveBet(betAmount);
      setEnded(null);
      setActive(true);
      playSound('chip');
    } finally {
      startingRef.current = false;
    }
  };

  const cashOut = () => {
    if (!active || currentFloor === 0) return;
    const payout = Math.round(activeBet * currentMult);
    const delta = payout - activeBet;
    setActive(false);
    setEnded({ won: true, mult: currentMult, delta });
    onSettle('Towers', activeBet, delta, `${cfg.label} · Floor ${currentFloor} · ${currentMult.toFixed(2)}×`);
    playSound(currentMult >= 5 ? 'jackpot' : 'cashout');
  };

  const pickTile = (floorIdx: number, colIdx: number) => {
    if (!active || floorIdx !== currentFloor) return;
    const nextPicks = [...pickedCols, colIdx];
    setPickedCols(nextPicks);

    if (traps[floorIdx] === colIdx) {
      setActive(false);
      setEnded({ won: false, mult: 0, delta: -activeBet });
      onSettle('Towers', activeBet, -activeBet, `Trap on floor ${floorIdx + 1}`);
      playSound('lose');
      return;
    }

    const nextFloor = floorIdx + 1;
    setCurrentFloor(nextFloor);
    playSound('reveal');

    if (nextFloor >= FLOORS) {
      const topMult = towerMultiplier(diff, FLOORS);
      const payout = Math.round(activeBet * topMult);
      const delta = payout - activeBet;
      setActive(false);
      setEnded({ won: true, mult: topMult, delta });
      onSettle('Towers', activeBet, delta, `Cleared all ${FLOORS} floors · ${topMult.toFixed(2)}×`);
      playSound('jackpot');
    }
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
          <span className="font-mono tabular-nums text-[#b1bad3]">
            {formatMoney(active ? Math.max(0, balance - activeBet) : balance)}
          </span>
        </div>
        <div className="flex items-stretch overflow-hidden rounded bg-[#0f212e] ring-1 ring-[#2f4553]">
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
            className="border-l border-[#2f4553] bg-[#213743] px-3 text-xs font-semibold text-[#d5dceb] hover:bg-[#2f4553] disabled:opacity-40"
          >
            ½
          </button>
          <button
            type="button"
            disabled={active}
            onClick={() => setScaled(2)}
            className="border-l border-[#2f4553] bg-[#213743] px-3 text-xs font-semibold text-[#d5dceb] hover:bg-[#2f4553] disabled:opacity-40"
          >
            2×
          </button>
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-[#b1bad3]">Difficulty</label>
        <div className="grid grid-cols-3 gap-1 rounded bg-[#0f212e] p-1">
          {(['easy', 'medium', 'hard'] as TowerDiff[]).map((d) => (
            <button
              key={d}
              type="button"
              disabled={active}
              onClick={() => {
                setDiff(d);
                setEnded(null);
                setPickedCols([]);
              }}
              className={`rounded py-1.5 text-xs font-semibold transition-colors disabled:opacity-40 ${
                diff === d ? 'bg-[#2f4553] text-white' : 'text-[#b1bad3] hover:text-white'
              }`}
            >
              {DIFF_CONFIG[d].label}
            </button>
          ))}
        </div>
      </div>

      {!active && balance < betAmount ? (
        <button
          type="button"
          onClick={onResetBankroll}
          className="w-full rounded bg-[#00e701] py-3.5 text-sm font-bold text-[#013e01] hover:bg-[#1fff20]"
        >
          New Life ($10,000)
        </button>
      ) : active ? (
        <button
          type="button"
          disabled={currentFloor === 0}
          onClick={cashOut}
          className="w-full rounded bg-[#00e701] py-3.5 text-sm font-bold text-[#013e01] hover:bg-[#1fff20] disabled:opacity-45"
        >
          Cashout {currentFloor > 0 ? `${formatMoney(cashoutAmt)} (${currentMult.toFixed(2)}×)` : ''}
        </button>
      ) : (
        <button
          type="button"
          onClick={startRun}
          className="w-full rounded bg-[#00e701] py-3.5 text-sm font-bold text-[#013e01] hover:bg-[#1fff20]"
        >
          Bet
        </button>
      )}

      {ended && !active && (
        <div className="mt-auto rounded bg-[#0f212e] p-3 text-xs">
          <div className="flex justify-between">
            <span className="text-[#879cb0]">Result</span>
            <span className={`font-mono font-bold tabular-nums ${ended.won ? 'text-[#00e701]' : 'text-[#ed4163]'}`}>
              {ended.won ? `${ended.mult.toFixed(2)}×` : 'Hit Trap'}
            </span>
          </div>
          <div className="mt-1 flex justify-between">
            <span className="text-[#879cb0]">Profit</span>
            <span className={`font-mono font-bold tabular-nums ${ended.delta >= 0 ? 'text-[#00e701]' : 'text-[#ed4163]'}`}>
              {formatSignedMoney(ended.delta)}
            </span>
          </div>
        </div>
      )}
    </>
  );

  return (
    <OriginalsShell
      title="Towers"
      subtitle={`8 floors · ${cfg.safe}/${cfg.cols} safe · up to ${towerMultiplier(diff, FLOORS).toFixed(2)}×`}
      sidebar={sidebar}
      pfState={pfState}
      onRotateSeeds={rotateSeeds}
      muted={muted}
      onToggleMute={onToggleMute}
    >
      <div className="w-full max-w-[460px] space-y-2 rounded-lg border border-[#2f4553] bg-[#1a2c38] p-3 sm:p-4">
        {Array.from({ length: FLOORS }, (_, idx) => FLOORS - 1 - idx).map((floorIdx) => {
          const isCurrent = active && floorIdx === currentFloor;
          const isPicked = pickedCols[floorIdx] !== undefined;
          const floorMult = towerMultiplier(diff, floorIdx + 1);

          return (
            <div key={floorIdx} className="flex items-center gap-2.5">
              <div
                className={`w-14 shrink-0 text-right font-mono text-[11px] font-semibold tabular-nums ${
                  isCurrent ? 'text-[#00e701]' : isPicked ? 'text-white' : 'text-[#879cb0]'
                }`}
              >
                {floorMult.toFixed(2)}×
              </div>

              <div
                className="grid flex-1 gap-2"
                style={{ gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))` }}
              >
                {Array.from({ length: cfg.cols }, (_, colIdx) => {
                  const pickedHere = pickedCols[floorIdx] === colIdx;
                  const isTrap = traps[floorIdx] === colIdx;
                  const revealEnd = !active && ended !== null;

                  return (
                    <button
                      key={colIdx}
                      type="button"
                      disabled={!isCurrent}
                      onClick={() => pickTile(floorIdx, colIdx)}
                      className={`flex h-11 items-center justify-center rounded border-b-2 transition-colors ${
                        pickedHere && isTrap
                          ? 'border-[#8f0a25] bg-[#e9113c]/30 text-[#ff5a7a]'
                          : pickedHere
                            ? 'border-[#009901] bg-[#0a3019] text-[#00e701]'
                            : revealEnd && isTrap
                              ? 'border-[#1d2d39] bg-[#0f212e] text-[#ed4163]/65'
                              : isCurrent
                                ? 'border-[#1f394a] bg-[#2f4553] hover:bg-[#3d5768]'
                                : 'border-[#172834] bg-[#213743]/70'
                      } disabled:cursor-default`}
                    >
                      {pickedHere && isTrap ? (
                        <Bomb className="h-4 w-4" />
                      ) : pickedHere ? (
                        <Star className="h-4 w-4 fill-current" />
                      ) : revealEnd && isTrap ? (
                        <Bomb className="h-3.5 w-3.5" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </OriginalsShell>
  );
}
