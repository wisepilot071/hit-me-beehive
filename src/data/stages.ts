import type { PatternId } from "./patterns";

export type StageId = "temple" | "A" | "B" | "C" | "D" | "E" | "finale" | "night";
export type TowerKind = "belt" | "gate" | "shelf" | "cat" | "twins" | "walls" | "queen" | "mirror" | "sun" | "suns";
export type Creature = "damp" | "cough" | "watcher" | "fever";

export interface BarrageDef {
  tower: TowerKind;
  /** Key of the gold word on the tower's board. */
  board: string;
  waveOne: PatternId[];
  waveTwo: PatternId[];
  climax: PatternId[];
  /** Scales the number of rockets. */
  force: number;
  /** One more volley after a false silence. */
  falseEnd?: boolean;
  /** The golden rocket always comes, for the easy breath before the last tower. */
  gift?: boolean;
  boards?: number;
  sickness?: Creature[];
}

export interface StageDef {
  id: StageId;
  bpm: number;
  kind: "yard" | "street" | "field";
  length: number;
  width: number;
  /** Luck needed for every window of the stage together: about 1.4 times what an average first run earns. */
  cost: number;
  barrages: BarrageDef[];
}

const barrage = (tower: TowerKind, board: string, waveOne: PatternId[], waveTwo: PatternId[], climax: PatternId[], force: number, extra: Partial<BarrageDef> = {}): BarrageDef =>
  ({ tower, board, waveOne, waveTwo, climax, force, ...extra });

export const STAGES: Record<StageId, StageDef> = {
  temple: {
    id: "temple", bpm: 84, kind: "yard", length: 60, width: 40, cost: 60,
    barrages: [barrage("belt", "peace", ["belt"], ["belt"], ["belt"], 1)],
  },
  A: {
    id: "A", bpm: 92, kind: "street", length: 220, width: 8, cost: 5000,
    barrages: [
      barrage("gate", "goodLuck", ["row"], ["row"], ["row"], 0.8),
      barrage("gate", "comeHome", ["fan"], ["fan"], ["fan", "row"], 0.95, { boards: 1 }),
      barrage("shelf", "longShelf", ["row"], ["row", "fan"], ["storm", "row"], 1.15, { boards: 2 }),
    ],
  },
  B: {
    id: "B", bpm: 100, kind: "street", length: 240, width: 10, cost: 7300,
    barrages: [
      barrage("gate", "openLate", ["row"], ["fan"], ["row", "fan"], 0.9),
      barrage("gate", "sweetRain", ["spiral"], ["spiral"], ["spiral"], 1, { sickness: ["damp"] }),
      barrage("gate", "goodHealth", ["spiral"], ["spiral", "row"], ["storm", "fan"], 1.05, { boards: 1, sickness: ["damp"] }),
      barrage("cat", "theCat", ["spiral"], ["row", "spiral"], ["storm", "spiral"], 1.2, { boards: 1, sickness: ["damp", "damp"] }),
    ],
  },
  C: {
    id: "C", bpm: 108, kind: "street", length: 180, width: 4.5, cost: 11000,
    barrages: [
      barrage("gate", "holdOn", ["fan"], ["spiral"], ["row", "fan"], 0.6),
      barrage("gate", "sleepWell", ["cross"], ["cross"], ["cross"], 0.62, { sickness: ["cough"] }),
      barrage("gate", "goodWork", ["cross"], ["cross", "row"], ["storm", "cross"], 0.7, { boards: 1, sickness: ["damp", "cough"] }),
      barrage("twins", "theTwins", ["cross"], ["cross", "spiral"], ["storm", "cross"], 0.78, { boards: 1, sickness: ["cough"] }),
    ],
  },
  D: {
    id: "D", bpm: 116, kind: "street", length: 200, width: 3.5, cost: 10000,
    barrages: [
      barrage("walls", "keepLeft", ["fuse"], ["fuse"], ["fuse"], 0.9),
      barrage("walls", "noSmoking", ["rain"], ["rain"], ["fuse", "rain"], 0.95, { sickness: ["cough"] }),
      barrage("walls", "handle", ["heartbeat"], ["fuse", "heartbeat"], ["storm", "fuse"], 1.05, { boards: 1, sickness: ["damp", "watcher"] }),
      barrage("walls", "goodLuck", ["fuse"], ["rain"], ["fuse"], 0.85, { gift: true }),
      barrage("queen", "theQueen", ["spiral"], ["heartbeat", "spiral"], ["storm", "spiral"], 1.2, { boards: 2, sickness: ["damp", "watcher"] }),
    ],
  },
  E: {
    id: "E", bpm: 120, kind: "street", length: 200, width: 7, cost: 14900,
    barrages: [
      barrage("gate", "safeHarbour", ["row"], ["heartbeat"], ["row", "fan"], 0.95),
      barrage("gate", "fairWind", ["swarm"], ["swarm"], ["swarm", "row"], 1, { sickness: ["damp"] }),
      barrage("gate", "lowTide", ["swarm", "row"], ["cross", "swarm"], ["storm", "swarm"], 1.05, { boards: 1, sickness: ["damp", "watcher"] }),
      barrage("gate", "comeHome", ["fan"], ["row"], ["fan"], 0.85, { gift: true }),
      barrage("mirror", "theMirror", ["swarm", "fan"], ["spiral", "swarm"], ["storm", "cross"], 1.2, { boards: 1, sickness: ["damp", "watcher"] }),
    ],
  },
  finale: {
    id: "finale", bpm: 132, kind: "field", length: 126, width: 6, cost: 0,
    barrages: [
      barrage("sun", "firstSun", ["row"], ["fan", "row"], ["row", "fan"], 0.95),
      barrage("sun", "secondSun", ["spiral"], ["cross"], ["spiral", "cross"], 1, { sickness: ["cough"] }),
      barrage("sun", "thirdSun", ["rain"], ["heartbeat", "rain"], ["storm", "rain"], 1.05, { falseEnd: true, boards: 1 }),
      barrage("sun", "goodLuck", ["fan"], ["swarm"], ["fan", "swarm"], 0.85, { gift: true }),
      barrage("sun", "holdOn", ["heartbeat"], ["spiral", "swarm"], ["storm", "cross"], 1.1, { falseEnd: true, sickness: ["damp", "fever"] }),
      barrage("suns", "tenThousand", ["row", "spiral"], ["cross", "heartbeat"], ["storm", "storm"], 1.25, { boards: 2, sickness: ["fever"] }),
    ],
  },
  night: { id: "night", bpm: 124, kind: "field", length: 126, width: 6, cost: 0, barrages: [barrage("suns", "noEnd", ["row"], ["fan"], ["storm"], 0.8)] },
};

/** The stages of one full run, in order. */
export const RUN: StageId[] = ["temple", "A", "B", "C", "D", "E", "finale"];
export const ROUTES: StageId[] = ["A", "B", "C", "D", "E"];
