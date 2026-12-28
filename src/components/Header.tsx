import type { HubFilter, ViewId } from '../lib/types';
import { formatMoney } from '../lib/storage';
import { BrandMark } from './BrandMark';

interface HeaderProps {
  activeView: ViewId;
  hubFilter: HubFilter;
  balance: number;
  onSelectView: (view: ViewId, filter?: HubFilter) => void;
}

export function Header({ activeView, hubFilter, balance, onSelectView }: HeaderProps) {
  const navItems: {
    label: string;
    active: boolean;
    onClick: () => void;
  }[] = [
    {
      label: 'Arcade',
      active: activeView === 'hub' && hubFilter === 'arcade',
      onClick: () => onSelectView('hub', 'arcade'),
    },
    {
      label: 'Casino',
      active: activeView === 'hub' && hubFilter === 'casino',
      onClick: () => onSelectView('hub', 'casino'),
    },
    {
      label: 'Slots',
      active:
        (activeView === 'hub' && hubFilter === 'slots') ||
        activeView === 'ashfall' ||
        activeView === 'slots' ||
        activeView === 'slots5' ||
        activeView === 'fruitcascade',
      onClick: () => onSelectView('hub', 'slots'),
    },
    {
      label: 'Minesweeper',
      active: activeView === 'minesweeper',
      onClick: () => onSelectView('minesweeper'),
    },
    {
      label: 'Apps',
      active: activeView === 'apps',
      onClick: () => onSelectView('apps'),
    },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[#171d29] bg-[#090b0f]/92 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1160px] items-center justify-between gap-8 px-4 sm:px-6">
        <button
          type="button"
          onClick={() => onSelectView('hub', 'all')}
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-left font-display text-lg font-semibold tracking-tight text-[#f3f6fb] transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          <BrandMark className="h-6 w-6 shrink-0" />
          <span>Compil Play</span>
        </button>

        <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className={`relative shrink-0 whitespace-nowrap py-1 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 ${
                item.active ? 'text-[#f8fafc]' : 'text-[#8e9ab0] hover:text-[#dce3ef]'
              }`}
            >
              {item.label}
              {item.active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-amber-500"
                />
              )}
            </button>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => onSelectView('hub', 'casino')}
          className="shrink-0 whitespace-nowrap rounded-lg border border-[#263144] bg-[#141a25] px-4 py-2 font-mono text-xs font-semibold tabular-nums text-emerald-400 transition-colors hover:border-[#36445c] hover:bg-[#1a2230] focus-visible:outline-2 focus-visible:outline-offset-2"
          title="Free-play virtual bankroll"
        >
          {formatMoney(balance)}
        </button>
      </div>

      {/* Compact single-row mobile navigation */}
      <nav
        aria-label="Mobile quick links"
        className="flex items-center gap-1 overflow-x-auto border-t border-[#161e2b] px-3 py-1.5 md:hidden"
      >
        <button
          type="button"
          onClick={() => onSelectView('hub', 'all')}
          className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium ${
            activeView === 'hub' && hubFilter === 'all'
              ? 'bg-[#1a2333] text-amber-400'
              : 'text-[#8e9ab0]'
          }`}
        >
          All 17
        </button>
        <button
          type="button"
          onClick={() => onSelectView('hub', 'slots')}
          className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium ${
            activeView === 'hub' && hubFilter === 'slots'
              ? 'bg-[#1a2333] text-amber-400'
              : 'text-[#8e9ab0]'
          }`}
        >
          Slots (4)
        </button>
        <button
          type="button"
          onClick={() => onSelectView('hub', 'casino')}
          className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium ${
            activeView === 'hub' && hubFilter === 'casino'
              ? 'bg-[#1a2333] text-amber-400'
              : 'text-[#8e9ab0]'
          }`}
        >
          Casino
        </button>
        <button
          type="button"
          onClick={() => onSelectView('hub', 'arcade')}
          className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium ${
            activeView === 'hub' && hubFilter === 'arcade'
              ? 'bg-[#1a2333] text-amber-400'
              : 'text-[#8e9ab0]'
          }`}
        >
          Arcade
        </button>
        <button
          type="button"
          onClick={() => onSelectView('minesweeper')}
          className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium ${
            activeView === 'minesweeper' ? 'bg-[#1a2333] text-amber-400' : 'text-[#8e9ab0]'
          }`}
        >
          Minesweeper
        </button>
        <button
          type="button"
          onClick={() => onSelectView('apps')}
          className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium ${
            activeView === 'apps' ? 'bg-[#1a2333] text-amber-400' : 'text-[#8e9ab0]'
          }`}
        >
          Apps
        </button>
      </nav>
    </header>
  );
}
