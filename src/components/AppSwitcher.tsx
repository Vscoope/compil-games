import { ArrowRight, ArrowUpRight, Scissors } from 'lucide-react';
import { BrandMark } from './BrandMark';

interface AppSwitcherProps {
  onOpenPlay: () => void;
  onOpenCasino: () => void;
  onOpenSlots: () => void;
}

export function AppSwitcher({ onOpenPlay, onOpenCasino, onOpenSlots }: AppSwitcherProps) {
  return (
    <section className="animate-panel-in">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-[#f5f7fb] sm:text-4xl">
          Compil Apps
        </h1>
        <p className="mt-1.5 max-w-xl text-sm text-[#8e9ab0]">
          Switch between web apps running on compil.me subdomains.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {/* FrameCut External App */}
        <a
          href="https://framecut.compil.me/"
          target="_blank"
          rel="noopener noreferrer"
          className="group flex h-full flex-col rounded-xl border border-[#243044] bg-[#121721] p-6 text-left transition-[border-color,background-color,transform] duration-150 hover:-translate-y-0.5 hover:border-amber-500/50 hover:bg-[#151c29] focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/12 text-amber-400">
              <Scissors className="h-5 w-5" />
            </div>
            <ArrowUpRight className="h-5 w-5 text-[#7d8aa1] transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-amber-400" />
          </div>

          <div className="mt-5 font-mono text-xs text-[#7d8aa1]">framecut.compil.me</div>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#f5f7fb]">FrameCut</h2>
          <p className="mt-2 flex-1 text-sm leading-relaxed text-[#929fb5]">
            Convert full-length YouTube videos into vertical Shorts clips.
          </p>

          <div className="mt-6 flex items-center justify-between border-t border-[#1d2636] pt-4 text-xs">
            <span className="text-[#8e9ab0]">Video utility</span>
            <span className="inline-flex items-center gap-1 font-semibold text-amber-400">
              Open FrameCut
              <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </a>

        {/* Compil Play Current App */}
        <div className="flex h-full flex-col rounded-xl border border-emerald-500/30 bg-[#121721] p-6">
          <div className="flex items-start justify-between gap-4">
            <BrandMark className="h-11 w-11" />
            <span className="text-xs font-medium text-emerald-400">Current app</span>
          </div>

          <div className="mt-5 font-mono text-xs text-[#7d8aa1]">compil.me</div>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#f5f7fb]">Compil Play</h2>
          <p className="mt-2 flex-1 text-sm leading-relaxed text-[#929fb5]">
            17 browser games featuring Minesweeper, arcade classics, 4 fair virtual slots, and a
            free-play casino starting at $10,000 in virtual credits.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-[#1d2636] pt-4 text-xs">
            <button
              type="button"
              onClick={onOpenPlay}
              className="inline-flex items-center gap-1 font-semibold text-[#f3f6fb] hover:text-amber-400"
            >
              <span>All Games</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenSlots}
              className="inline-flex items-center gap-1 font-semibold text-amber-400 hover:text-amber-300"
            >
              <span>Fair Slots</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenCasino}
              className="inline-flex items-center gap-1 font-semibold text-emerald-400 hover:text-emerald-300"
            >
              <span>Virtual Casino</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
