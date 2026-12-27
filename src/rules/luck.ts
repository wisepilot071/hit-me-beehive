import { LUCK } from "../data/tuning";
import { clamp } from "./geometry";

export interface HitLuck {
  front: boolean;
  chain: number;
  shouting: boolean;
  /** Multiplier of the difficulty mode. */
  mode: number;
  cape?: boolean;
  worth?: number;
}

/** Luck per hit = 1 x facing x chain x shout x difficulty. */
export function luckForHit({ front, chain, shouting, mode, cape = false, worth = 1 }: HitLuck): number {
  const facing = front ? LUCK.facing : cape ? LUCK.turnedWithCape : LUCK.turned;
  return worth * facing * chain * (shouting ? LUCK.shout : 1) * mode;
}

/** Steps are counted in tenths, so that ten bounces are exactly 1.0 and never 0.9999. */
export function growChain(chain: number, step: number = LUCK.chainStep): number {
  return clamp(Math.round((chain + step) * 10) / 10, LUCK.chainStart, LUCK.chainTop);
}

/** Carried luck can spill. Banked luck cannot. */
export interface Purse {
  carried: number;
  banked: number;
  earned: number;
}

export const createPurse = (banked = 0): Purse => ({ carried: 0, banked, earned: 0 });

export function earn(purse: Purse, amount: number): void {
  purse.carried += amount;
  purse.earned += amount;
}

export function bank(purse: Purse): number {
  const moved = Math.round(purse.carried);
  purse.banked += moved;
  purse.carried = 0;
  return moved;
}

/** Takes a share of the carried luck away and returns how much. */
export function spill(purse: Purse, share: number): number {
  const lost = purse.carried * clamp(share, 0, 1);
  purse.carried -= lost;
  return lost;
}
