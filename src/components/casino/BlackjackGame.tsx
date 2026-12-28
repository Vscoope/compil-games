import { useCallback, useEffect, useRef, useState } from 'react';
import { blackjackValue, createDeck, type PlayingCardData } from '../../lib/cards';
import { formatMoney, formatSignedMoney } from '../../lib/storage';
import { playSound } from '../../lib/sound';
import { BankrollBar } from './BankrollBar';
import { PlayingCard } from './PlayingCard';

interface BlackjackGameProps {
  balance: number;
  onSettle: (game: string, wager: number, delta: number, note: string) => void;
  onResetBankroll: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

type Phase = 'betting' | 'playing' | 'dealer' | 'done';

export function BlackjackGame({
  balance,
  onSettle,
  onResetBankroll,
  muted,
  onToggleMute,
}: BlackjackGameProps) {
  const [bet, setBet] = useState(100);
  const [activeBet, setActiveBet] = useState(0);
  const [phase, setPhase] = useState<Phase>('betting');
  const [playerHand, setPlayerHand] = useState<PlayingCardData[]>([]);
  const [dealerHand, setDealerHand] = useState<PlayingCardData[]>([]);
  const [outcomeText, setOutcomeText] = useState<string | null>(null);
  const [lastDelta, setLastDelta] = useState<number>(0);

  const shoeRef = useRef<PlayingCardData[]>(createDeck(6));
  const dealerTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (dealerTimerRef.current !== null) window.clearTimeout(dealerTimerRef.current);
    };
  }, []);

  const drawCard = useCallback((): PlayingCardData => {
    if (shoeRef.current.length < 30) {
      shoeRef.current = createDeck(6);
    }
    return shoeRef.current.pop()!;
  }, []);

  const conclude = useCallback(
    (wager: number, delta: number, text: string, sfx: 'win' | 'lose' | 'cashout' | 'mismatch' | 'jackpot') => {
      setOutcomeText(text);
      setLastDelta(delta);
      setActiveBet(0);
      setPhase('done');
      onSettle('Blackjack', wager, delta, text);
      playSound(sfx);
    },
    [onSettle],
  );

  const runDealerTurn = useCallback(
    (pHand: PlayingCardData[], dHand: PlayingCardData[], wager: number) => {
      setPhase('dealer');
      let currentDealer = [...dHand];

      const step = () => {
        const dVal = blackjackValue(currentDealer).total;
        if (dVal < 17) {
          currentDealer = [...currentDealer, drawCard()];
          setDealerHand(currentDealer);
          playSound('card');
          dealerTimerRef.current = window.setTimeout(step, 460);
          return;
        }
        const pVal = blackjackValue(pHand).total;
        if (dVal > 21) {
          conclude(wager, wager, `Dealer busts at ${dVal} — you win`, 'win');
        } else if (pVal > dVal) {
          conclude(wager, wager, `You win ${pVal} to ${dVal}`, 'win');
        } else if (pVal < dVal) {
          conclude(wager, -wager, `Dealer wins ${dVal} to ${pVal}`, 'lose');
        } else {
          conclude(wager, 0, `Push at ${pVal}`, 'mismatch');
        }
      };

      dealerTimerRef.current = window.setTimeout(step, 420);
    },
    [conclude, drawCard],
  );

  const handleDeal = () => {
    const wager = Math.min(bet, balance);
    if (wager <= 0) return;

    const p1 = drawCard();
    const d1 = drawCard();
    const p2 = drawCard();
    const d2 = drawCard();
    const pHand = [p1, p2];
    const dHand = [d1, d2];

    setPlayerHand(pHand);
    setDealerHand(dHand);
    setActiveBet(wager);
    setOutcomeText(null);
    setLastDelta(0);
    playSound('card');

    const pTotal = blackjackValue(pHand).total;
    const dTotal = blackjackValue(dHand).total;

    if (pTotal === 21 || dTotal === 21) {
      if (pTotal === 21 && dTotal === 21) {
        conclude(wager, 0, 'Both have Blackjack — push', 'mismatch');
      } else if (pTotal === 21) {
        const profit = Math.round(wager * 1.5);
        conclude(wager, profit, 'Blackjack pays 3:2', 'jackpot');
      } else {
        conclude(wager, -wager, 'Dealer has Blackjack', 'lose');
      }
      return;
    }

    setPhase('playing');
  };

  const handleHit = () => {
    if (phase !== 'playing') return;
    const next = [...playerHand, drawCard()];
    setPlayerHand(next);
    playSound('card');
    const total = blackjackValue(next).total;
    if (total > 21) {
      conclude(activeBet, -activeBet, `Bust at ${total}`, 'lose');
    } else if (total === 21) {
      runDealerTurn(next, dealerHand, activeBet);
    }
  };

  const handleStand = () => {
    if (phase !== 'playing') return;
    runDealerTurn(playerHand, dealerHand, activeBet);
  };

  const handleDouble = () => {
    if (phase !== 'playing' || playerHand.length !== 2 || activeBet * 2 > balance) return;
    const doubled = activeBet * 2;
    setActiveBet(doubled);
    const next = [...playerHand, drawCard()];
    setPlayerHand(next);
    playSound('chip');
    const total = blackjackValue(next).total;
    if (total > 21) {
      conclude(doubled, -doubled, `Double bust at ${total}`, 'lose');
    } else {
      runDealerTurn(next, dealerHand, doubled);
    }
  };

  const effectiveBalance = phase === 'playing' || phase === 'dealer' ? balance - activeBet : balance;
  const shownBet = activeBet > 0 ? activeBet : bet;
  const hideDealerHole = phase === 'playing';
  const playerVal = playerHand.length > 0 ? blackjackValue(playerHand).total : null;
  const dealerVal =
    dealerHand.length > 0
      ? hideDealerHole
        ? blackjackValue([dealerHand[0]]).total
        : blackjackValue(dealerHand).total
      : null;

  const canDouble = phase === 'playing' && playerHand.length === 2 && activeBet * 2 <= balance;

  return (
    <section className="animate-panel-in">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-[#f5f7fb] sm:text-4xl">
          Blackjack
        </h1>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm text-[#8e9ab0]">
          <span>Free play · Virtual credits only</span>
          <span aria-hidden="true">·</span>
          <span>6-deck shoe</span>
          <span aria-hidden="true">·</span>
          <span>Blackjack pays 3:2</span>
          <span aria-hidden="true">·</span>
          <span>Dealer stands on 17</span>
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
          disabled={phase === 'playing' || phase === 'dealer'}
          muted={muted}
          onToggleMute={onToggleMute}
          onResetBankroll={() => {
            onResetBankroll();
            setBet(100);
          }}
        />

        {/* Table Felt Area */}
        <div className="rounded-xl border border-[#1b3a2e] bg-[#0d1f19] p-5 sm:p-7">
          {/* Dealer Zone */}
          <div className="min-h-[146px]">
            <div className="mb-3 flex items-center justify-between text-xs text-[#91b3a3]">
              <span className="font-medium">Dealer</span>
              <span className="font-mono tabular-nums text-[#d6ebe1]">
                {dealerVal !== null ? (hideDealerHole ? `${dealerVal}+` : dealerVal) : '—'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {dealerHand.length === 0 ? (
                <div className="flex h-[112px] items-center text-sm text-[#6b8e7e]">
                  Place a wager and press Deal to start.
                </div>
              ) : (
                dealerHand.map((card, i) => (
                  <PlayingCard
                    key={card.id}
                    card={card}
                    faceDown={hideDealerHole && i === 1}
                  />
                ))
              )}
            </div>
          </div>

          <div className="my-5 border-t border-[#1c3c30]" />

          {/* Player Zone */}
          <div className="min-h-[146px]">
            <div className="mb-3 flex items-center justify-between text-xs text-[#91b3a3]">
              <span className="font-medium">Your Hand</span>
              <span className="font-mono tabular-nums text-[#f5f7fb]">
                {playerVal !== null ? playerVal : '—'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {playerHand.map((card) => (
                <PlayingCard key={card.id} card={card} />
              ))}
            </div>
          </div>
        </div>

        {/* Result Banner */}
        {outcomeText && (
          <div
            role="status"
            className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-3 text-sm font-medium ${
              lastDelta > 0
                ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-200'
                : lastDelta < 0
                  ? 'border-rose-500/35 bg-rose-500/12 text-rose-200'
                  : 'border-[#2c3950] bg-[#161e2c] text-[#dce3ef]'
            }`}
          >
            <span>{outcomeText}</span>
            <span className="font-mono tabular-nums">{formatSignedMoney(lastDelta)}</span>
          </div>
        )}

        {/* Controls */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {phase === 'betting' || phase === 'done' ? (
            <button
              type="button"
              disabled={balance < 1}
              onClick={handleDeal}
              className="min-w-[160px] whitespace-nowrap rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-semibold text-[#0b0e14] transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Deal ({formatMoney(Math.min(bet, balance))})
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={phase !== 'playing'}
                onClick={handleHit}
                className="min-w-[100px] whitespace-nowrap rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-[#0b0e14] hover:bg-amber-400 disabled:opacity-40"
              >
                Hit
              </button>
              <button
                type="button"
                disabled={phase !== 'playing'}
                onClick={handleStand}
                className="min-w-[100px] whitespace-nowrap rounded-lg border border-[#2c3950] bg-[#171f2e] px-5 py-2.5 text-sm font-semibold text-[#f3f6fb] hover:bg-[#202b40] disabled:opacity-40"
              >
                Stand
              </button>
              <button
                type="button"
                disabled={!canDouble}
                onClick={handleDouble}
                className="min-w-[116px] whitespace-nowrap rounded-lg border border-emerald-500/40 bg-emerald-500/12 px-5 py-2.5 text-sm font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-35"
              >
                Double
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
