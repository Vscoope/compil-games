import type { BankrollState } from './types';

export type VipTierId = 'bronze' | 'silver' | 'gold' | 'platinum';

export interface VipTierConfig {
  id: VipTierId;
  name: string;
  minRounds: number;
  dailyTopUpLimit: number;
  accentHex: string;
  barClass: string;
  textClass: string;
  ringClass: string;
  bgSoftClass: string;
}

export const VIP_TIERS: readonly VipTierConfig[] = [
  {
    id: 'bronze',
    name: 'Bronze',
    minRounds: 0,
    dailyTopUpLimit: 1000,
    accentHex: '#d98a4e',
    barClass: 'bg-[#d98a4e]',
    textClass: 'text-[#e8a46c]',
    ringClass: 'ring-[#d98a4e]/40',
    bgSoftClass: 'bg-[#d98a4e]/15',
  },
  {
    id: 'silver',
    name: 'Silver',
    minRounds: 25,
    dailyTopUpLimit: 2500,
    accentHex: '#cbd5e1',
    barClass: 'bg-[#cbd5e1]',
    textClass: 'text-[#e2e8f0]',
    ringClass: 'ring-[#cbd5e1]/40',
    bgSoftClass: 'bg-[#cbd5e1]/15',
  },
  {
    id: 'gold',
    name: 'Gold',
    minRounds: 100,
    dailyTopUpLimit: 5000,
    accentHex: '#f5c400',
    barClass: 'bg-[#f5c400]',
    textClass: 'text-[#facc15]',
    ringClass: 'ring-[#f5c400]/45',
    bgSoftClass: 'bg-[#f5c400]/15',
  },
  {
    id: 'platinum',
    name: 'Platinum',
    minRounds: 250,
    dailyTopUpLimit: 10000,
    accentHex: '#7dd3fc',
    barClass: 'bg-[#7dd3fc]',
    textClass: 'text-[#7dd3fc]',
    ringClass: 'ring-[#7dd3fc]/45',
    bgSoftClass: 'bg-[#7dd3fc]/15',
  },
] as const;

export interface VipStatus {
  tier: VipTierConfig;
  nextTier: VipTierConfig | null;
  totalRounds: number;
  roundsIntoTier: number;
  roundsForNextTier: number;
  roundsRemaining: number;
  progressPct: number;
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  today: string;
}

export function getLocalDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeLifetimeRounds(bankroll: BankrollState): number {
  const archived = bankroll.lives.reduce((sum, l) => sum + (l.roundsPlayed || 0), 0);
  return Math.max(bankroll.totalRoundsPlayed || 0, bankroll.roundsPlayed + archived);
}

export function getVipStatus(bankroll: BankrollState, now = new Date()): VipStatus {
  const totalRounds = computeLifetimeRounds(bankroll);
  let tierIdx = 0;
  for (let i = VIP_TIERS.length - 1; i >= 0; i--) {
    if (totalRounds >= VIP_TIERS[i].minRounds) {
      tierIdx = i;
      break;
    }
  }

  const tier = VIP_TIERS[tierIdx];
  const nextTier = tierIdx < VIP_TIERS.length - 1 ? VIP_TIERS[tierIdx + 1] : null;
  const roundsIntoTier = totalRounds - tier.minRounds;
  const roundsForNextTier = nextTier ? nextTier.minRounds - tier.minRounds : 0;
  const roundsRemaining = nextTier ? Math.max(0, nextTier.minRounds - totalRounds) : 0;
  const progressPct = nextTier
    ? Math.min(100, Math.max(0, (roundsIntoTier / roundsForNextTier) * 100))
    : 100;

  const today = getLocalDateKey(now);
  const usedToday = bankroll.dailyTopUpDate === today ? Math.max(0, bankroll.dailyTopUpUsed || 0) : 0;
  const dailyLimit = tier.dailyTopUpLimit;
  const remainingToday = Math.max(0, dailyLimit - usedToday);

  return {
    tier,
    nextTier,
    totalRounds,
    roundsIntoTier,
    roundsForNextTier,
    roundsRemaining,
    progressPct,
    dailyLimit,
    usedToday,
    remainingToday,
    today,
  };
}
