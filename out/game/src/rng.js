// Seeded RNG (Mulberry32) — deterministic, fast, no dependencies
export function createRNG(seed) {
  let state = seed >>> 0;
  return {
    next() {
      state = (state + 0x6D2B79F5) >>> 0;
      let z = state;
      z = Math.imul(z ^ (z >>> 15), 0x2127599BF);
      z = Math.imul(z ^ (z >>> 15), 0x2127599BF);
      z = z ^ (z >>> 16);
      return (z >>> 0) / 4294967296;
    },
    int(max) { return Math.floor(this.next() * max); },
    range(min, max) { return min + this.int(max - min + 1); },
    bool(p = 0.5) { return this.next() < p; },
    pick(arr) { return arr[this.int(arr.length)]; },
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = this.int(i + 1);
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    }
  };
}

export function hashSeed(str) {
  let h = 0x811C9DC5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}