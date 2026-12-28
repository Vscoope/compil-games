import { useEffect, useState } from 'react';
import { Check, Copy, RefreshCw, ShieldCheck, X } from 'lucide-react';
import type { ProvablyFairState } from '../../lib/provablyFair';
import { computeSpinHash, shortHash } from '../../lib/provablyFair';

interface ProvablyFairModalProps {
  open: boolean;
  state: ProvablyFairState;
  onClose: () => void;
  onRotate: (nextClientSeed: string) => void;
}

export function ProvablyFairModal({
  open,
  state,
  onClose,
  onRotate,
}: ProvablyFairModalProps) {
  const [clientInput, setClientInput] = useState(state.clientSeed);
  const [activeTab, setActiveTab] = useState<'seeds' | 'verify'>('seeds');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [previewHash, setPreviewHash] = useState('');

  useEffect(() => {
    setClientInput(state.clientSeed);
  }, [state.clientSeed, open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    computeSpinHash(state.serverSeed, state.clientSeed, state.nonce).then((h) => {
      if (!cancelled) setPreviewHash(h);
    });
    return () => {
      cancelled = true;
    };
  }, [open, state.serverSeed, state.clientSeed, state.nonce]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopy = (label: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedField(label);
    window.setTimeout(() => setCopiedField(null), 1200);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040507]/80 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[480px] rounded-lg border border-[#262b36] bg-[#0e1014] text-[#ffffff] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#262b36] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#60a5fa]" />
            <h2 className="text-sm font-semibold">Fairness</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close fairness modal"
            className="rounded p-1 text-[#9ca3af] hover:bg-[#15181e] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 pt-4">
          <div className="inline-flex w-full rounded-full bg-[#090b0e] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('seeds')}
              className={`flex-1 rounded-full py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'seeds' ? 'bg-[#262b36] text-white' : 'text-[#9ca3af] hover:text-white'
              }`}
            >
              Seeds
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('verify')}
              className={`flex-1 rounded-full py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'verify' ? 'bg-[#262b36] text-white' : 'text-[#9ca3af] hover:text-white'
              }`}
            >
              Verify
            </button>
          </div>
        </div>

        {activeTab === 'seeds' ? (
          <div className="space-y-4 p-5 text-xs">
            <div>
              <label className="mb-1.5 block font-medium text-[#9ca3af]">
                Active Server Seed (Hashed SHA-256)
              </label>
              <div className="flex items-center gap-1 rounded border border-[#262b36] bg-[#090b0e] px-3 py-2">
                <span className="flex-1 truncate font-mono text-[11px] text-white">
                  {state.serverSeedHash}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('hash', state.serverSeedHash)}
                  className="shrink-0 p-1 text-[#9ca3af] hover:text-white"
                  title="Copy hash"
                >
                  {copiedField === 'hash' ? (
                    <Check className="h-3.5 w-3.5 text-[#60a5fa]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label htmlFor="pf-client-seed" className="mb-1.5 block font-medium text-[#9ca3af]">
                  New Client Seed
                </label>
                <input
                  id="pf-client-seed"
                  type="text"
                  value={clientInput}
                  onChange={(e) => setClientInput(e.target.value)}
                  className="w-full rounded border border-[#262b36] bg-[#090b0e] px-3 py-2 font-mono text-[11px] text-white focus:border-[#475569] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-medium text-[#9ca3af]">Nonce</label>
                <div className="rounded border border-[#262b36] bg-[#090b0e] px-3 py-2 font-mono text-[11px] tabular-nums text-white">
                  {state.nonce}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onRotate(clientInput)}
              className="flex w-full items-center justify-center gap-2 rounded bg-[#2563eb] py-2.5 text-xs font-bold text-[#ffffff] transition-colors hover:bg-[#3b82f6]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Rotate Seed Pair</span>
            </button>

            {state.lastServerSeed && (
              <div className="space-y-1.5 rounded border border-[#262b36] bg-[#090b0e] p-3 text-[11px] text-[#9ca3af]">
                <div className="font-semibold text-white">Previous Revealed Seed Pair</div>
                <div className="flex justify-between gap-2">
                  <span>Server Seed</span>
                  <span className="font-mono text-[#60a5fa]">{shortHash(state.lastServerSeed)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Client Seed</span>
                  <span className="font-mono text-white">{state.lastClientSeed}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Final Nonce</span>
                  <span className="font-mono tabular-nums text-white">{state.lastNonce ?? 0}</span>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3 p-5 text-xs text-[#9ca3af]">
            <p className="leading-relaxed">
              Every round uses unbiased Web Crypto <code className="font-mono text-white">crypto.getRandomValues</code> rejection sampling paired with your rotating SHA-256 server seed hash, editable client seed, and incrementing nonce.
            </p>
            <div>
              <div className="mb-1 font-medium text-[#9ca3af]">Current Round SHA-256 Digest Preview</div>
              <div className="break-all rounded border border-[#262b36] bg-[#090b0e] p-3 font-mono text-[11px] text-[#60a5fa]">
                {previewHash || 'Computing digest...'}
              </div>
            </div>
            <p className="text-[11px] text-[#6b7280]">
              Rotate your seed pair anytime to reveal the unhashed previous server seed for independent auditing.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
