/** Seeded random numbers: the same seed always gives the same barrage. */
export interface Random {
  /** 0 up to, not including, 1. */
  next(): number;
  range(from: number, to: number): number;
  int(below: number): number;
  chance(share: number): boolean;
  /** Bell curve around 0, almost always between -2 and 2. */
  bell(): number;
  pick<T>(items: readonly T[]): T;
}

export function createRandom(seed: number): Random {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (from, to) => from + (to - from) * next(),
    int: (below) => Math.floor(next() * below),
    chance: (share) => next() < share,
    bell: () => (next() + next() + next() + next() - 2) * 1.2,
    pick: (items) => items[Math.floor(next() * items.length)]!,
  };
}

/** Turns any text, such as a date, into a seed. */
export function seedFrom(text: string): number {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
  return hash >>> 0;
}
