import type * as THREE from "three";
import type { AshGround } from "./ash";
import type { SmokeField } from "./smoke";
import type { SparkField } from "./sparks";

export interface Fields { sparks: SparkField; smoke: SmokeField; ash: AshGround }

/** A fireball lands: on the chair as a burst of light, or on the road as a crater of red paper. */
export function explode({ sparks, smoke, ash }: Fields, at: { x: number; z: number }, caught: boolean): void {
  const y = caught ? 2.2 : 0.3, { x, z } = at;
  sparks.burst(x, y, z, caught ? 110 : 60, caught ? 11 : 7, 0, 0.5, 0, caught ? [1.5, 0.72, 0.18] : [1.4, 0.5, 0.12], caught ? 1.1 : 0.8);
  for (let puff = 0; puff < (caught ? 5 : 3); puff += 1) smoke.puff(x + Math.sin(puff * 2) * 0.9, y, z + Math.cos(puff * 2) * 0.9, Math.sin(puff * 2) * 1.6, 1, Math.cos(puff * 2) * 1.6, 1.9, 1.5, 0.45);
  for (let ring = 0; ring < 9; ring += 1) ash.add(x + Math.sin(ring * 0.7) * 1.7, z + Math.cos(ring * 0.7) * 1.7, 0.3, 1);
}

/** The firecracker belt goes off in a ring around the chair. */
export function beltRing({ sparks, smoke }: Fields, at: THREE.Vector3): void {
  for (let part = 0; part < 26; part += 1) {
    const turn = (part / 26) * Math.PI * 2, dx = Math.sin(turn), dz = Math.cos(turn);
    sparks.burst(at.x + dx * 1.8, 1, at.z + dz * 1.8, 9, 8, dx, 0.3, dz);
    smoke.puff(at.x + dx * 2, 0.8, at.z + dz * 2, dx * 3, 0.4, dz * 3, 1.5, 1.6, 0.4);
  }
}
