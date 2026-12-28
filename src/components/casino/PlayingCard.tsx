import { isRedSuit, rankLabel, suitSymbol, type PlayingCardData } from '../../lib/cards';

interface PlayingCardProps {
  card?: PlayingCardData;
  faceDown?: boolean;
  held?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function PlayingCard({
  card,
  faceDown = false,
  held = false,
  size = 'md',
  className = '',
}: PlayingCardProps) {
  const dims =
    size === 'sm'
      ? 'h-[82px] w-[58px] rounded-lg p-1.5'
      : size === 'lg'
        ? 'h-[138px] w-[98px] rounded-xl p-2.5'
        : 'h-[112px] w-[78px] rounded-xl p-2';

  if (faceDown || !card) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center border border-[#32425e] bg-[#162032] shadow-md ${dims} ${className}`}
        aria-label="Face-down card"
      >
        <div className="flex h-full w-full items-center justify-center rounded-md border border-dashed border-amber-500/35 bg-[#0f1623]">
          <span className="h-3 w-3 rotate-45 rounded-[2px] bg-amber-500/45" />
        </div>
      </div>
    );
  }

  const red = isRedSuit(card.suit);
  const symbol = suitSymbol(card.suit);
  const rank = rankLabel(card.rank);
  const colorClass = red ? 'text-rose-600' : 'text-slate-900';

  return (
    <div
      className={`animate-tile-pop relative flex shrink-0 flex-col justify-between border bg-[#f6f8fc] shadow-md select-none ${
        held ? 'border-amber-400 ring-2 ring-amber-400/70' : 'border-slate-300'
      } ${dims} ${colorClass} ${className}`}
      aria-label={`${rank} of ${card.suit}`}
    >
      <div className="flex items-start justify-between leading-none">
        <span
          className={`font-display font-bold tabular-nums ${
            size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-xl' : 'text-base'
          }`}
        >
          {rank}
        </span>
        <span className={size === 'sm' ? 'text-xs' : 'text-sm'}>{symbol}</span>
      </div>

      <div
        className={`text-center leading-none ${
          size === 'sm' ? 'text-2xl' : size === 'lg' ? 'text-5xl' : 'text-4xl'
        }`}
      >
        {symbol}
      </div>

      <div className="flex rotate-180 items-start justify-between leading-none opacity-80">
        <span
          className={`font-display font-bold tabular-nums ${
            size === 'sm' ? 'text-xs' : 'text-sm'
          }`}
        >
          {rank}
        </span>
        <span className="text-[11px]">{symbol}</span>
      </div>
    </div>
  );
}
