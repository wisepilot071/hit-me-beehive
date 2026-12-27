/** Flat maths on the ground. Forward is -z, x is to the right, yaw turns left as it grows (as in three.js). */
export interface Spot { x: number; z: number }

export const forward = (yaw: number): Spot => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });
export const right = (yaw: number): Spot => ({ x: Math.cos(yaw), z: -Math.sin(yaw) });
export const distance = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

/** The shortest way round from one angle to another. */
export function turnTowards(from: number, to: number, share: number): number {
  const gap = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + gap * share;
}
