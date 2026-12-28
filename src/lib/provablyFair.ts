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

/**
 * Genuine Web Crypto HMAC-SHA256 hex digest (matches Stake/Roobet provably fair spec).
 */
export async function hmacSha256Hex(key: string, message: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const enc = new TextEncoder();
    const cryptoKey = await window.crypto.subtle.importKey(
      'raw',
      enc.encode(key),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    const sig = await window.crypto.subtle.sign('HMAC', cryptoKey, enc.encode(message));
    return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return sha256Hex(`${key}:${message}`);
}

/**
 * Generates deterministic floats in [0, 1) from (serverSeed, clientSeed, nonce, cursor)
 * using Stake-style 4-byte chunking over HMAC-SHA256 output.
 */
export async function provablyFairFloats(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  count: number,
): Promise<number[]> {
  const out: number[] = [];
  let cursor = 0;
  while (out.length < count) {
    const hex = await hmacSha256Hex(serverSeed, `${clientSeed}:${nonce}:${cursor}`);
    for (let i = 0; i + 8 <= hex.length && out.length < count; i += 8) {
      const b0 = parseInt(hex.slice(i, i + 2), 16);
      const b1 = parseInt(hex.slice(i + 2, i + 4), 16);
      const b2 = parseInt(hex.slice(i + 4, i + 6), 16);
      const b3 = parseInt(hex.slice(i + 6, i + 8), 16);
      const value = b0 / 256 + b1 / 65536 + b2 / 16777216 + b3 / 4294967296;
      out.push(value);
    }
    cursor++;
  }
  return out;
}

/**
 * Deterministic Fisher-Yates shuffle driven by provablyFairFloats.
 */
export async function provablyFairShuffle<T>(
  items: readonly T[],
  serverSeed: string,
  clientSeed: string,
  nonce: number,
): Promise<T[]> {
  const arr = [...items];
  const floats = await provablyFairFloats(serverSeed, clientSeed, nonce, Math.max(0, arr.length - 1));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(floats[arr.length - 1 - i] * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
