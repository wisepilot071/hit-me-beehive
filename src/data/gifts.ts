export type GiftId = "towel" | "coat" | "sausage" | "cape" | "pole" | "drum" | "belt" | "fuse" | "boat";

export interface GiftDef {
  id: GiftId;
  /** "press" gifts share one button, so two of them are never offered together. */
  use: "press" | "always";
  uses: number;
  lentUses?: number;
}

export const GIFTS: Record<GiftId, GiftDef> = {
  towel: { id: "towel", use: "press", uses: 2, lentUses: 1 },
  coat: { id: "coat", use: "always", uses: 0 },
  sausage: { id: "sausage", use: "press", uses: 1 },
  cape: { id: "cape", use: "always", uses: 0 },
  pole: { id: "pole", use: "always", uses: 0 },
  drum: { id: "drum", use: "always", uses: 0 },
  belt: { id: "belt", use: "press", uses: 1 },
  fuse: { id: "fuse", use: "always", uses: 0 },
  boat: { id: "boat", use: "always", uses: 0 },
};

/** How strong each gift is. The second number is the weaker version that Auntie Mei lends. */
export const GIFT_POWER = {
  coatHits: [1.25, 1.12],
  drumTiming: [1.3, 1.15],
  capeVisor: 0.7,
  fuseSilence: 1,
  beltReach: 6,
  beltHits: 30,
  boatSpeed: 0.7,
  dancersStep: 0.2,
} as const;

export const LENDABLE: GiftId[] = ["towel", "coat", "drum"];

/** The gift that glows because it suits the route. */
export const SUITS: Record<string, GiftId> = { A: "drum", B: "coat", C: "cape", D: "pole", E: "fuse", finale: "belt" };

export type PairId = "tower" | "dancers" | "cool" | "supper" | "tide";

export const PAIRS: { id: PairId; gifts: [GiftId, GiftId] }[] = [
  { id: "tower", gifts: ["belt", "coat"] },
  { id: "dancers", gifts: ["cape", "drum"] },
  { id: "cool", gifts: ["towel", "fuse"] },
  { id: "supper", gifts: ["sausage", "pole"] },
  { id: "tide", gifts: ["boat", "drum"] },
];

export type EnvelopeId = "luck" | "voice" | "water" | "glass" | "cat" | "feet" | "keepsake";

/** Printed in the README as well. Shares add up to 100. */
export const ENVELOPES: { id: EnvelopeId; share: number }[] = [
  { id: "luck", share: 35 },
  { id: "voice", share: 20 },
  { id: "water", share: 15 },
  { id: "glass", share: 10 },
  { id: "cat", share: 10 },
  { id: "feet", share: 5 },
  { id: "keepsake", share: 5 },
];

export type FortuneId = "fallLeft" | "fallRight" | "goldLate" | "goldTwice" | "blueSmoke" | "shortFuse" | "wind";

export const FORTUNES: FortuneId[] = ["fallLeft", "fallRight", "goldLate", "goldTwice", "blueSmoke", "shortFuse", "wind"];
