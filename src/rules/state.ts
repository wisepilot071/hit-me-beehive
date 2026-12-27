import type { Random } from "../core/random";
import type { EnvelopeId, FortuneId, GiftId, PairId } from "../data/gifts";
import type { Mode } from "../data/difficulty";
import type { StageDef } from "../data/stages";
import type { Barrage } from "./barrage";
import type { Fireball } from "./fireballs";
import type { BeatClock } from "./beat";
import type { Body } from "./damage";
import type { Spot } from "./geometry";
import type { Layout } from "./layout";
import type { Purse } from "./luck";
import type { RocketPool } from "./rockets";

/** What the player asks for in one step. x and y are relative to the camera: right and forward. */
export interface Command { x: number; y: number; bounce: boolean; turn: boolean; shout: boolean; gift: boolean }
export const REST: Command = { x: 0, y: 0, bounce: false, turn: false, shout: false, gift: false };

export type Phase = "walk" | "fuse" | "silence" | "barrage" | "cheer" | "lifted" | "over" | "done";

export type RouteEvent =
  | { type: "phase"; phase: Phase; station: number }
  | { type: "beat"; beat: number }
  | { type: "hit"; x: number; y: number; z: number; part: "cage" | "coat" | "visor"; bearer: number; luck: number; stuck: boolean; front: boolean }
  | { type: "ground" | "wall"; x: number; y: number; z: number }
  | { type: "fireball"; x: number; z: number }
  | { type: "landed"; x: number; z: number; caught: boolean; luck: number }
  | { type: "bounce"; result: "on" | "early" | "late" | "free"; chain: number }
  | { type: "shout" | "gold" | "stumble" | "volunteer" | "fall" | "tooPoor" | "refill" | "scrap" | "shaken" }
  | { type: "gift"; gift: GiftId; useful: boolean }
  | { type: "pair"; pair: PairId }
  | { type: "coat"; bearer: number; out: boolean }
  | { type: "visor"; step: number }
  | { type: "dud" | "pop"; x: number; z: number }
  | { type: "board"; x: number; z: number; side: number }
  | { type: "boardHit"; x: number; z: number; struck: boolean }
  | { type: "sick"; what: "damp" | "cough" | "watcher" | "fever"; born: boolean; x: number; z: number }
  | { type: "bank"; amount: number }
  | { type: "envelope"; envelope: EnvelopeId }
  | { type: "window"; family: string; price: number }
  | { type: "help"; help: string }
  | { type: "cat"; x: number; z: number }
  | { type: "mei"; station: number };

export interface ChairState extends Spot {
  /** The way the chair looks, before turning backs. */
  yaw: number;
  vx: number;
  vz: number;
  hop: number;
  y: number;
  turned: boolean;
  stumble: number;
  slowed: boolean;
}

export interface OwnedGift { id: GiftId; lent: boolean; left: number }

export interface Clutter extends Spot { reach: number; what: "scooter" | "stools" | "cone" | "crates" | "barrel"; yaw: number }
export interface Dud extends Spot { left: number }
export interface Board extends Spot { left: number; side: number }
export interface Damp extends Spot { hits: number; radius: number }
export interface Cough { x: number; y: number; z: number; bearer: number; beats: number }
export interface Watcher extends Spot { y: number; stare: number; wait: number }
export interface Fever extends Spot { radius: number }

/** Where a new try starts, and what it keeps: the barrages done, the luck, the rockets and the best chain up to that fire. */
export interface Checkpoint { done: number; banked: number; hits?: number; chain?: number }

export interface OpenWindow { family: string; price: number; slot: number; lit: boolean }

export interface RouteState {
  readonly stage: StageDef;
  readonly mode: Mode;
  readonly layout: Layout;
  readonly random: Random;
  readonly seed: number;
  readonly clock: BeatClock;
  readonly pool: RocketPool;
  readonly body: Body;
  readonly purse: Purse;
  readonly chair: ChairState;
  readonly events: RouteEvent[];
  phase: Phase;
  phaseTime: number;
  silence: number;
  /** The barrage the player is at, and how many are finished. */
  station: number;
  done: number;
  barrage: Barrage | null;
  chain: number;
  bestChain: number;
  hits: number;
  stuck: number;
  hitsThisStep: number;
  shoutsLeft: number;
  shouting: number;
  extraShouts: number;
  sureBeats: number;
  forgiven: boolean;
  lastBeat: number;
  /** On-beat bounces in a row beside a volunteer. */
  courting: number;
  volunteer: Spot | null;
  falls: number;
  fallsAt: number;
  gifts: OwnedGift[];
  sparePole: boolean;
  /** True once a bearer has dropped out on this route. */
  lost: boolean;
  fortune: FortuneId | null;
  /** Golden rockets caught since the last fire. */
  golden: number;
  scraps: (Spot & { taken: boolean })[];
  clutter: Clutter[];
  cat: Spot & { found: boolean };
  duds: Dud[];
  dudPause: number;
  fireballs: Fireball[];
  nextFireball: number;
  /** Fireballs caught on this route. */
  caught: number;
  boards: Board[];
  boardTimes: number[];
  damps: Damp[];
  coughs: Cough[];
  watcher: Watcher | null;
  fever: Fever | null;
  /** Seconds the player has stood at the fire or at a window. */
  dwell: number;
  dwellAt: string;
  banked: boolean;
  open: OpenWindow[];
  /** Families of this route that are still in the dark. */
  dark: { id: string; price: number }[];
  woke: string[];
  helps: number;
  secondBlast: number;
  endless: boolean;
  waves: number;
}

export const hasGift = (state: RouteState, id: GiftId): OwnedGift | undefined => state.gifts.find((gift) => gift.id === id);

export const isPair = (state: RouteState, a: GiftId, b: GiftId): boolean => {
  const first = hasGift(state, a), second = hasGift(state, b);
  return Boolean(first && second && !first.lent && !second.lent);
};

/** Is the chair under fire or about to be? */
export const underFire = (state: RouteState): boolean => state.phase === "barrage" || (state.phase === "lifted" && state.barrage !== null);
