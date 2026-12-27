import * as THREE from "three";
import { CROWD_COATS, CROWD_HELMETS } from "../data/palettes";
import { bakeLamps } from "./bake";
import { Folder } from "./folder";
import type { Lamp } from "./lights";
import { paint } from "./materials";

export interface Standing { x: number; y: number; z: number; yaw: number; size?: number }

/** One small clumsy astronaut: long coat, full-face helmet, cloth cape around the neck. Colours are painted per person. */
export function personShape(): THREE.BufferGeometry {
  const folder = new Folder(), coat = "#ffffff", helmet = "#ff0000", dark = "#000000", cape = "#00ff00";
  folder.box(-0.12, 0, 0, 0.16, 0.5, 0.2, dark);
  folder.box(0.12, 0, 0, 0.16, 0.5, 0.2, dark);
  folder.post(0, 0.42, 0, 0.34, 0.92, 6, coat, { taper: 0.66 });
  folder.box(-0.33, 0.62, 0.03, 0.15, 0.62, 0.18, coat, { roll: -0.12 });
  folder.box(0.33, 0.62, 0.03, 0.15, 0.62, 0.18, coat, { roll: 0.12 });
  folder.post(0, 1.2, 0, 0.3, 0.2, 6, cape, { taper: 0.6 });
  folder.ball(0, 1.53, 0, 0.21, helmet, { tall: 1.06 });
  folder.box(0, 1.46, 0.13, 0.27, 0.13, 0.12, dark);
  return folder.geometry();
}

const HEAD = `attribute vec3 aCoat, aHelmet; attribute vec2 aMood; uniform float uBeat, uJoin, uCrouch, uWave; varying vec3 vCoat, vHelmet, vMask;`;
const BODY = `
  vCoat = aCoat; vHelmet = aHelmet; vMask = color;
  // Calm people sway. As the chain grows more of them join the bounce, until the street jumps as one.
  float joins = smoothstep(aMood.x - 0.12, aMood.x + 0.05, uJoin);
  float hop = abs(sin((uBeat + aMood.y * 0.05) * 3.14159));
  hop = (1.0 - pow(1.0 - hop, 2.0)) * joins * (0.34 + aMood.y * 0.12);
  float sway = sin(uTime * (0.9 + aMood.y) + aMood.x * 30.0) * 0.045 * (1.0 - joins);
  transformed.x += sway * transformed.y;
  float arms = step(0.26, abs(position.x)) * step(0.6, position.y) * step(position.y, 1.3);
  float raise = max(uWave * (0.8 + 0.2 * sin(uTime * 9.0 + aMood.x * 40.0)), joins * hop * 2.2);
  transformed.x += arms * sign(position.x) * raise * (position.y - 0.62) * 0.32; transformed.y += arms * raise * 0.5;
  transformed.y *= 1.0 - uCrouch * 0.34 * (0.7 + aMood.y * 0.3);
  transformed.z += uCrouch * 0.12 * position.y;
  transformed.y += hop;`;

/** Hundreds of people in one draw call. The graphics card makes them sway, crouch, wave and jump on the player's beat. */
export class Crowd {
  readonly mesh: THREE.InstancedMesh;
  private readonly uniforms = { uBeat: { value: 0 }, uJoin: { value: 0 }, uCrouch: { value: 0 }, uWave: { value: 0 } };
  private readonly spots: Standing[];

  constructor(spots: readonly Standing[], most: number, lamps: readonly Lamp[]) {
    // When a slow device shows fewer people, it leaves out every n-th one instead of a whole side.
    const stride = Math.max(1, spots.length / Math.max(1, most));
    this.spots = Array.from({ length: Math.floor(spots.length / stride) }, (_, index) => spots[Math.floor(index * stride)]!);
    const geometry = personShape(), count = this.spots.length, coats = new Float32Array(count * 3), helmets = new Float32Array(count * 3), moods = new Float32Array(count * 2);
    const material = paint(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), {
      key: "crowd", rim: 1.5, uniforms: this.uniforms, vertexHead: HEAD, vertexBody: BODY,
      fragmentHead: "varying vec3 vCoat, vHelmet, vMask;",
      fragmentBody: `
        float white = step(0.5, vMask.r) * step(0.5, vMask.g), red = step(0.5, vMask.r) * (1.0 - step(0.5, vMask.g)), green = step(0.5, vMask.g) * (1.0 - step(0.5, vMask.r));
        vec3 dress = vCoat * white + vHelmet * red + vCoat * 0.62 * green + vec3(0.03) * (1.0 - white - red - green);
        float soot = smoothstep(0.55, 0.75, texture2D(uGrain, vWorld.xy * 0.9 + vCoat.xy * 9.0).b);
        diffuseColor.rgb = dress * (0.75 + paintGrain.r * 0.35) * mix(1.0, 0.35, soot * white);`,
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, count));
    this.mesh.count = count;
    const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), color = new THREE.Color();
    this.spots.forEach((spot, index) => {
      const size = (spot.size ?? 1) * (0.92 + Math.random() * 0.16);
      matrix.compose(new THREE.Vector3(spot.x, spot.y, spot.z), turn.setFromAxisAngle(up, spot.yaw + (Math.random() - 0.5) * 0.7), new THREE.Vector3(size, size, size));
      this.mesh.setMatrixAt(index, matrix);
      color.set(CROWD_COATS[index % CROWD_COATS.length]!).toArray(coats, index * 3);
      color.set(CROWD_HELMETS[(index * 7) % CROWD_HELMETS.length]!).toArray(helmets, index * 3);
      moods.set([0.12 + Math.random() * 0.8, Math.random()], index * 2);
    });
    geometry.setAttribute("aCoat", new THREE.InstancedBufferAttribute(coats, 3));
    geometry.setAttribute("aHelmet", new THREE.InstancedBufferAttribute(helmets, 3));
    geometry.setAttribute("aMood", new THREE.InstancedBufferAttribute(moods, 2));
    const heads = this.spots.flatMap((spot) => [spot.x, spot.y + 1.2, spot.z]);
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
