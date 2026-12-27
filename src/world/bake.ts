import * as THREE from "three";
import type { Lamp } from "./lights";

const REACH: Record<Lamp["kind"], number> = { lantern: 4.6, bulb: 2.6, tube: 4.4, street: 7.5 };

/** Lamps are sorted into square cells of this size, in metres, so that a wall only asks the ones nearby. */
const CELL = 6;
const keyOf = (cx: number, cz: number): number => (cx + 500) * 1000 + cz + 500;

/**
 * Paints the light of all small lamps into a mesh once, while the stage is built. Hundreds of lanterns then colour walls, road and
 * people without costing anything during play.
 */
export function bakeLamps(geometry: THREE.BufferGeometry, lamps: readonly Lamp[], attribute = "position", power = 1): void {
  const spots = geometry.getAttribute(attribute).array, sides = attribute === "position" ? geometry.getAttribute("normal").array : null, count = spots.length / 3, light = new Float32Array(count * 3);
  const grid = new Map<number, number[]>(), color = new THREE.Color();
  // Six numbers for each lamp, stored in every cell it can reach: place, colour. The seventh is its reach.
  for (const lamp of lamps) {
    color.set(lamp.color).multiplyScalar((lamp.power ?? 1) * power);
    const cx = Math.floor(lamp.x / CELL), cz = Math.floor(lamp.z / CELL), reach = REACH[lamp.kind] * 1.6;
    for (let dx = -1; dx <= 1; dx += 1) for (let dz = -1; dz <= 1; dz += 1) {
      const key = keyOf(cx + dx, cz + dz), list = grid.get(key) ?? [];
      list.push(lamp.x, lamp.y, lamp.z, color.r, color.g, color.b, reach);
      grid.set(key, list);
    }
  }
  let lastKey = NaN, near: number[] | undefined;
  for (let index = 0; index < light.length; index += 3) {
    const x = spots[index]!, y = spots[index + 1]!, z = spots[index + 2]!, key = keyOf(Math.floor(x / CELL), Math.floor(z / CELL));
    if (key !== lastKey) { lastKey = key; near = grid.get(key); }
    if (!near) continue;
    for (let at = 0; at < near.length; at += 7) {
      const dx = near[at]! - x, dy = near[at + 1]! - y, dz = near[at + 2]! - z, reach = near[at + 6]!, square = dx * dx + dy * dy + dz * dz;
      if (square > reach * reach) continue;
      const far = Math.sqrt(square) || 1e-6, fade = 1 - far / reach;
      const facing = sides ? Math.max(0.12, ((sides[index]! * dx + sides[index + 1]! * dy + sides[index + 2]! * dz) / far) * 0.75 + 0.25) : 0.7;
      const share = (facing * fade * fade * 3.4) / (1 + far * 0.35);
      light[index]! += near[at + 3]! * share; light[index + 1]! += near[at + 4]! * share; light[index + 2]! += near[at + 5]! * share;
    }
  }
  geometry.setAttribute("baked", attribute === "position" ? new THREE.BufferAttribute(light, 3) : new THREE.InstancedBufferAttribute(light, 3));
}
