import { useEffect, useRef, useState } from 'react';
import { Check, Menu, PlusCircle, X } from 'lucide-react';
import type { HubFilter, ViewId } from '../lib/types';
import { formatMoney } from '../lib/storage';
import { VIP_TIERS, type VipStatus, type VipTierId } from '../lib/vip';
import { BrandMark } from './BrandMark';

interface HeaderProps {
  activeView: ViewId;
  hubFilter: HubFilter;
  balance: number;
  vip: VipStatus;
  onClaimTopUp: (amount: number) => void;
  onSelectView: (view: ViewId, filter?: HubFilter) => void;
  onOpenMobileMenu: () => void;
}

const TOP_UP_PRESETS = [250, 500, 1000, 2500] as const;

function VipTierBadge({ tierId, className = 'h-4 w-4' }: { tierId: VipTierId; className?: string }) {
  const palette: Record<VipTierId, { outer: string; inner: string; star: string }> = {
    bronze: { outer: '#d98a4e', inner: '#5c3112', star: '#ffd1a8' },
    silver: { outer: '#cbd5e1', inner: '#334155', star: '#f8fafc' },
    gold: { outer: '#f5c400', inner: '#664a00', star: '#fff5b8' },
    platinum: { outer: '#7dd3fc', inner: '#0c4a6e', star: '#e0f2fe' },
  };
  const c = palette[tierId];

  return (
    <svg viewBox="0 0 24 24" className={`${className} shrink-0`} aria-hidden="true">
      <path
        d="M12 2 4.5 5.2v6.1c0 5 3.3 9.2 7.5 10.7 4.2-1.5 7.5-5.7 7.5-10.7V5.2L12 2Z"
        fill={c.outer}
      />
      <path
        d="M12 4.2 6.5 6.6v4.8c0 3.9 2.4 7.2 5.5 8.5 3.1-1.3 5.5-4.6 5.5-8.5V6.6L12 4.2Z"
        fill={c.inner}
      />
      {tierId === 'platinum' ? (
        <polygon points="12,7 15.6,12 12,17 8.4,12" fill={c.star} />
      ) : tierId === 'gold' ? (
        <polygon
          points="12,7.2 13.4,10.2 16.7,10.6 14.3,12.8 14.9,16 12,14.4 9.1,16 9.7,12.8 7.3,10.6 10.6,10.2"
          fill={c.star}
        />
      ) : tierId === 'silver' ? (
        <polygon points="12,7.6 15.2,13.6 8.8,13.6" fill={c.star} />
      ) : (
        <circle cx="12" cy="11.8" r="2.7" fill={c.star} />
      )}
    </svg>
  );
}

export function Header({
  activeView,
  hubFilter,
  balance,
  vip,
  onClaimTopUp,
  onSelectView,
  onOpenMobileMenu,
}: HeaderProps) {
  const [vipOpen, setVipOpen] = useState(false);
  const [selectedTopUp, setSelectedTopUp] = useState<number>(500);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!vipOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setVipOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setVipOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onClickOutside);
    };
  }, [vipOpen]);

  const effectiveTopUp = Math.min(selectedTopUp, vip.remainingToday);
  const dailyUsedPct = vip.dailyLimit > 0 ? Math.min(100, (vip.usedToday / vip.dailyLimit) * 100) : 0;

  const navItems: { label: string; active: boolean; onClick: () => void }[] = [
    {
      label: 'Slots',
      active:
        (activeView === 'hub' && hubFilter === 'slots') ||
        activeView === 'alleyloot' ||
        activeView === 'ashfall' ||
        activeView === 'slots' ||
        activeView === 'slots5' ||
        activeView === 'fruitcascade',
      onClick: () => onSelectView('hub', 'slots'),
    },
    {
      label: 'Casino',
      active: activeView === 'hub' && hubFilter === 'casino',
      onClick: () => onSelectView('hub', 'casino'),
    },
    {
      label: 'Arcade',
      active: activeView === 'hub' && hubFilter === 'arcade',
      onClick: () => onSelectView('hub', 'arcade'),
    },
    {
      label: 'Apps',
      active: activeView === 'apps',
      onClick: () => onSelectView('apps'),
    },
  ];

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-[#090b0e] bg-[#0e1014] shadow-sm">
      <div className="mx-auto flex h-full max-w-[1360px] items-center justify-between gap-3 px-4 sm:gap-6 sm:px-6">
        {/* Zone 1: Brand (with mobile drawer button) */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open menu"
            className="flex h-9 w-9 items-center justify-center rounded text-[#9ca3af] hover:bg-[#15181e] hover:text-white lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => onSelectView('hub', 'all')}
            className="flex shrink-0 items-center gap-2 whitespace-nowrap font-display text-lg font-bold tracking-tight text-white hover:opacity-90"
          >
            <BrandMark className="h-6 w-6 shrink-0" />
            <span className="hidden sm:inline">Compil Play</span>
          </button>
        </div>

        {/* Zone 2: Clean Single-Line Nav Links */}
        <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className={`shrink-0 whitespace-nowrap py-1 text-sm font-medium transition-colors ${
                item.active ? 'text-white' : 'text-[#9ca3af] hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: VIP Progression Bar + Wallet Button */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {/* VIP Tier Trigger & Mini Progress Bar */}
          <div ref={popoverRef} className="relative">
            <button
              type="button"
              onClick={() => setVipOpen((v) => !v)}
              aria-expanded={vipOpen}
              aria-label={`VIP ${vip.tier.name} — ${vip.totalRounds} rounds played`}
              className={`flex items-center gap-2 whitespace-nowrap rounded bg-[#090b0e] px-2.5 py-1.5 ring-1 transition-colors hover:bg-[#181c23] ${
                vipOpen ? vip.tier.ringClass : 'ring-[#262b36] hover:ring-[#3a4252]'
              }`}
            >
              <VipTierBadge tierId={vip.tier.id} className="h-4 w-4" />
              <div className="flex flex-col items-start gap-0.5 leading-none">
                <div className="flex items-center gap-1.5">
                  <span className={`text-[11px] font-bold ${vip.tier.textClass}`}>
                    {vip.tier.name}
                  </span>
                  <span className="hidden font-mono text-[10px] tabular-nums text-[#6b7280] xl:inline">
                    {vip.nextTier ? `${Math.round(vip.progressPct)}%` : 'MAX'}
                  </span>
                </div>
                <div className="h-1 w-12 overflow-hidden rounded-full bg-[#15181e] sm:w-16">
                  <div
                    className={`h-full rounded-full transition-[width] duration-300 ${vip.tier.barClass}`}
                    style={{ width: `${vip.progressPct}%` }}
                  />
                </div>
              </div>
            </button>

            {/* VIP Progression & Daily Top-Up Popover */}
            {vipOpen && (
              <div className="animate-panel-in fixed right-3 top-16 z-50 w-[min(340px,calc(100vw-24px))] rounded-lg border border-[#262b36] bg-[#0e1014] shadow-2xl sm:absolute sm:right-0 sm:top-full sm:mt-2 sm:w-[340px]">
                {/* Popover Header */}
                <div className="flex items-center justify-between border-b border-[#262b36] px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <VipTierBadge tierId={vip.tier.id} className="h-6 w-6" />
                    <div>
                      <div className={`text-sm font-bold leading-tight ${vip.tier.textClass}`}>
                        {vip.tier.name} VIP
                      </div>
                      <div className="font-mono text-[11px] tabular-nums text-[#6b7280]">
                        {vip.totalRounds.toLocaleString()} lifetime rounds
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setVipOpen(false)}
                    aria-label="Close VIP panel"
                    className="rounded p-1 text-[#6b7280] hover:bg-[#15181e] hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Tier Progress Bar */}
                <div className="space-y-2 border-b border-[#15181e] px-4 py-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#9ca3af]">
                      {vip.nextTier ? `Progress to ${vip.nextTier.name}` : 'Highest tier reached'}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-white">
                      {vip.nextTier
                        ? `${vip.totalRounds} / ${vip.nextTier.minRounds}`
                        : `${vip.totalRounds} rounds`}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#090b0e] ring-1 ring-[#262b36]">
                    <div
                      className={`h-full rounded-full transition-[width] duration-300 ${vip.tier.barClass}`}
                      style={{ width: `${vip.progressPct}%` }}
                    />
                  </div>
                  {vip.nextTier && (
                    <div className="text-[11px] text-[#6b7280]">
                      Play{' '}
                      <strong className="font-mono tabular-nums text-white">
                        {vip.roundsRemaining}
                      </strong>{' '}
                      more {vip.roundsRemaining === 1 ? 'round' : 'rounds'} to unlock{' '}
                      <strong className={vip.nextTier.textClass}>
                        {formatMoney(vip.nextTier.dailyTopUpLimit)}/day
                      </strong>{' '}
                      top-ups.
                    </div>
                  )}
                </div>

                {/* All 4 Tier Ladder */}
                <div className="grid grid-cols-4 gap-1.5 border-b border-[#15181e] px-4 py-3">
                  {VIP_TIERS.map((tier) => {
                    const unlocked = vip.totalRounds >= tier.minRounds;
                    const isCurrent = tier.id === vip.tier.id;
                    return (
                      <div
                        key={tier.id}
                        className={`flex flex-col items-center rounded-md border px-1.5 py-2 text-center ${
                          isCurrent
                            ? `border-[#475569] ${tier.bgSoftClass}`
                            : unlocked
                              ? 'border-[#262b36] bg-[#090b0e]'
                              : 'border-[#15181e] bg-[#090b0e]/55 opacity-60'
                        }`}
                      >
                        <div className="relative">
                          <VipTierBadge tierId={tier.id} className="h-5 w-5" />
                          {unlocked && !isCurrent && (
                            <Check className="absolute -bottom-0.5 -right-1 h-2.5 w-2.5 rounded-full bg-[#090b0e] text-[#60a5fa]" />
                          )}
                        </div>
                        <div className={`mt-1 text-[10px] font-bold ${tier.textClass}`}>
                          {tier.name}
                        </div>
                        <div className="font-mono text-[10px] font-semibold tabular-nums text-white">
                          ${tier.dailyTopUpLimit >= 1000 ? `${tier.dailyTopUpLimit / 1000}k` : tier.dailyTopUpLimit}
                        </div>
                        <div className="font-mono text-[9px] tabular-nums text-[#6b7280]">
                          {tier.minRounds === 0 ? 'Start' : `${tier.minRounds}r`}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Daily Bankroll Top-Up Controls */}
                <div className="space-y-3 p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">Daily Bankroll Top-Up</span>
                    <span className="font-mono tabular-nums text-[#9ca3af]">
                      {formatMoney(vip.remainingToday)} left
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#090b0e]">
                      <div
                        className="h-full rounded-full bg-[#2563eb] transition-[width] duration-300"
                        style={{ width: `${dailyUsedPct}%` }}
                      />
                    </div>
                    <div className="flex justify-between font-mono text-[10px] tabular-nums text-[#6b7280]">
                      <span>Used {formatMoney(vip.usedToday)}</span>
                      <span>Limit {formatMoney(vip.dailyLimit)}/day</span>
                    </div>
                  </div>

                  {vip.remainingToday > 0 ? (
                    <>
                      <div className="grid grid-cols-4 gap-1 rounded bg-[#090b0e] p-1">
                        {TOP_UP_PRESETS.map((amt) => {
                          const disabled = amt > vip.remainingToday;
                          const active = selectedTopUp === amt && !disabled;
                          return (
                            <button
                              key={amt}
                              type="button"
                              disabled={disabled}
                              onClick={() => setSelectedTopUp(amt)}
                              className={`rounded py-1.5 font-mono text-[11px] font-semibold tabular-nums transition-colors disabled:opacity-35 ${
                                active
                                  ? 'bg-[#262b36] text-white'
                                  : 'text-[#9ca3af] hover:text-white'
                              }`}
                            >
                              ${amt >= 1000 ? `${amt / 1000}k` : amt}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => onClaimTopUp(effectiveTopUp > 0 ? effectiveTopUp : vip.remainingToday)}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded bg-[#2563eb] py-2 text-xs font-bold text-[#ffffff] transition-colors hover:bg-[#3b82f6]"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          <span>
                            Add {formatMoney(effectiveTopUp > 0 ? effectiveTopUp : vip.remainingToday)}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onClaimTopUp(vip.remainingToday)}
                          className="rounded border border-[#262b36] bg-[#15181e] px-3 py-2 text-xs font-semibold text-white hover:bg-[#262b36]"
                        >
                          Max
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="rounded border border-[#262b36] bg-[#090b0e] px-3 py-2.5 text-center text-[11px] text-[#6b7280]">
                      Daily limit reached. Resets tomorrow{vip.nextTier ? ` — reach ${vip.nextTier.name} to unlock ${formatMoney(vip.nextTier.dailyTopUpLimit)}/day.` : '.'}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Wallet Readout Button */}
          <button
            type="button"
            onClick={() => onSelectView('hub', 'all')}
            className="flex shrink-0 items-center overflow-hidden rounded bg-[#090b0e] text-xs font-semibold shadow-inner ring-1 ring-[#262b36] transition-colors hover:ring-[#3a4252]"
            title="Free-play virtual bankroll"
          >
            <span className="px-2.5 py-2 font-mono tabular-nums text-white sm:px-3">
              {formatMoney(balance)}
            </span>
            <span className="hidden bg-[#2563eb] px-3 py-2 font-bold text-[#ffffff] sm:inline">Wallet</span>
          </button>
        </div>
      </div>
    </header>
  );
}
