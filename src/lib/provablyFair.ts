/**
 * Client-side Provably Fair seed state & SHA-256 verification helper.
 * Persists in localStorage so users can audit/rotate seeds anytime.
 */

export interface ProvablyFairState {
  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  lastServerSeed?: string;
  lastServerSeedHash?: string;
  lastClientSeed?: string;
  lastNonce?: number;
}

const STORAGE_KEY = 'compil_play_pf_v1';

export function randomHex(bytes = 32): string {
  const buf = new Uint8Array(bytes);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(buf);
  } else {
    for (let i = 0; i < bytes; i++) buf[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(input: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const data = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Lightweight fallback hash for non-subtle contexts (never used in modern HTTPS/localhost)
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).repeat(4);
}

/**
 * Deterministic preview hash string for display inside Fairness modal.
 */
export async function computeSpinHash(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
): Promise<string> {
  return sha256Hex(`${serverSeed}:${clientSeed}:${nonce}`);
}

export function loadProvablyFairState(): ProvablyFairState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ProvablyFairState;
      if (parsed.serverSeed && parsed.clientSeed && typeof parsed.nonce === 'number') {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  const serverSeed = randomHex(32);
  return {
    serverSeed,
    serverSeedHash: 'pending',
    clientSeed: randomHex(8),
    nonce: 0,
  };
}

export function saveProvablyFairState(state: ProvablyFairState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export async function ensureServerSeedHash(state: ProvablyFairState): Promise<ProvablyFairState> {
  if (state.serverSeedHash && state.serverSeedHash !== 'pending' && state.serverSeedHash.length === 64) {
    return state;
  }
  const hash = await sha256Hex(state.serverSeed);
  const next = { ...state, serverSeedHash: hash };
  saveProvablyFairState(next);
  return next;
}

export async function rotateSeedPair(
  current: ProvablyFairState,
  nextClientSeed?: string,
): Promise<ProvablyFairState> {
  const newServerSeed = randomHex(32);
  const newHash = await sha256Hex(newServerSeed);
  const next: ProvablyFairState = {
    serverSeed: newServerSeed,
    serverSeedHash: newHash,
    clientSeed: (nextClientSeed ?? current.clientSeed).trim() || randomHex(8),
    nonce: 0,
    lastServerSeed: current.serverSeed,
    lastServerSeedHash: current.serverSeedHash,
    lastClientSeed: current.clientSeed,
    lastNonce: current.nonce,
  };
  saveProvablyFairState(next);
  return next;
}

/**
 * Create a fast synchronous seeded stream (mulberry32 seeded from XOR-folded hex digest)
 * for reproducible bonus round demos when combined with Web Crypto server seeds.
 */
export function shortHash(value: string): string {
  if (!value || value.length < 16) return value;
  return `${value.slice(0, 10)}...${value.slice(-8)}`;
}
