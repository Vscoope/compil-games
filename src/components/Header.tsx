import { Menu } from 'lucide-react';
import type { HubFilter, ViewId } from '../lib/types';
import { formatMoney } from '../lib/storage';
import { BrandMark } from './BrandMark';

interface HeaderProps {
  activeView: ViewId;
  hubFilter: HubFilter;
  balance: number;
  onSelectView: (view: ViewId, filter?: HubFilter) => void;
  onOpenMobileMenu: () => void;
}

export function Header({
  activeView,
  hubFilter,
  balance,
  onSelectView,
  onOpenMobileMenu,
}: HeaderProps) {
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
    <header className="sticky top-0 z-30 h-14 border-b border-[#0f212e] bg-[#1a2c38] shadow-sm">
      <div className="mx-auto flex h-full max-w-[1360px] items-center justify-between gap-8 px-4 sm:px-6">
        {/* Zone 1: Brand (with mobile drawer button) */}
        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open menu"
            className="flex h-9 w-9 items-center justify-center rounded text-[#b1bad3] hover:bg-[#213743] hover:text-white lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => onSelectView('hub', 'all')}
            className="flex shrink-0 items-center gap-2 whitespace-nowrap font-display text-lg font-bold tracking-tight text-white hover:opacity-90"
          >
            <BrandMark className="h-6 w-6 shrink-0" />
            <span>Compil Play</span>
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
                item.active ? 'text-white' : 'text-[#b1bad3] hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Stake-style Wallet Readout Button */}
        <button
          type="button"
          onClick={() => onSelectView('hub', 'all')}
          className="flex shrink-0 items-center overflow-hidden rounded bg-[#0f212e] text-xs font-semibold shadow-inner ring-1 ring-[#2f4553] transition-colors hover:ring-[#405969]"
          title="Free-play virtual bankroll"
        >
          <span className="px-3 py-2 font-mono tabular-nums text-white">
            {formatMoney(balance)}
          </span>
          <span className="bg-[#1475e1] px-3 py-2 text-white">Wallet</span>
        </button>
      </div>
    </header>
  );
}
