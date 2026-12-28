import { useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { createDeck, rankLabel, type PlayingCardData } from '../../lib/cards';
import { formatMoney, formatSignedMoney } from '../../lib/storage';
import { playSound } from '../../lib/sound';
import { BankrollBar } from './BankrollBar';
import { PlayingCard } from './PlayingCard';

interface HiLoGameProps {
  balance: number;
  onSettle: (game: string, wager: number, delta: number, note: string) => void;
  onResetBankroll: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

type Phase = 'idle' | 'playing' | 'won' | 'lost';

function calcMultiplier(currentRank: number, guess: 'higher' | 'lower'): number {
  // Exact 13-rank distribution with 3% house edge
  const count = guess === 'higher' ? 14 - currentRank : currentRank - 2;
  if (count <= 0) return 0;
  const prob = count / 13;
  return Math.max(1.08, Math.floor((0.97 / prob) * 100) / 100);
}

export function HiLoGame({
  balance,
  onSettle,
  onResetBankroll,
  muted,
  onToggleMute,
}: HiLoGameProps) {
  const deckRef = useRef<PlayingCardData[]>([]);
  const [bet, setBet] = useState(100);
  const [activeBet, setActiveBet] = useState(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [trail, setTrail] = useState<PlayingCardData[]>([]);
  const [currentMult, setCurrentMult] = useState(1.0);
  const [message, setMessage] = useState<string | null>(null);
  const [lastDelta, setLastDelta] = useState(0);

  const drawCard = (): PlayingCardData => {
    if (deckRef.current.length < 5) deckRef.current = createDeck(2);
    return deckRef.current.pop()!;
  };

  const handleStart = () => {
    const wager = Math.min(bet, balance);
    if (wager <= 0) return;
    deckRef.current = createDeck(2);
    const first = drawCard();
    setTrail([first]);
    setActiveBet(wager);
    setCurrentMult(1.0);
    setMessage(null);
    setLastDelta(0);
    setPhase('playing');
    playSound('card');
  };

  const currentCard = trail[trail.length - 1];

  const higherMult = useMemo(
    () => (currentCard ? calcMultiplier(currentCard.rank, 'higher') : 0),
    [currentCard],
  );
  const lowerMult = useMemo(
    () => (currentCard ? calcMultiplier(currentCard.rank, 'lower') : 0),
    [currentCard],
  );

  const handleGuess = (guess: 'higher' | 'lower') => {
    if (phase !== 'playing' || !currentCard) return;
    const stepMult = guess === 'higher' ? higherMult : lowerMult;
    if (stepMult <= 0) return;

    const next = drawCard();
    setTrail((prev) => [...prev.slice(-5), next]);
    playSound('card');

    if (next.rank === currentCard.rank) {
      setMessage(`Tie on ${rankLabel(next.rank)} — streak preserved`);
      playSound('mismatch');
      return;
    }

    const correct =
      guess === 'higher' ? next.rank > currentCard.rank : next.rank < currentCard.rank;

    if (correct) {
      const nextMult = Math.floor(currentMult * stepMult * 100) / 100;
      setCurrentMult(nextMult);
      setMessage(`Correct — ${rankLabel(next.rank)} (${nextMult.toFixed(2)}×)`);
      playSound('merge');
    } else {
      const wager = activeBet;
      setLastDelta(-wager);
      setMessage(`Missed — drew ${rankLabel(next.rank)} instead of ${guess}`);
      setPhase('lost');
      onSettle('Hi-Lo', wager, -wager, `Missed on ${rankLabel(next.rank)}`);
      setActiveBet(0);
      playSound('lose');
    }
  };

  const handleCashout = () => {
    if (phase !== 'playing' || currentMult <= 1.0) return;
    const wager = activeBet;
    const payout = Math.round(wager * currentMult);
    const delta = payout - wager;
    setLastDelta(delta);
    setMessage(`Cashed out at ${currentMult.toFixed(2)}×`);
    setPhase('won');
    onSettle('Hi-Lo', wager, delta, `Cashed out at ${currentMult.toFixed(2)}×`);
    setActiveBet(0);
    playSound('cashout');
  };

  const effectiveBalance = phase === 'playing' ? balance - activeBet : balance;
  const shownBet = activeBet > 0 ? activeBet : Math.min(bet, balance);
  const potentialPayout = Math.round(activeBet * currentMult);

  return (
    <section className="animate-panel-in">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-[#f5f7fb] sm:text-4xl">
          Hi-Lo Cards
        </h1>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm text-[#8e9ab0]">
          <span>Free play · Streak multiplier</span>
          <span aria-hidden="true">·</span>
          <span>Ace is high (14) · Ties push</span>
        </p>
      </div>

      <div className="mx-auto max-w-[680px] rounded-xl border border-[#1f2938] bg-[#121721] p-4 sm:p-6">
        <BankrollBar
          balance={effectiveBalance}
          bet={shownBet}
          onBetChange={(val) => {
            setBet(val);
            playSound('chip');
          }}
          disabled={phase === 'playing'}
          muted={muted}
          onToggleMute={onToggleMute}
          onResetBankroll={onResetBankroll}
        />

        {/* Card Runway */}
        <div className="flex min-h-[188px] flex-col items-center justify-center rounded-xl border border-[#1d2636] bg-[#090c11] p-6">
          {trail.length === 0 ? (
            <div className="flex flex-col items-center gap-3 text-center">
              <PlayingCard faceDown />
              <p className="text-sm text-[#7d8aa1]">Start a round to draw your opening card.</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4">
              <div className="flex flex-wrap items-center justify-center gap-2">
                {trail.map((card, i) => (
                  <PlayingCard
                    key={card.id}
                    card={card}
                    size={i === trail.length - 1 ? 'lg' : 'sm'}
                    className={i === trail.length - 1 ? '' : 'opacity-65'}
                  />
                ))}
              </div>
              {phase === 'playing' && (
                <div className="font-mono text-sm tabular-nums text-amber-400">
                  Multiplier {currentMult.toFixed(2)}× · Cashout {formatMoney(potentialPayout)}
                </div>
              )}
            </div>
          )}
        </div>

        {message && (
          <div
            role="status"
            className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-3 text-sm font-medium ${
              phase === 'won'
                ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-200'
                : phase === 'lost'
                  ? 'border-rose-500/35 bg-rose-500/12 text-rose-200'
                  : 'border-[#253042] bg-[#161e2c] text-[#dce3ef]'
            }`}
          >
            <span>{message}</span>
            {(phase === 'won' || phase === 'lost') && (
              <span className="font-mono tabular-nums">{formatSignedMoney(lastDelta)}</span>
            )}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {phase === 'playing' ? (
            <>
              <button
                type="button"
                disabled={higherMult <= 0}
                onClick={() => handleGuess('higher')}
                className="flex min-w-[140px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1d283b] px-5 py-2.5 text-sm font-semibold text-[#f3f6fb] hover:bg-[#26354e] disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ArrowUp className="h-4 w-4 text-emerald-400" />
                <span>Higher ({higherMult > 0 ? `${higherMult.toFixed(2)}×` : '—'})</span>
              </button>
              <button
                type="button"
                disabled={lowerMult <= 0}
                onClick={() => handleGuess('lower')}
                className="flex min-w-[140px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1d283b] px-5 py-2.5 text-sm font-semibold text-[#f3f6fb] hover:bg-[#26354e] disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ArrowDown className="h-4 w-4 text-rose-400" />
                <span>Lower ({lowerMult > 0 ? `${lowerMult.toFixed(2)}×` : '—'})</span>
              </button>
              <button
                type="button"
                disabled={currentMult <= 1.0}
                onClick={handleCashout}
                className="min-w-[150px] whitespace-nowrap rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-[#07140f] hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-35"
              >
                Cash Out ({formatMoney(potentialPayout)})
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={balance < 1}
              onClick={handleStart}
              className="min-w-[190px] whitespace-nowrap rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-semibold text-[#0b0e14] hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {phase === 'idle' ? 'Draw Opening Card' : 'New Round'} (
              {formatMoney(Math.min(bet, balance))})
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
