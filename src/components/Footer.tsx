import { ArrowUpRight } from 'lucide-react';
import type { HubFilter, ViewId } from '../lib/types';

interface FooterProps {
  onSelectView: (view: ViewId, filter?: HubFilter) => void;
}

export function Footer({ onSelectView }: FooterProps) {
  return (
    <footer className="mt-16 border-t border-[#182130]">
      <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-4 px-4 py-8 text-xs text-[#7c889e] sm:flex-row sm:items-center sm:px-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-medium text-[#b5c0d3]">Compil Play</span>
          <span aria-hidden="true">·</span>
          <span>16 browser games</span>
          <span aria-hidden="true">·</span>
          <span>Virtual credits only (no real money).</span>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => onSelectView('hub', 'slots')}
            className="whitespace-nowrap transition-colors hover:text-[#e6ecf5]"
          >
            Fair Slots
          </button>
          <button
            type="button"
            onClick={() => onSelectView('apps')}
            className="whitespace-nowrap transition-colors hover:text-[#e6ecf5]"
          >
            Compil Apps
          </button>
          <a
            href="https://framecut.compil.me/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 whitespace-nowrap text-amber-400 transition-colors hover:text-amber-300"
          >
            <span>FrameCut</span>
            <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>
      </div>
    </footer>
  );
}
