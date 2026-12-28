import { RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { formatMoney } from '../../lib/storage';

const CHIP_VALUES = [25, 50, 100, 250, 500, 1000];

interface BankrollBarProps {
  balance: number;
  bet: number;
  onBetChange?: (amount: number) => void;
  disabled?: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onResetBankroll: () => void;
  showChips?: boolean;
}

export function BankrollBar({
  balance,
  bet,
  onBetChange,
  disabled = false,
  muted,
  onToggleMute,
  onResetBankroll,
  showChips = true,
}: BankrollBarProps) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-[#1c2331] pb-4">
      <div className="flex flex-wrap items-center gap-6">
        <div>
          <div className="text-[11px] font-medium text-[#6f7b91]">Balance</div>
          <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-[#f2f5fa]">
            {formatMoney(balance)}
          </div>
        </div>
        <div className="h-7 w-px bg-[#1c2331]" aria-hidden="true" />
        <div>
          <div className="text-[11px] font-medium text-[#6f7b91]">Wager</div>
          <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-amber-400">
            {formatMoney(bet)}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {showChips && onBetChange && (
          <div className="flex flex-wrap items-center gap-0.5 rounded-md border border-[#1f2837] bg-[#0a0d13] p-0.5">
            {CHIP_VALUES.map((val) => {
              const active = bet === val;
              return (
                <button
                  key={val}
                  type="button"
                  disabled={disabled || val > balance}
                  onClick={() => onBetChange(val)}
                  className={`whitespace-nowrap rounded-[4px] px-2.5 py-1.5 font-mono text-xs font-medium tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
                    active
                      ? 'bg-[#222c3d] text-amber-300'
                      : 'text-[#8e9ab0] hover:bg-[#141a24] hover:text-[#e6ecf5]'
                  }`}
                >
                  ${val >= 1000 ? `${val / 1000}k` : val}
                </button>
              );
            })}
            <button
              type="button"
              disabled={disabled || balance <= 0}
              onClick={() => onBetChange(Math.max(1, Math.min(balance, 5000)))}
              className="whitespace-nowrap rounded-[4px] px-2.5 py-1.5 text-xs font-medium text-[#8e9ab0] transition-colors hover:bg-[#141a24] hover:text-[#e6ecf5] disabled:cursor-not-allowed disabled:opacity-30"
            >
              Max
            </button>
          </div>
        )}

        {balance < 25 && !disabled && (
          <button
            type="button"
            onClick={onResetBankroll}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-[#06130e] hover:bg-emerald-400"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>New Life</span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
          className="flex h-8 w-8 items-center justify-center rounded-md border border-[#1f2837] bg-[#0a0d13] text-[#8a96ab] transition-colors hover:border-[#324056] hover:text-[#f2f5fa]"
        >
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}
