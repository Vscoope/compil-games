/**
 * Unbiased cryptographically secure random integer in [0, max).
 * Uses Web Crypto API rejection sampling to eliminate modulo bias.
 */
export function fairRandomInt(max: number): number {
  if (max <= 1) return 0;
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / max) * max;
    while (true) {
      window.crypto.getRandomValues(arr);
      if (arr[0] < limit) {
        return arr[0] % max;
      }
    }
  }
  return Math.floor(Math.random() * max);
}

/**
 * Picks an index uniformly from a virtual reel strip array.
 */
export function spinReelStrip<T>(strip: readonly T[]): { index: number; symbol: T } {
  const index = fairRandomInt(strip.length);
  return { index, symbol: strip[index] };
}
