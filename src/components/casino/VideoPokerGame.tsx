import { useRef, useState } from 'react';
import { createDeck, evaluateJacksOrBetter, type PlayingCardData } from '../../lib/cards';
import { formatMoney, formatSignedMoney } from '../../lib/storage';
import { playSound } from '../../lib/sound';
import { BankrollBar } from './BankrollBar';
import { PlayingCard } from './PlayingCard';

interface VideoPokerGameProps {
  balance: number;
  onSettle: (game: string, wager: number, delta: number, note: string) => void;
  onResetBankroll: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

const PAYTABLE = [
  { label: 'Royal Flush', mult: 250 },
  { label: 'Straight Flush', mult: 50 },
  { label: 'Four of a Kind', mult: 25 },
  { label: 'Full House', mult: 9 },
  { label: 'Flush', mult: 6 },
  { label: 'Straight', mult: 4 },
  { label: 'Three of a Kind', mult: 3 },
  { label: 'Two Pair', mult: 2 },
  { label: 'Jacks or Better', mult: 1 },
];

type Phase = 'idle' | 'holding' | 'done';

export function VideoPokerGame({
  balance,
  onSettle,
  onResetBankroll,
  muted,
  onToggleMute,
}: VideoPokerGameProps) {
  const deckRef = useRef<PlayingCardData[]>([]);
  const [bet, setBet] = useState(100);
  const [activeBet, setActiveBet] = useState(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [hand, setHand] = useState<PlayingCardData[]>([]);
  const [held, setHeld] = useState<boolean[]>([false, false, false, false, false]);
  const [resultLabel, setResultLabel] = useState<string | null>(null);
  const [lastDelta, setLastDelta] = useState(0);

  const handleDeal = () => {
    const wager = Math.min(bet, balance);
    if (wager <= 0) return;
    const deck = createDeck(1);
    const dealt = deck.splice(0, 5);
    deckRef.current = deck;
    setHand(dealt);
    setHeld([false, false, false, false, false]);
    setActiveBet(wager);
    setResultLabel(null);
    setLastDelta(0);
    setPhase('holding');
    playSound('card');
  };

  const toggleHold = (idx: number) => {
    if (phase !== 'holding') return;
    setHeld((prev) => {
      const next = [...prev];
      next[idx] = !next[idx];
      return next;
    });
    playSound('click');
  };

  const handleDraw = () => {
    if (phase !== 'holding') return;
    const deck = [...deckRef.current];
    const finalHand = hand.map((card, i) => (held[i] ? card : deck.pop()!));
    setHand(finalHand);
    const evalRes = evaluateJacksOrBetter(finalHand);
    const returned = activeBet * evalRes.multiplier;
    const delta = returned - activeBet;
    setResultLabel(evalRes.label);
    setLastDelta(delta);
    setPhase('done');
    onSettle('Video Poker', activeBet, delta, evalRes.label);
    setActiveBet(0);
    if (evalRes.multiplier >= 25) playSound('jackpot');
    else if (evalRes.multiplier >= 1) playSound('cashout');
    else playSound('lose');
  };

  const effectiveBalance = phase === 'holding' ? balance - activeBet : balance;
  const shownBet = activeBet > 0 ? activeBet : Math.min(bet, balance);
  const previewEval = hand.length === 5 ? evaluateJacksOrBetter(hand) : null;

  return (
    <section className="animate-panel-in">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-[#f5f7fb] sm:text-4xl">
          Video Poker
        </h1>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm text-[#8e9ab0]">
          <span>Free play · Jacks or Better</span>
          <span aria-hidden="true">·</span>
          <span>Click cards to hold before drawing</span>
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
          disabled={phase === 'holding'}
          muted={muted}
          onToggleMute={onToggleMute}
          onResetBankroll={onResetBankroll}
        />

        {/* Paytable */}
        <div className="mb-5 grid grid-cols-3 gap-x-4 gap-y-1.5 rounded-lg border border-[#1d2636] bg-[#0d1118] px-4 py-3 text-xs">
          {PAYTABLE.map((row) => {
            const active =
              (phase === 'done' && resultLabel === row.label) ||
              (phase === 'holding' && previewEval?.label === row.label);
            return (
              <div
                key={row.label}
                className={`flex items-center justify-between gap-2 rounded px-1.5 py-0.5 ${
                  active ? 'bg-amber-500/20 text-amber-300' : 'text-[#8e9ab0]'
                }`}
              >
                <span className="truncate">{row.label}</span>
                <span className="font-mono font-semibold tabular-nums">{row.mult}×</span>
              </div>
            );
          })}
        </div>

        {/* 5-Card Hand */}
        <div className="flex flex-wrap items-start justify-center gap-2.5 rounded-xl border border-[#1d2636] bg-[#090c11] p-4 sm:gap-3 sm:p-6">
          {hand.length === 0
            ? Array.from({ length: 5 }).map((_, i) => <PlayingCard key={i} faceDown />)
            : hand.map((card, i) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => toggleHold(i)}
                  disabled={phase !== 'holding'}
                  className="flex flex-col items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-4 disabled:cursor-default"
                >
                  <PlayingCard card={card} held={held[i]} />
                  <span
                    className={`font-mono text-[11px] font-semibold uppercase tracking-wide ${
                      held[i] ? 'text-amber-400' : 'text-[#5f6b82]'
                    }`}
                  >
                    {phase === 'holding' ? (held[i] ? 'Held' : 'Hold') : '\u00a0'}
                  </span>
                </button>
              ))}
        </div>

        {resultLabel && phase === 'done' && (
          <div
            role="status"
            className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-3 text-sm font-medium ${
              lastDelta > 0
                ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-200'
                : lastDelta === 0
                  ? 'border-[#2c3950] bg-[#161e2c] text-[#dce3ef]'
                  : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
            }`}
          >
            <span>{resultLabel}</span>
            <span className="font-mono tabular-nums">{formatSignedMoney(lastDelta)}</span>
          </div>
        )}

        <div className="mt-5 flex justify-center">
          {phase === 'holding' ? (
            <button
              type="button"
              onClick={handleDraw}
              className="min-w-[180px] whitespace-nowrap rounded-lg bg-emerald-500 px-8 py-2.5 text-sm font-semibold text-[#07140f] hover:bg-emerald-400"
            >
              Draw Cards
            </button>
          ) : (
            <button
              type="button"
              disabled={balance < 1}
              onClick={handleDeal}
              className="min-w-[180px] whitespace-nowrap rounded-lg bg-amber-500 px-8 py-2.5 text-sm font-semibold text-[#0b0e14] hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Deal ({formatMoney(Math.min(bet, balance))})
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
