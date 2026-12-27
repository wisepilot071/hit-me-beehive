/** The town of the open map, in metres. North is -z, the harbour lies in the south. */
export const XS = [-94, -47, -3, 43, 92] as const;
export const ZS = [-92, -48, -2, 45, 90] as const;
export const ROAD = { half: 5, pavement: 2.6, alley: 2.1 } as const;
export const EDGE = { west: -101, east: 99, north: -99, south: 97 } as const;

export type BlockKind = "shops" | "homes" | "temple" | "market" | "park" | "station" | "school" | "cinema" | "harbour" | "hall";
/** Blocks that are open squares. Each of them has a tower. */
export type SquareKind = Exclude<BlockKind, "shops" | "homes">;
/** Rows from north to south, columns from west to east. */
export const BLOCKS: readonly (readonly BlockKind[])[] = [
  ["homes", "school", "homes", "station"],
  ["market", "shops", "hall", "shops"],
  ["shops", "park", "shops", "cinema"],
  ["temple", "homes", "harbour", "homes"],
];

export type PowerId = "thunder" | "orb" | "heal" | "rush" | "devil" | "phoenix" | "still" | "crown";
export type TowerShapeId = "gate" | "shelf" | "mirror" | "twins" | "cat" | "sun" | "queen";

export interface TowerDef {
  block: SquareKind;
  shape: TowerShapeId;
  width: number;
  height: number;
  /** Colour of its fire, its beam, its devil and its power. */
  color: string;
  /** Hits that wake the devil inside. */
  need: number;
  /** Seconds of the race and of the fire. */
  race: number;
  fire: number;
  /** Rockets in the tower. When all of them have flown, the fire is over. */
  shots: number;
  power: PowerId;
  /** The sickness devil in this tower: how much it takes, how fast it walks. */
  devil: { name: string; life: number; pace: number };
}

export const TOWERS: readonly TowerDef[] = [
  { block: "temple", shape: "gate", width: 8, height: 7, color: "#3FA9FF", need: 12, race: 22, fire: 24, shots: 100, power: "thunder", devil: { name: "Frost Fever", life: 8, pace: 2.6 } },
  { block: "market", shape: "shelf", width: 13, height: 5.4, color: "#22E0D0", need: 18, race: 30, fire: 26, shots: 140, power: "orb", devil: { name: "The Howler", life: 12, pace: 3 } },
  { block: "park", shape: "mirror", width: 6, height: 9, color: "#5BE06A", need: 24, race: 28, fire: 27, shots: 160, power: "heal", devil: { name: "Mirebloom", life: 15, pace: 2.8 } },
  { block: "station", shape: "twins", width: 3.4, height: 9, color: "#FF4050", need: 30, race: 38, fire: 28, shots: 180, power: "rush", devil: { name: "Red Ague", life: 18, pace: 4 } },
  { block: "school", shape: "sun", width: 6, height: 12, color: "#FF3D9E", need: 34, race: 32, fire: 29, shots: 210, power: "devil", devil: { name: "Nightmaw", life: 22, pace: 3.6 } },
  { block: "cinema", shape: "cat", width: 7, height: 7, color: "#FF9A2E", need: 40, race: 38, fire: 30, shots: 240, power: "phoenix", devil: { name: "Cinderwing", life: 25, pace: 4.2 } },
  { block: "harbour", shape: "gate", width: 10, height: 9, color: "#A77BFF", need: 44, race: 28, fire: 31, shots: 270, power: "still", devil: { name: "The Hourless", life: 26, pace: 3.4 } },
  { block: "hall", shape: "queen", width: 4.4, height: 11, color: "#FFE27A", need: 48, race: 30, fire: 38, shots: 360, power: "crown", devil: { name: "The Pale King", life: 28, pace: 3.8 } },
];

/** The fight. Every hit charges the runner, and a flash straight through the devil lets the charge go. */
export const DEVIL = { time: 48, reach: 3.4, aim: 11, every: 1.8, charge: 40, radius: 1.3 } as const;
/** Light for every won level, enough for the first thing to build. */
export const PRIZE = 25;
/** A power is stronger when its tower was beaten well: these shares of the needed hits give the second and third grade. */
export const GRADES = [1.6, 2.4] as const;

/** Seconds of the short parts between race and fire. `last` is for the rockets that still fly, `next` until the next level calls. */
export const BEATS = { arrive: 3.2, tally: 3, reload: 3.6, wake: 3.4, gift: 7, wave: 5.2, rest: 1.3, last: 2, next: 15 } as const;

export const RUN = {
  jog: 6.4, sprint: 9.6, bike: 15, grip: 9, bikeGrip: 3.4,
  /** Breath: full is 1. */
  tire: 0.2, breathe: 0.24, radius: 0.45,
  jump: 6.4, bounce: 1.7, bounces: 2, bounceTime: 0.22, gravity: 18,
  flashSpeed: 40, flashTime: 0.2, flashWait: 3.4, slowTime: 0.9, slow: 0.35,
} as const;

export const POWER = {
  wait: 15,
  seconds: { thunder: 4.5, orb: 1.8, heal: 4, rush: 6, devil: 6, phoenix: 5.5, still: 3.6, crown: 8 } as Record<PowerId, number>,
  /** Each grade above the first lasts this much longer. */
  grade: 0.3,
  thunderReach: 12, orbReach: 17, bladeReach: 3.4, rushSpeed: 1.55, healHits: 6, phoenixReach: 2.5, crownReach: 4,
} as const;

export const COMBO = { time: 2.6, step: 0.1, most: 3 } as const;

export interface RivalDef { name: string; line: string; coat: string; helmet: string; cape: string; jog: number; sprint: number; skill: number; nerve: number }
/** Seven rivals. Skill is how well they read a rocket, nerve how close to the tower they dare to stand. */
export const RIVALS: readonly RivalDef[] = [
  { name: "Kito", line: "Never slept a festival night", coat: "#D9512C", helmet: "#1A1C22", cape: "#FF8A4A", jog: 6.6, sprint: 9.7, skill: 0.72, nerve: 0.9 },
  { name: "Mara", line: "Knows every alley", coat: "#1E8C7A", helmet: "#E8E4DA", cape: "#5CE0C4", jog: 6.3, sprint: 9.4, skill: 0.66, nerve: 0.7 },
  { name: "Bram", line: "Slow, but nothing stops him", coat: "#6B5B3A", helmet: "#2C3A2E", cape: "#B8A05A", jog: 5.4, sprint: 7.9, skill: 0.6, nerve: 1 },
  { name: "Suli", line: "Dances through the sparks", coat: "#A03C8E", helmet: "#2A1230", cape: "#F08AE0", jog: 6.1, sprint: 9.8, skill: 0.58, nerve: 0.6 },
  { name: "Odo", line: "Came for the noodles", coat: "#C9A227", helmet: "#5A3E12", cape: "#FFE28A", jog: 5.7, sprint: 8.4, skill: 0.46, nerve: 0.5 },
  { name: "Nell", line: "Fixes bikes, rides faster", coat: "#4A6FA5", helmet: "#DDE6F2", cape: "#9CC4FF", jog: 6, sprint: 9.1, skill: 0.5, nerve: 0.65 },
  { name: "Finn", line: "First year, big mouth", coat: "#7FA03A", helmet: "#F2F2EA", cape: "#C8F07A", jog: 6.2, sprint: 8.8, skill: 0.38, nerve: 0.4 },
];

export type ProjectId = "lamps" | "blossom" | "shops" | "fountain" | "billboards" | "boats" | "wheel" | "statue";
/** What light can build. Votes count towards the mayor. */
export const PROJECTS: readonly { id: ProjectId; cost: number; votes: number }[] = [
  { id: "lamps", cost: 25, votes: 15 }, { id: "blossom", cost: 45, votes: 25 }, { id: "shops", cost: 65, votes: 35 }, { id: "fountain", cost: 90, votes: 50 },
  { id: "billboards", cost: 115, votes: 60 }, { id: "boats", cost: 140, votes: 70 }, { id: "wheel", cost: 175, votes: 90 }, { id: "statue", cost: 220, votes: 120 },
];

/** Powers in the order in which their towers call. */
export const POWER_ORDER: readonly PowerId[] = TOWERS.map(({ power }) => power);
