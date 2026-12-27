import * as THREE from "three";
import { drawn } from "./look";

const KNOTS = 12, LINK = 0.17;

/** A long cloth that flies behind a runner. A handful of knots on a string, pulled by wind and weight. */
export class Scarf {
  readonly mesh: THREE.Mesh;
  private readonly now: THREE.Vector3[];
  private readonly before: THREE.Vector3[];
  private readonly spots = new Float32Array(KNOTS * 2 * 3);
  private readonly geometry = new THREE.BufferGeometry();
  private readonly way = new THREE.Vector3();
  readonly color: THREE.Color;

  constructor(color: string, private readonly wide: number, private readonly side: number) {
    this.now = Array.from({ length: KNOTS }, () => new THREE.Vector3()); this.before = this.now.map((knot) => knot.clone());
    const index: number[] = [], normals = new Float32Array(KNOTS * 2 * 3).fill(0);
    for (let knot = 0; knot < KNOTS; knot += 1) { normals[knot * 6 + 1] = normals[knot * 6 + 4] = 1; if (knot < KNOTS - 1) { const a = knot * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.spots, 3).setUsage(THREE.DynamicDrawUsage)); this.geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3)); this.geometry.setIndex(index);
    const material = drawn({ key: "scarf", rim: 0.8 }, false, THREE.DoubleSide) as THREE.MeshToonMaterial;
    this.color = material.color; this.color.set(color);
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
  }

  /** `at` is the neck, `yaw` the way the runner looks. */
  update(at: THREE.Vector3, yaw: number, time: number, dt: number): void {
    const { now, before, way } = this, step = Math.min(dt, 1 / 30), backX = Math.sin(yaw), backZ = Math.cos(yaw), rightX = Math.cos(yaw), rightZ = -Math.sin(yaw);
    if (now[0]!.distanceToSquared(at) > 25) now.forEach((knot, index) => { knot.copy(at).add(way.set(backX, -0.3, backZ).multiplyScalar(index * LINK)); before[index]!.copy(knot); });
    now[0]!.set(at.x + rightX * this.side * 0.09 + backX * 0.1, at.y, at.z + rightZ * this.side * 0.09 + backZ * 0.1);
    for (let knot = 1; knot < KNOTS; knot += 1) {
      const spot = now[knot]!, old = before[knot]!, wave = Math.sin(time * 7 + knot * 0.75 + this.side) * 1.9;
      way.copy(spot).sub(old).multiplyScalar(0.93);
      old.copy(spot);
      spot.add(way); spot.x += (backX * 2.6 + rightX * wave) * step * step * 14; spot.z += (backZ * 2.6 + rightZ * wave) * step * step * 14; spot.y += (-3.4 + Math.sin(time * 5 + knot) * 2.2) * step * step * 10;
      if (spot.y < 0.12) spot.y = 0.12;
    }
    for (let round = 0; round < 3; round += 1) for (let knot = 1; knot < KNOTS; knot += 1) { const from = now[knot - 1]!, spot = now[knot]!; way.copy(spot).sub(from); const long = way.length() || 1; if (long > LINK) spot.copy(from).addScaledVector(way, LINK / long); }
    now.forEach((spot, knot) => { const wide = this.wide * (knot < 3 ? 0.55 + knot * 0.15 : 1 - Math.max(0, knot - 8) * 0.2), twist = Math.sin(time * 4 + knot * 0.6) * 0.35; this.spots.set([spot.x - rightX * wide, spot.y - twist * wide, spot.z - rightZ * wide, spot.x + rightX * wide, spot.y + twist * wide, spot.z + rightZ * wide], knot * 6); });
    this.geometry.getAttribute("position").needsUpdate = true;
  }
}
