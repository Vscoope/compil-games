import {
  ArrowUpRight,
  Dices,
  Gamepad2,
  Home,
  Menu,
  Scissors,
  Sparkles,
  X,
} from 'lucide-react';
import type { GameId, HubFilter, ViewId } from '../lib/types';
import { GameThumbIcon } from './GameCoverArt';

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
  icon?: typeof Home;
  gameId?: GameId;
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
      gameId: 'alleyloot',
      active: activeView === 'alleyloot',
      onClick: () => go('alleyloot'),
    },
    {
      label: 'Ashfall',
      gameId: 'ashfall',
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
      gameId: 'slots',
      active: activeView === 'slots',
      onClick: () => go('slots'),
    },
    {
      label: 'Diamond 5×3',
      gameId: 'slots5',
      active: activeView === 'slots5',
      onClick: () => go('slots5'),
    },
    {
      label: 'Cluster Cascade',
      gameId: 'fruitcascade',
      active: activeView === 'fruitcascade',
      onClick: () => go('fruitcascade'),
    },
  ];

  const originals: SidebarItem[] = [
    {
      label: 'All Casino (15)',
      icon: Dices,
      active: activeView === 'hub' && hubFilter === 'casino',
      onClick: () => go('hub', 'casino'),
    },
    {
      label: 'Mines',
      gameId: 'mines',
      active: activeView === 'mines',
      onClick: () => go('mines'),
    },
    {
      label: 'Plinko',
      gameId: 'plinko',
      active: activeView === 'plinko',
      onClick: () => go('plinko'),
    },
    {
      label: 'Dice',
      gameId: 'dice',
      active: activeView === 'dice',
      onClick: () => go('dice'),
    },
    {
      label: 'Limbo',
      gameId: 'limbo',
      active: activeView === 'limbo',
      onClick: () => go('limbo'),
    },
    {
      label: 'Towers',
      gameId: 'towers',
      active: activeView === 'towers',
      onClick: () => go('towers'),
    },
    {
      label: 'Crash',
      gameId: 'crash',
      active: activeView === 'crash',
      onClick: () => go('crash'),
    },
    {
      label: 'Blackjack',
      gameId: 'blackjack',
      active: activeView === 'blackjack',
      onClick: () => go('blackjack'),
    },
    {
      label: 'Roulette',
      gameId: 'roulette',
      active: activeView === 'roulette',
      onClick: () => go('roulette'),
    },
    {
      label: 'Video Poker',
      gameId: 'videopoker',
      active: activeView === 'videopoker',
      onClick: () => go('videopoker'),
    },
    {
      label: 'Hi-Lo Cards',
      gameId: 'hilo',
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
      gameId: 'minesweeper',
      active: activeView === 'minesweeper',
      onClick: () => go('minesweeper'),
    },
    {
      label: '2048',
      gameId: '2048',
      active: activeView === '2048',
      onClick: () => go('2048'),
    },
    {
      label: 'Snake',
      gameId: 'snake',
      active: activeView === 'snake',
      onClick: () => go('snake'),
    },
    {
      label: 'Connect Four',
      gameId: 'connectfour',
      active: activeView === 'connectfour',
      onClick: () => go('connectfour'),
    },
    {
      label: 'Tic-Tac-Toe',
      gameId: 'tictactoe',
      active: activeView === 'tictactoe',
      onClick: () => go('tictactoe'),
    },
    {
      label: 'Memory Match',
      gameId: 'memory',
      active: activeView === 'memory',
      onClick: () => go('memory'),
    },
    {
      label: 'Simon Says',
      gameId: 'simon',
      active: activeView === 'simon',
      onClick: () => go('simon'),
    },
    {
      label: 'Reaction Test',
      gameId: 'reaction',
      active: activeView === 'reaction',
      onClick: () => go('reaction'),
    },
  ];

  const renderGroup = (title: string, items: SidebarItem[]) => (
    <div className="space-y-0.5">
      {!collapsed && (
        <div className="px-3 pb-1 pt-2 text-[11px] font-semibold text-[#6b7280]">{title}</div>
      )}
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.label}
            type="button"
            title={collapsed ? item.label : undefined}
            onClick={item.onClick}
            className={`flex w-full items-center gap-2.5 rounded px-2.5 py-1.5 text-left text-[13px] font-medium transition-colors ${
              item.active
                ? 'bg-[#15181e] text-white'
                : 'text-[#9ca3af] hover:bg-[#0e1014] hover:text-white'
            } ${collapsed ? 'justify-center px-0' : ''}`}
          >
            {item.gameId ? (
              <GameThumbIcon id={item.gameId} className="h-5 w-5" />
            ) : Icon ? (
              <Icon className={`h-4 w-4 shrink-0 ${item.active ? 'text-[#60a5fa]' : 'text-[#6b7280]'}`} />
            ) : null}
            {!collapsed && <span className="truncate">{item.label}</span>}
          </button>
        );
      })}
    </div>
  );

  const railContent = (
    <div className="flex h-full flex-col bg-[#090b0e] text-[#e2e5ea]">
      {/* Sidebar Top Controls */}
      <div
        className={`flex h-14 shrink-0 items-center border-b border-[#15181e] px-3 ${
          collapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label="Toggle sidebar"
          className="hidden h-9 w-9 items-center justify-center rounded text-[#9ca3af] hover:bg-[#0e1014] hover:text-white lg:flex"
        >
          <Menu className="h-4 w-4" />
        </button>

        {!collapsed && (
          <span className="hidden text-xs font-semibold text-[#6b7280] lg:inline">Menu</span>
        )}

        <span className="text-sm font-semibold text-white lg:hidden">Compil Play</span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="flex h-8 w-8 items-center justify-center rounded text-[#9ca3af] hover:bg-[#0e1014] hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Navigation Groups */}
      <div className="flex-1 space-y-3 overflow-y-auto px-2 py-3">
        {renderGroup('Featured', featured)}
        <div className="border-t border-[#15181e]" />
        {renderGroup('Slots', slots)}
        <div className="border-t border-[#15181e]" />
        {renderGroup('Originals & Casino', originals)}
        <div className="border-t border-[#15181e]" />
        {renderGroup('Arcade', arcade)}
      </div>

      {/* External App Switcher Link */}
      <div className="shrink-0 border-t border-[#15181e] p-2">
        <a
          href="https://framecut.compil.me/"
          target="_blank"
          rel="noopener noreferrer"
          title="FrameCut (framecut.compil.me)"
          className={`flex w-full items-center gap-2.5 rounded bg-[#0e1014] px-3 py-2.5 text-xs font-semibold text-[#e2e5ea] transition-colors hover:bg-[#15181e] hover:text-white ${
            collapsed ? 'justify-center px-0' : ''
          }`}
        >
          <Scissors className="h-4 w-4 shrink-0 text-[#60a5fa]" />
          {!collapsed && (
            <>
              <span className="flex-1 truncate">FrameCut</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#6b7280]" />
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
        className={`sticky top-0 hidden h-screen shrink-0 border-r border-[#15181e] transition-[width] duration-150 lg:block ${
          collapsed ? 'w-[60px]' : 'w-[216px]'
        }`}
      >
        {railContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-50 flex bg-[#040507]/75 backdrop-blur-xs lg:hidden"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="h-full w-[240px] border-r border-[#262b36] shadow-2xl"
          >
            {railContent}
          </aside>
        </div>
      )}
    </>
  );
}
