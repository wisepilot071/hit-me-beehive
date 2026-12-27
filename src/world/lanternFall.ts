import * as THREE from "three";
import { COLOR } from "../data/palettes";
import type { TowerView } from "./tower";

const COUNT = 90;

/** The Cat's paper skin burns away, the bare frame blinks once, and then it falls apart into lanterns that drift off. */
export class LanternFall {
  readonly mesh: THREE.InstancedMesh;
  private time = -1;
  private readonly spots: { x: number; y: number; z: number; way: number; pace: number }[] = [];
  private readonly matrix = new THREE.Matrix4();
  private readonly place = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly size = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(private readonly tower: TowerView) {
    const shape = new THREE.CylinderGeometry(0.16, 0.16, 0.42, 8, 2), points = shape.getAttribute("position");
    for (let index = 0; index < points.count; index += 1) { const swell = 1 + 0.5 * (1 - Math.pow(points.getY(index) / 0.21, 2)); points.setX(index, points.getX(index) * swell); points.setZ(index, points.getZ(index) * swell); }
    this.mesh = new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial({ color: new THREE.Color(COLOR.lantern).multiplyScalar(1.5) }), COUNT);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    for (let index = 0; index < COUNT; index += 1) {
      const angle = Math.random() * Math.PI, far = Math.sqrt(Math.random()) * 3.4;
      this.spots.push({ x: tower.spot.x + Math.cos(angle) * far, y: 0.4 + Math.sin(angle) * far * 1.7, z: tower.spot.z - 1.4 + Math.random() * 2.2, way: Math.random() * 6.28, pace: 0.5 + Math.random() });
    }
  }

  start(): void { if (this.time < 0) this.time = 0; }

  update(dt: number): void {
    if (this.time < 0) return;
    this.time += dt;
    const { time, tower } = this, part = Math.min(1, Math.max(0, (time - 1.3) / 1.2));
    // One blink of the empty frame, then it is gone.
    tower.group.visible = time < 1.3 || (time > 1.55 && time < 1.8);
    this.mesh.count = time > 1.3 ? COUNT : 0;
    this.spots.forEach((spot, index) => {
      const age = Math.max(0, time - 1.8), rise = age * spot.pace * 0.9, wide = age * 0.35 * spot.pace;
      this.place.set(spot.x + Math.sin(spot.way) * wide + Math.sin(time * 0.8 + index) * 0.16, spot.y + rise - Math.max(0, 0.5 - age) * 0.6, spot.z + Math.cos(spot.way) * wide);
      this.mesh.setMatrixAt(index, this.matrix.compose(this.place, this.turn.setFromAxisAngle(this.up, spot.way + time * 0.4), this.size.setScalar(part * Math.max(0, 1 - Math.max(0, age - 16) / 6))));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
