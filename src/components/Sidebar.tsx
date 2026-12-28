import {
  ArrowUpRight,
  Bomb,
  Clover,
  Dices,
  Flame,
  Gamepad2,
  Grid3x3,
  Home,
  Menu,
  Play,
  Scissors,
  Sparkles,
  Spade,
  TrendingUp,
  X,
} from 'lucide-react';
import type { HubFilter, ViewId } from '../lib/types';

interface SidebarProps {
  activeView: ViewId;
  hubFilter: HubFilter;
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onSelectView: (view: ViewId, filter?: HubFilter) => void;
}

interface SidebarItem {
  label: string;
  icon: typeof Home;
  active: boolean;
  onClick: () => void;
}

export function Sidebar({
  activeView,
  hubFilter,
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
  onSelectView,
}: SidebarProps) {
  const go = (view: ViewId, filter: HubFilter = 'all') => {
    onSelectView(view, filter);
    onCloseMobile();
  };

  const featured: SidebarItem[] = [
    {
      label: 'Lobby',
      icon: Home,
      active: activeView === 'hub' && hubFilter === 'all',
      onClick: () => go('hub', 'all'),
    },
    {
      label: 'Alley Loot',
      icon: Clover,
      active: activeView === 'alleyloot',
      onClick: () => go('alleyloot'),
    },
    {
      label: 'Ashfall',
      icon: Flame,
      active: activeView === 'ashfall',
      onClick: () => go('ashfall'),
    },
  ];

  const slots: SidebarItem[] = [
    {
      label: 'All Slots (5)',
      icon: Sparkles,
      active: activeView === 'hub' && hubFilter === 'slots',
      onClick: () => go('hub', 'slots'),
    },
    {
      label: 'Classic Slots',
      icon: Play,
      active: activeView === 'slots',
      onClick: () => go('slots'),
    },
    {
      label: 'Diamond 5×3',
      icon: Grid3x3,
      active: activeView === 'slots5',
      onClick: () => go('slots5'),
    },
    {
      label: 'Cluster Cascade',
      icon: Sparkles,
      active: activeView === 'fruitcascade',
      onClick: () => go('fruitcascade'),
    },
  ];

  const originals: SidebarItem[] = [
    {
      label: 'Casino (10)',
      icon: Dices,
      active: activeView === 'hub' && hubFilter === 'casino',
      onClick: () => go('hub', 'casino'),
    },
    {
      label: 'Blackjack',
      icon: Spade,
      active: activeView === 'blackjack',
      onClick: () => go('blackjack'),
    },
    {
      label: 'Roulette',
      icon: Dices,
      active: activeView === 'roulette',
      onClick: () => go('roulette'),
    },
    {
      label: 'Crash',
      icon: TrendingUp,
      active: activeView === 'crash',
      onClick: () => go('crash'),
    },
    {
      label: 'Video Poker',
      icon: Spade,
      active: activeView === 'videopoker',
      onClick: () => go('videopoker'),
    },
    {
      label: 'Hi-Lo Cards',
      icon: Play,
      active: activeView === 'hilo',
      onClick: () => go('hilo'),
    },
  ];

  const arcade: SidebarItem[] = [
    {
      label: 'Arcade (8)',
      icon: Gamepad2,
      active: activeView === 'hub' && hubFilter === 'arcade',
      onClick: () => go('hub', 'arcade'),
    },
    {
      label: 'Minesweeper',
      icon: Bomb,
      active: activeView === 'minesweeper',
      onClick: () => go('minesweeper'),
    },
    {
      label: '2048',
      icon: Grid3x3,
      active: activeView === '2048',
      onClick: () => go('2048'),
    },
    {
      label: 'Snake',
      icon: Gamepad2,
      active: activeView === 'snake',
      onClick: () => go('snake'),
    },
    {
      label: 'Connect Four',
      icon: Grid3x3,
      active: activeView === 'connectfour',
      onClick: () => go('connectfour'),
    },
  ];

  const renderGroup = (title: string, items: SidebarItem[]) => (
    <div className="space-y-0.5">
      {!collapsed && (
        <div className="px-3 pb-1 pt-2 text-[11px] font-semibold text-[#7b8fa1]">{title}</div>
      )}
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.label}
            type="button"
            title={collapsed ? item.label : undefined}
            onClick={item.onClick}
            className={`flex w-full items-center gap-2.5 rounded px-3 py-2 text-left text-[13px] font-medium transition-colors ${
              item.active
                ? 'bg-[#213743] text-white'
                : 'text-[#b1bad3] hover:bg-[#1a2c38] hover:text-white'
            } ${collapsed ? 'justify-center px-0' : ''}`}
          >
            <Icon className={`h-4 w-4 shrink-0 ${item.active ? 'text-[#00e701]' : 'text-[#879cb0]'}`} />
            {!collapsed && <span className="truncate">{item.label}</span>}
          </button>
        );
      })}
    </div>
  );

  const railContent = (
    <div className="flex h-full flex-col bg-[#0f212e] text-[#d5dceb]">
      {/* Sidebar Top Controls */}
      <div
        className={`flex h-14 shrink-0 items-center border-b border-[#213743] px-3 ${
          collapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label="Toggle sidebar"
          className="hidden h-9 w-9 items-center justify-center rounded text-[#b1bad3] hover:bg-[#1a2c38] hover:text-white lg:flex"
        >
          <Menu className="h-4 w-4" />
        </button>

        {!collapsed && (
          <span className="hidden text-xs font-semibold text-[#879cb0] lg:inline">Menu</span>
        )}

        <span className="text-sm font-semibold text-white lg:hidden">Compil Play</span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="flex h-8 w-8 items-center justify-center rounded text-[#b1bad3] hover:bg-[#1a2c38] hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Navigation Groups */}
      <div className="flex-1 space-y-3 overflow-y-auto px-2 py-3">
        {renderGroup('Featured', featured)}
        <div className="border-t border-[#213743]" />
        {renderGroup('Slots', slots)}
        <div className="border-t border-[#213743]" />
        {renderGroup('Casino', originals)}
        <div className="border-t border-[#213743]" />
        {renderGroup('Arcade', arcade)}
      </div>

      {/* External App Switcher Link */}
      <div className="shrink-0 border-t border-[#213743] p-2">
        <a
          href="https://framecut.compil.me/"
          target="_blank"
          rel="noopener noreferrer"
          title="FrameCut (framecut.compil.me)"
          className={`flex w-full items-center gap-2.5 rounded bg-[#1a2c38] px-3 py-2.5 text-xs font-semibold text-[#d5dceb] transition-colors hover:bg-[#213743] hover:text-white ${
            collapsed ? 'justify-center px-0' : ''
          }`}
        >
          <Scissors className="h-4 w-4 shrink-0 text-[#00e701]" />
          {!collapsed && (
            <>
              <span className="flex-1 truncate">FrameCut</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#879cb0]" />
            </>
          )}
        </a>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Rail */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 border-r border-[#213743] transition-[width] duration-150 lg:block ${
          collapsed ? 'w-[60px]' : 'w-[216px]'
        }`}
      >
        {railContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-50 flex bg-[#071118]/75 backdrop-blur-xs lg:hidden"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="h-full w-[240px] border-r border-[#2f4553] shadow-2xl"
          >
            {railContent}
          </aside>
        </div>
      )}
    </>
  );
}
