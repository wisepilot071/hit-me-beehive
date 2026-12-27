import { DAMAGE } from "../data/tuning";
import { clamp } from "./geometry";

export type CoatStep = 0 | 1 | 2 | 3;
export const COAT_NAMES = ["clean", "sooty", "holed", "smoking"] as const;
export const VISOR_NAMES = ["clear", "smoked", "cracked", "broken"] as const;

export interface Coat {
  /** False when the pole is empty. */
  up: boolean;
  step: CoatStep;
  wear: number;
  burning: number;
}

export interface Body {
  coats: Coat[];
  visorStep: CoatStep;
  visorWear: number;
  /** 0 hears everything, 1 hears only a ringing. */
  deaf: number;
}

export interface DamageLimits { coatHits: number; visorHits: number }

const freshCoat = (up: boolean): Coat => ({ up, step: 0, wear: 0, burning: 0 });

/** Poles in order: front left, front right, back left, back right. */
export const createBody = (bearers: number): Body => ({ coats: [0, 1, 2, 3].map((index) => freshCoat(index < bearers)), visorStep: 0, visorWear: 0, deaf: 0 });

export const standing = (body: Body): number => body.coats.reduce((sum, coat) => sum + (coat.up ? 1 : 0), 0);

/** Returns true when this wear made the bearer drop out. */
export function wearCoat(coat: Coat, amount: number, limits: DamageLimits): boolean {
  if (!coat.up) return false;
  coat.wear += amount;
  while (coat.wear >= limits.coatHits) {
    coat.wear -= limits.coatHits;
    if (coat.step === 3) {
      Object.assign(coat, freshCoat(false));
      return true;
    }
    coat.step = (coat.step + 1) as CoatStep;
  }
  return false;
}

export function wearVisor(body: Body, amount: number, limits: DamageLimits): boolean {
  if (body.visorStep === 3) return false;
  body.visorWear += amount;
  if (body.visorWear < limits.visorHits) return false;
  body.visorWear -= limits.visorHits;
  body.visorStep = (body.visorStep + 1) as CoatStep;
  return true;
}

export function mendCoat(body: Body): boolean {
  const worst = body.coats.filter((coat) => coat.up).sort((a, b) => b.step - a.step || b.wear - a.wear)[0];
  if (!worst || (worst.step === 0 && worst.wear < 1)) return false;
  if (worst.step > 0) worst.step = (worst.step - 1) as CoatStep;
  worst.wear = 0;
  return true;
}

export function mendVisor(body: Body): boolean {
  if (body.visorStep === 0) return false;
  body.visorStep = (body.visorStep - 1) as CoatStep;
  body.visorWear = 0;
  return true;
}

/** Puts every fire out and returns how many coats were burning. */
export function dowse(body: Body): number {
  let out = 0;
  for (const coat of body.coats) {
    if (coat.burning > 0) out += 1;
    coat.burning = 0;
  }
  return out;
}

/** One bounce on the beat shakes burning rockets off every coat. */
export function shakeOff(body: Body): void {
  for (const coat of body.coats) {
    coat.burning = Math.max(0, coat.burning - 1);
    coat.wear = Math.max(0, coat.wear - DAMAGE.shake);
  }
}

export function fillPole(body: Body, index: number): void {
  Object.assign(body.coats[index]!, freshCoat(true));
}

export const emptyPole = (body: Body): number => body.coats.findIndex((coat) => !coat.up);

/** Where the chair leans: towards the empty poles, -1 to 1 on both axes. */
export function lean(body: Body): { x: number; z: number } {
  let x = 0, z = 0;
  body.coats.forEach((coat, index) => {
    if (coat.up) return;
    x += index % 2 === 0 ? -0.5 : 0.5;
    z += index < 2 ? -0.5 : 0.5;
  });
  return { x, z };
}

export function hear(body: Body, hits: number, dt: number): void {
  body.deaf = clamp(body.deaf + hits * DAMAGE.deafen - DAMAGE.recover * dt, 0, 1);
}
