import * as THREE from "three";
import { humanShape } from "../characters/human";
import { humanMaterial } from "../characters/humanMaterial";
import { CROWD_COATS, CROWD_HELMETS } from "../data/palettes";
import { bakeLamps } from "./bake";
import type { Lamp } from "./lights";

export interface Standing { x: number; y: number; z: number; yaw: number; size?: number }

/** People at the roadside sway, crouch, wave and jump. The graphics card moves them, all from one draw call. */
const POSE = `
  // Calm people sway. As the chain grows more of them join the bounce, until the street jumps as one.
  float joins = smoothstep(aMood.x - 0.12, aMood.x + 0.05, uJoin), beat = abs(sin((uBeat + aMood.y * 0.05) * 3.14159));
  float up = (1.0 - (1.0 - beat) * (1.0 - beat)) * joins, wild = max(uWave * (0.75 + 0.25 * sin(uTime * 9.0 + aMood.x * 40.0)), up * 0.8);
  float duck = uCrouch * (0.75 + aMood.y * 0.25);
  // Under fire people pull their heads in and turn their arms in front of them.
  move = vec4(aMood.x * 6.28, 0.05, 0.03 + sin(uTime * (0.8 + aMood.y) + aMood.x * 30.0) * 0.035 + duck * 0.2, clamp(duck * 0.75 + (1.0 - up) * joins * 0.14, 0.0, 1.0));
  float raise = mix(0.12 + aMood.y * 0.25, 2.7, wild);
  arms = vec4(raise + sin(uTime * 8.0 + aMood.x * 50.0) * 0.2 * wild, raise, mix(0.5 + aMood.y, 0.35, wild) + duck * 0.9, 0.12 + wild * 0.62);
  arms.xy += duck * 1.2;
  lift = up * (0.26 + aMood.y * 0.12);`;

export class Crowd {
  readonly mesh: THREE.InstancedMesh;
  private readonly uniforms = { uBeat: { value: 0 }, uJoin: { value: 0 }, uCrouch: { value: 0 }, uWave: { value: 0 } };

  constructor(spots: readonly Standing[], most: number, lamps: readonly Lamp[]) {
    // When a slow device shows fewer people, it leaves out every n-th one instead of a whole side.
    const stride = Math.max(1, spots.length / Math.max(1, most)), shown = Array.from({ length: Math.floor(spots.length / stride) }, (_, index) => spots[Math.floor(index * stride)]!);
    const count = shown.length, geometry = humanShape(most > 300 ? 0.5 : 0.36), numbers = (size: number) => new Float32Array(Math.max(1, count) * size), coats = numbers(3), helmets = numbers(3), towels = numbers(3), moods = numbers(2), wears = numbers(4);
    this.mesh = new THREE.InstancedMesh(geometry, humanMaterial({ key: "crowd", uniforms: this.uniforms, head: "attribute vec2 aMood; uniform float uBeat, uJoin, uCrouch, uWave;", pose: POSE }), Math.max(1, count));
    this.mesh.count = count;
    const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), color = new THREE.Color();
    shown.forEach((spot, index) => {
      const size = (spot.size ?? 1) * (0.94 + Math.random() * 0.13);
      matrix.compose(new THREE.Vector3(spot.x, spot.y, spot.z), turn.setFromAxisAngle(up, spot.yaw + Math.PI + (Math.random() - 0.5) * 0.7), new THREE.Vector3(size, size, size));
      this.mesh.setMatrixAt(index, matrix);
      color.set(CROWD_COATS[index % CROWD_COATS.length]!).toArray(coats, index * 3);
      color.set(CROWD_HELMETS[(index * 7) % CROWD_HELMETS.length]!).toArray(helmets, index * 3);
      color.set(CROWD_COATS[(index * 3 + 1) % CROWD_COATS.length]!).multiplyScalar(0.9).toArray(towels, index * 3);
      moods.set([0.12 + Math.random() * 0.8, Math.random()], index * 2);
      wears.set([Math.random() * 1.3, 0, Math.random(), 0], index * 4);
    });
    for (const [name, data, size] of [["aCoat", coats, 3], ["aHelmet", helmets, 3], ["aTowel", towels, 3], ["aMood", moods, 2], ["aWear", wears, 4]] as const) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(data, size));
    const heads = shown.flatMap((spot) => [spot.x, spot.y + 1.2, spot.z]);
    geometry.setAttribute("aHead", new THREE.InstancedBufferAttribute(new Float32Array(heads.length > 0 ? heads : [0, 0, 0]), 3));
    bakeLamps(geometry, lamps, "aHead", 0.5);
    geometry.deleteAttribute("aHead");
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }

  /** `join` 0 to 1 is the share of people who jump with the player. */
  update(beat: number, join: number, crouch: number, wave: number): void {
    const { uniforms } = this;
    uniforms.uBeat.value = beat;
    uniforms.uJoin.value = join;
    uniforms.uCrouch.value = crouch;
    uniforms.uWave.value = wave;
  }
}
