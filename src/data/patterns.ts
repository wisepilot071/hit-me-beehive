export type PatternId = "belt" | "row" | "fan" | "spiral" | "cross" | "rain" | "heartbeat" | "swarm" | "fuse" | "storm";

export interface PatternDef {
  /** Rockets per second that are aimed at the arena, before difficulty. */
  rate: number;
  /** How far rockets land from the point they aim at, in metres. */
  spread: number;
  /** Seconds for one full movement. */
  period: number;
  /** What one hit is worth, for patterns with few rockets. */
  worth: number;
}

export const PATTERNS: Record<PatternId, PatternDef> = {
  belt: { rate: 11, spread: 0.7, period: 1, worth: 1 },
  row: { rate: 21, spread: 1, period: 3.4, worth: 1 },
  fan: { rate: 23, spread: 1.1, period: 3.8, worth: 1 },
  spiral: { rate: 22, spread: 1.05, period: 4.6, worth: 1 },
  cross: { rate: 24, spread: 1, period: 4.2, worth: 1 },
  rain: { rate: 21, spread: 1, period: 1.9, worth: 1 },
  heartbeat: { rate: 22, spread: 0.95, period: 2, worth: 1 },
  swarm: { rate: 3.4, spread: 0.4, period: 2.6, worth: 4 },
  fuse: { rate: 23, spread: 1.15, period: 4, worth: 1 },
  storm: { rate: 40, spread: 1.7, period: 6, worth: 1 },
};

/** Seconds of each part of a barrage. Silence comes from the difficulty mode. */
export interface Timeline {
  fuse: number;
  lead: number;
  waveOne: number;
  gapOne: number;
  waveTwo: number;
  gapTwo: number;
  climax: number;
  late: number;
  cheer: number;
}

export const TIMELINE: Timeline = { fuse: 4.4, lead: 0.4, waveOne: 6.5, gapOne: 2, waveTwo: 7, gapTwo: 2, climax: 5, late: 1.7, cheer: 3 };
export const BELT_TIMELINE: Timeline = { fuse: 2.6, lead: 0.1, waveOne: 5, gapOne: 1, waveTwo: 5, gapTwo: 0.6, climax: 3, late: 1, cheer: 2.6 };
export const SUNS_TIMELINE: Timeline = { fuse: 5, lead: 0.6, waveOne: 11, gapOne: 2, waveTwo: 13, gapTwo: 2, climax: 14, late: 2.2, cheer: 5 };

/** Shelves glow this long before their rockets arrive. */
export const WARNING = 0.75;

export const ROCKET = {
  pool: 700,
  slowest: 22,
  fastest: 32,
  shortest: 0.9,
  longest: 1.6,
  drop: 2.4,
  swarmSpeed: 6,
  swarmRush: 21,
  rainHeight: 15,
  dudChance: 0.012,
  dudFuse: 1,
  dudPause: 2.6,
  boardWarning: 1.15,
} as const;
