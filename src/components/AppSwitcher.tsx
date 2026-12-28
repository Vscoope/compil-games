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
          className="group flex h-full flex-col rounded-lg border border-[#2f4553] bg-[#0f212e] p-6 text-left transition-colors hover:border-[#00e701]/60 hover:bg-[#142a3a]"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#213743] text-[#00e701]">
              <Scissors className="h-5 w-5" />
            </div>
            <ArrowUpRight className="h-5 w-5 text-[#879cb0] transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#00e701]" />
          </div>

          <div className="mt-5 font-mono text-xs text-[#879cb0]">framecut.compil.me</div>
          <h2 className="mt-1 font-display text-2xl font-bold text-white">FrameCut</h2>
          <p className="mt-2 flex-1 text-sm leading-relaxed text-[#b1bad3]">
            Convert full-length YouTube videos into vertical Shorts clips.
          </p>

          <div className="mt-6 flex items-center justify-between border-t border-[#213743] pt-4 text-xs">
            <span className="text-[#879cb0]">Video utility</span>
            <span className="inline-flex items-center gap-1 font-semibold text-[#00e701]">
              Open FrameCut
              <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </a>

        {/* Compil Play Current App */}
        <div className="flex h-full flex-col rounded-lg border border-[#2f4553] bg-[#0f212e] p-6">
          <div className="flex items-start justify-between gap-4">
            <BrandMark className="h-11 w-11" />
            <span className="text-xs font-semibold text-[#00e701]">Current app</span>
          </div>

          <div className="mt-5 font-mono text-xs text-[#879cb0]">compil.me</div>
          <h2 className="mt-1 font-display text-2xl font-bold text-white">Compil Play</h2>
          <p className="mt-2 flex-1 text-sm leading-relaxed text-[#b1bad3]">
            23 browser games featuring Stake/Roobet-style Originals (Mines, Plinko, Dice, Limbo,
            Towers, Crash), Alley Loot, Ashfall, 5 fair slots, and Minesweeper.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-[#213743] pt-4 text-xs">
            <button
              type="button"
              onClick={onOpenPlay}
              className="inline-flex items-center gap-1 font-semibold text-white hover:text-[#00e701]"
            >
              <span>All Games</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenSlots}
              className="inline-flex items-center gap-1 font-semibold text-[#00e701] hover:text-[#1fff20]"
            >
              <span>Slots</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenCasino}
              className="inline-flex items-center gap-1 font-semibold text-[#66b0ff] hover:text-white"
            >
              <span>Casino</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
