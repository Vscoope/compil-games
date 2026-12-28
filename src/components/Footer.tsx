import { ArrowUpRight } from 'lucide-react';
import type { HubFilter, ViewId } from '../lib/types';

interface FooterProps {
  onSelectView: (view: ViewId, filter?: HubFilter) => void;
}

export function Footer({ onSelectView }: FooterProps) {
  return (
    <footer className="mt-14 border-t border-[#15181e] bg-[#090b0e]">
      <div className="mx-auto flex max-w-[1360px] flex-col items-start justify-between gap-4 px-4 py-6 text-xs text-[#6b7280] sm:flex-row sm:items-center sm:px-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-semibold text-white">Compil Play</span>
          <span aria-hidden="true">·</span>
          <span>23 browser games</span>
          <span aria-hidden="true">·</span>
          <span>Virtual credits only (no real money).</span>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <button
            type="button"
            onClick={() => onSelectView('hub', 'slots')}
            className="whitespace-nowrap transition-colors hover:text-white"
          >
            Slots
          </button>
          <button
            type="button"
            onClick={() => onSelectView('apps')}
            className="whitespace-nowrap transition-colors hover:text-white"
          >
            Compil Apps
          </button>
          <a
            href="https://framecut.compil.me/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-[#60a5fa] transition-colors hover:text-[#93c5fd]"
          >
            <span>FrameCut</span>
            <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>
      </div>
    </footer>
  );
}
