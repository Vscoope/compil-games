/**
 * Centralized math config for Alley Loot (6x5 cluster-pay + golden square coin collector).
 * Keep all weights, paytables, coin/clover distributions, and bonus buy costs here
 * so RTP and volatility can be audited and tuned in a single file.
 */

export const ALLEY_ROWS = 5;
export const ALLEY_COLS = 6;
export const MAX_WIN_MULT = 10000;

/**
 * Symbol IDs:
 * 0 = Bandit Raccoon (Top Premium)
 * 1 = Velvet Top Hat (Premium)
 * 2 = Croissant (Mid-High)
 * 3 = Swiss Cheese (Mid)
 * 4 = A (Low)
 * 5 = K (Low)
 * 6 = Q (Low)
 * 7 = J (Low)
 * 8 = 10 (Low)
 * 9 = WILD Star
 * 10 = FS Scatter (Vault Polaroid)
 * 11 = Rainbow Activator (triggers Golden Square reveals)
 */
export const SYM_WILD = 9;
export const SYM_SCATTER = 10;
export const SYM_RAINBOW = 11;

export const SYMBOL_LABELS = [
  'Bandit',
  'Top Hat',
  'Croissant',
  'Cheese',
  'A',
  'K',
  'Q',
  'J',
  '10',
  'Wild',
  'Scatter',
  'Rainbow',
] as const;

export const BET_LADDER = [10, 20, 40, 60, 100, 200, 300, 500, 1000, 2500] as const;

/**
 * Cluster payout multipliers (relative to base bet) indexed by symbol ID 0..8
 * Buckets: 5, 6, 7-8, 9-10, 11-12, 13+
 */
export const CLUSTER_PAYS: number[][] = [
  [0.80, 1.40, 3.00, 7.00, 16.0, 40.0], // 0 Bandit
  [0.55, 0.95, 2.00, 4.80, 11.0, 26.0], // 1 Top Hat
  [0.40, 0.70, 1.50, 3.50, 8.00, 18.0], // 2 Croissant
  [0.32, 0.55, 1.20, 2.80, 6.20, 14.0], // 3 Cheese
  [0.18, 0.30, 0.70, 1.50, 3.50, 8.00], // 4 A
  [0.15, 0.25, 0.55, 1.25, 2.80, 6.20], // 5 K
  [0.12, 0.22, 0.45, 1.00, 2.20, 5.00], // 6 Q
  [0.10, 0.18, 0.38, 0.85, 1.80, 4.00], // 7 J
  [0.08, 0.14, 0.30, 0.70, 1.50, 3.20], // 8 10
];

export function getClusterPay(sym: number, size: number): number {
  const row = CLUSTER_PAYS[sym];
  if (!row || size < 5) return 0;
  if (size === 5) return row[0];
  if (size === 6) return row[1];
  if (size <= 8) return row[2];
  if (size <= 10) return row[3];
  if (size <= 12) return row[4];
  return row[5];
}

/**
 * Symbol strip weights (calibrated via Node Monte Carlo over 30k base / 5k bonus spins):
 * - Combined Base Game: ~96% RTP (cluster + Rainbow coin reveals + organic 3/4 FS)
 * - Feature Spins (3x): ~3x higher FS odds + boosted Rainbow activator rate
 * - Luck of the Alley (100x buy): ~95x EV (12 Free Spins, Golden Squares stay until revealed)
 * - Grand Heist (250x buy): ~240x EV (12 Super Spins, Golden Squares persist forever)
 */
export const WEIGHTS_BASE =    [6, 7, 9, 10, 13, 14, 15, 16, 17, 1.85, 0.95, 0.32];
export const WEIGHTS_FEATURE = [6, 7, 9, 10, 13, 14, 15, 16, 17, 2.2,  1.85, 0.92];
export const WEIGHTS_BONUS =   [7, 8, 9, 10, 12, 13, 14, 15, 15, 3.4,  0.90, 1.65];
export const WEIGHTS_SUPER =   [7, 8, 9, 10, 12, 13, 14, 15, 15, 3.4,  0.70, 1.30];

export function buildWeightedPool(weights: readonly number[]): { sym: number; cum: number }[] {
  let total = 0;
  return weights.map((w, sym) => {
    total += w;
    return { sym, cum: total };
  });
}

export const POOL_BASE = buildWeightedPool(WEIGHTS_BASE);
export const POOL_FEATURE = buildWeightedPool(WEIGHTS_FEATURE);
export const POOL_BONUS = buildWeightedPool(WEIGHTS_BONUS);
export const POOL_SUPER = buildWeightedPool(WEIGHTS_SUPER);

/**
 * Golden Square reveal outcome definitions:
 * - Bronze Coin: 0.2x - 4x
 * - Silver Coin: 5x - 20x
 * - Gold Coin:   25x - 100x
 * - Clover:      multiplies 8 neighboring coins/pots by 2x, 3x, 4x, 5x, or 10x
 * - Collector:   absorbs all coins & pots on board
 */
export interface WeightedValue<T> {
  value: T;
  weight: number;
}

export const BRONZE_VALUES: WeightedValue<number>[] = [
  { value: 0.2, weight: 32 },
  { value: 0.5, weight: 30 },
  { value: 1, weight: 20 },
  { value: 2, weight: 12 },
  { value: 4, weight: 6 },
];

export const SILVER_VALUES: WeightedValue<number>[] = [
  { value: 5, weight: 42 },
  { value: 8, weight: 26 },
  { value: 10, weight: 18 },
  { value: 15, weight: 10 },
  { value: 20, weight: 4 },
];

export const GOLD_VALUES: WeightedValue<number>[] = [
  { value: 25, weight: 46 },
  { value: 50, weight: 32 },
  { value: 75, weight: 14 },
  { value: 100, weight: 8 },
];

export const CLOVER_MULTS: WeightedValue<number>[] = [
  { value: 2, weight: 50 },
  { value: 3, weight: 26 },
  { value: 4, weight: 13 },
  { value: 5, weight: 7 },
  { value: 10, weight: 4 },
];

export type RevealKind = 'bronze' | 'silver' | 'gold' | 'clover' | 'pot';

export const REVEAL_WEIGHTS_BASE: WeightedValue<RevealKind>[] = [
  { value: 'bronze', weight: 66 },
  { value: 'silver', weight: 20 },
  { value: 'gold', weight: 4.5 },
  { value: 'clover', weight: 6 },
  { value: 'pot', weight: 3.5 },
];

export const REVEAL_WEIGHTS_SUPER: WeightedValue<RevealKind>[] = [
  { value: 'bronze', weight: 62 },
  { value: 'silver', weight: 24 },
  { value: 'gold', weight: 5 },
  { value: 'clover', weight: 6 },
  { value: 'pot', weight: 3 },
];

export type BonusMode = 'none' | 'luck' | 'heist';

export const BONUS_BUY_CONFIG = [
  {
    id: 'feature' as const,
    name: 'Feature Spins',
    tag: 'Toggle · 3× Bet',
    mult: 3,
    spins: 0,
    summary: 'Over 3× higher chance to trigger a Bonus Round and higher Rainbow odds each spin.',
  },
  {
    id: 'luck' as const,
    name: 'Luck of the Alley',
    tag: '12 Free Spins',
    mult: 100,
    spins: 12,
    summary: 'Forces 3+ Scatters. Golden Squares stay highlighted between spins until a Rainbow lands.',
  },
  {
    id: 'heist' as const,
    name: 'Grand Heist',
    tag: '12 Super Spins',
    mult: 250,
    spins: 12,
    summary: 'Forces 4+ Scatters. Golden Squares NEVER clear after reveals + boosted Gold Coins & Clovers.',
  },
] as const;

export const BONUS_RETRIGGER_SPINS = 2; // 2 scatters add +2 free spins in bonus
export const BIG_WIN_MULT = 20;
export const MEGA_WIN_MULT = 50;
export const SENSATIONAL_MULT = 100;
