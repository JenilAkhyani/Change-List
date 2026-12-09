export type Random = {
  next: () => number;
  int: (min: number, max: number) => number;
  pick: <T>(items: readonly T[]) => T;
  chance: (p: number) => boolean;
  binomial: (trials: number, p: number) => number;
};

export function createRandom(seed: number): Random {
  let state = seed >>> 0;

  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (min: number, max: number) =>
    min + Math.floor(next() * (max - min + 1));

  const pick = <T>(items: readonly T[]): T => items[int(0, items.length - 1)];

  const chance = (p: number) => next() < p;

  const binomial = (trials: number, p: number) => {
    let count = 0;
    for (let i = 0; i < trials; i++) {
      if (next() < p) count++;
    }
    return count;
  };

  return { next, int, pick, chance, binomial };
}
