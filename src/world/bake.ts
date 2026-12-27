import * as THREE from "three";
import type { Lamp } from "./lights";

const REACH: Record<Lamp["kind"], number> = { lantern: 4.6, bulb: 2.6, tube: 4.4, street: 7.5 };

/**
 * Paints the light of all small lamps into a mesh once, while the stage is built. Hundreds of lanterns then colour walls, road and
 * people without costing anything during play.
 */
export function bakeLamps(geometry: THREE.BufferGeometry, lamps: readonly Lamp[], attribute = "position", power = 1): void {
  const spots = geometry.getAttribute(attribute), normals = attribute === "position" ? geometry.getAttribute("normal") : null, light = new Float32Array(spots.count * 3);
  const cell = 6, grid = new Map<string, { lamp: Lamp; color: THREE.Color }[]>();
  for (const lamp of lamps) {
    const entry = { lamp, color: new THREE.Color(lamp.color).multiplyScalar((lamp.power ?? 1) * power) }, cx = Math.floor(lamp.x / cell), cz = Math.floor(lamp.z / cell);
    for (let dx = -1; dx <= 1; dx += 1) for (let dz = -1; dz <= 1; dz += 1) { const key = `${cx + dx}:${cz + dz}`; const list = grid.get(key); if (list) list.push(entry); else grid.set(key, [entry]); }
  }
  for (let index = 0; index < spots.count; index += 1) {
    const x = spots.getX(index), y = spots.getY(index), z = spots.getZ(index);
    for (const { lamp, color } of grid.get(`${Math.floor(x / cell)}:${Math.floor(z / cell)}`) ?? []) {
      const dx = lamp.x - x, dy = lamp.y - y, dz = lamp.z - z, far = Math.hypot(dx, dy, dz), reach = REACH[lamp.kind];
      if (far > reach * 1.6) continue;
      const facing = normals ? Math.max(0.12, (normals.getX(index) * dx + normals.getY(index) * dy + normals.getZ(index) * dz) / (far || 1) * 0.75 + 0.25) : 0.7;
      const share = (facing * Math.pow(Math.max(0, 1 - far / (reach * 1.6)), 2) * 3.4) / (1 + far * 0.35);
      light[index * 3]! += color.r * share; light[index * 3 + 1]! += color.g * share; light[index * 3 + 2]! += color.b * share;
    }
  }
  geometry.setAttribute("baked", attribute === "position" ? new THREE.Float32BufferAttribute(light, 3) : new THREE.InstancedBufferAttribute(light, 3));
}
