import { fairRandomInt } from './fairRng';

export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14; // 11=J, 12=Q, 13=K, 14=A

export interface PlayingCardData {
  id: string;
  suit: Suit;
  rank: Rank;
}

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const RANKS: Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

export function suitSymbol(suit: Suit): string {
  switch (suit) {
    case 'spades':
      return '♠';
    case 'hearts':
      return '♥';
    case 'diamonds':
      return '♦';
    case 'clubs':
      return '♣';
  }
}

export function isRedSuit(suit: Suit): boolean {
  return suit === 'hearts' || suit === 'diamonds';
}

export function rankLabel(rank: Rank): string {
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  if (rank === 14) return 'A';
  return String(rank);
}

let nextDeckId = 1;

export function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = fairRandomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createDeck(decks = 1): PlayingCardData[] {
  const deckTag = nextDeckId++;
  const cards: PlayingCardData[] = [];
  for (let d = 0; d < decks; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        cards.push({ id: `${deckTag}-${d}-${suit}-${rank}`, suit, rank });
      }
    }
  }
  return shuffle(cards);
}

export function blackjackValue(hand: PlayingCardData[]): { total: number; soft: boolean } {
  let total = 0;
  let aces = 0;
  for (const c of hand) {
    if (c.rank === 14) {
      total += 11;
      aces++;
    } else if (c.rank >= 11) {
      total += 10;
    } else {
      total += c.rank;
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return { total, soft: aces > 0 };
}

export interface PokerEvaluation {
  label: string;
  multiplier: number;
}

export function evaluateJacksOrBetter(hand: PlayingCardData[]): PokerEvaluation {
  if (hand.length !== 5) return { label: 'No win', multiplier: 0 };
  const ranks = hand.map((c) => c.rank).sort((a, b) => a - b);
  const suits = hand.map((c) => c.suit);
  const isFlush = suits.every((s) => s === suits[0]);

  const counts = new Map<number, number>();
  for (const r of ranks) counts.set(r, (counts.get(r) || 0) + 1);
  const freq = Array.from(counts.values()).sort((a, b) => b - a);

  const isWheel =
    ranks[0] === 2 && ranks[1] === 3 && ranks[2] === 4 && ranks[3] === 5 && ranks[4] === 14;
  const isRegularStraight =
    new Set(ranks).size === 5 && ranks[4] - ranks[0] === 4;
  const isStraight = isWheel || isRegularStraight;
  const isRoyal = isFlush && ranks[0] === 10 && ranks[4] === 14;

  if (isRoyal) return { label: 'Royal Flush', multiplier: 250 };
  if (isFlush && isStraight) return { label: 'Straight Flush', multiplier: 50 };
  if (freq[0] === 4) return { label: 'Four of a Kind', multiplier: 25 };
  if (freq[0] === 3 && freq[1] === 2) return { label: 'Full House', multiplier: 9 };
  if (isFlush) return { label: 'Flush', multiplier: 6 };
  if (isStraight) return { label: 'Straight', multiplier: 4 };
  if (freq[0] === 3) return { label: 'Three of a Kind', multiplier: 3 };
  if (freq[0] === 2 && freq[1] === 2) return { label: 'Two Pair', multiplier: 2 };
  if (freq[0] === 2) {
    for (const [rank, count] of counts.entries()) {
      if (count === 2 && rank >= 11) {
        return { label: 'Jacks or Better', multiplier: 1 };
      }
    }
  }
  return { label: 'No win', multiplier: 0 };
}
