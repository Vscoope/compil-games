import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { FastForward, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import {
  ensureServerSeedHash,
  loadProvablyFairState,
  rotateSeedPair,
  saveProvablyFairState,
  type ProvablyFairState,
} from '../../lib/provablyFair';
import { playSound } from '../../lib/sound';
import { ProvablyFairModal } from './ProvablyFairModal';

/**
 * Shared Provably Fair seed hook so every Originals game uses the exact same
 * server seed hash, editable client seed, and incrementing nonce in localStorage.
 */
export function useProvablyFair() {
  const [pfState, setPfState] = useState<ProvablyFairState>(() => loadProvablyFairState());
  const pfRef = useRef<ProvablyFairState>(pfState);

  useEffect(() => {
    let alive = true;
    ensureServerSeedHash(pfRef.current).then((hydrated) => {
      if (!alive) return;
      if (hydrated.serverSeedHash !== pfRef.current.serverSeedHash) {
        pfRef.current = hydrated;
        setPfState(hydrated);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  const consumeNonce = useCallback((): { serverSeed: string; clientSeed: string; nonce: number } => {
    const current = pfRef.current;
    const snap = {
      serverSeed: current.serverSeed,
      clientSeed: current.clientSeed,
      nonce: current.nonce,
    };
    const next = { ...current, nonce: current.nonce + 1 };
    pfRef.current = next;
    saveProvablyFairState(next);
    setPfState(next);
    return snap;
  }, []);

  const rotateSeeds = useCallback(async (nextClientSeed: string) => {
    const next = await rotateSeedPair(pfRef.current, nextClientSeed);
    pfRef.current = next;
    setPfState(next);
    playSound('chip');
  }, []);

  return { pfState, consumeNonce, rotateSeeds };
}

interface OriginalsShellProps {
  title: string;
  subtitle?: string;
  sidebar: ReactNode;
  children: ReactNode;
  pfState: ProvablyFairState;
  onRotateSeeds: (nextClientSeed: string) => void;
  muted: boolean;
  onToggleMute: () => void;
  instant?: boolean;
  onToggleInstant?: () => void;
}

export function OriginalsShell({
  title,
  subtitle,
  sidebar,
  children,
  pfState,
  onRotateSeeds,
  muted,
  onToggleMute,
  instant,
  onToggleInstant,
}: OriginalsShellProps) {
  const [showFairness, setShowFairness] = useState(false);

  return (
    <section className="animate-panel-in">
      <div className="overflow-hidden rounded-lg border border-[#2f4553] bg-[#0f212e] shadow-xl">
        <div className="grid lg:grid-cols-[296px_1fr]">
          {/* Left Stake-Style Control Panel */}
          <aside className="order-2 flex flex-col gap-3.5 border-t border-[#2f4553] bg-[#213743] p-4 lg:order-1 lg:border-r lg:border-t-0">
            {sidebar}
          </aside>

          {/* Right Game Canvas Stage */}
          <div className="relative order-1 flex min-h-[480px] flex-col bg-[#0f212e] p-4 sm:p-6 lg:order-2">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2.5">
                <h1 className="font-display text-xl font-bold tracking-tight text-white">{title}</h1>
                {subtitle && <span className="text-xs text-[#879cb0]">{subtitle}</span>}
              </div>
            </div>
            <div className="flex flex-1 flex-col items-center justify-center">{children}</div>
          </div>
        </div>

        {/* Bottom Stake Utility Footer Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#2f4553] bg-[#0f212e] px-4 py-2.5 text-xs text-[#b1bad3]">
          <div className="flex items-center gap-1">
            {onToggleInstant && (
              <button
                type="button"
                onClick={onToggleInstant}
                aria-pressed={instant}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1.5 font-medium transition-colors ${
                  instant ? 'bg-[#213743] text-[#00e701]' : 'hover:bg-[#1a2c38] hover:text-white'
                }`}
              >
                <FastForward className="h-3.5 w-3.5" />
                <span>Instant</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleMute}
              className="flex items-center gap-1.5 rounded px-2.5 py-1.5 font-medium hover:bg-[#1a2c38] hover:text-white"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span>{muted ? 'Muted' : 'Audio'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowFairness(true)}
            className="flex items-center gap-1.5 rounded px-2.5 py-1.5 font-semibold text-white hover:bg-[#1a2c38]"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#00e701]" />
            <span>Fairness</span>
          </button>
        </div>
      </div>

      <ProvablyFairModal
        open={showFairness}
        state={pfState}
        onClose={() => setShowFairness(false)}
        onRotate={onRotateSeeds}
      />
    </section>
  );
}
