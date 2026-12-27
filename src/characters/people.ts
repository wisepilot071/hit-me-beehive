import * as THREE from "three";
import { HEAD, humanShape, JOINT } from "./human";
import { humanDepth, humanMaterial } from "./humanMaterial";

export type Arms = "wave" | "ears" | "rest" | "ride" | "panic" | "shield" | "charge" | "blade" | "seal";

export interface Look { coat: string; helmet: string; cape: string; size: number }

export interface Pose {
  x: number; y: number; z: number; yaw: number;
  /** Walking phase, and how long the steps are from 0 to 1. */
  walk: number; stride: number;
  lean: number; crouch: number; arms: Arms;
  /** Coat damage 0 to 3, and burning 0 to 1. */
  wear: number; burn: number;
  /** Any running number, for waving and drumming. */
  time: number;
}

const OPTIONS = { key: "people", head: "attribute vec4 aMove, aArms;", pose: "move = aMove; arms = aArms;" };

/** Left shoulder, right shoulder, elbow and spread, in radians. */
function armsOf(pose: Pose): [number, number, number, number] {
  const swing = Math.sin(pose.walk) * pose.stride, beat = Math.sin(pose.time * 9);
  switch (pose.arms) {
    // Hands on the handlebar.
    case "ride": return [1.15, 1.15, 0.55, 0.02];
    // One hand low and open with the power in it, the other one swings.
    case "charge": return [-0.5 - swing * 0.2, 0.55 + swing * 0.5, 0.7, 0.22];
    case "blade": return [2.3 + beat * 0.25, 2.1 + beat * 0.25, 0.85, -0.12];
    case "seal": return [1.35, 1.35, 1.35, -0.42];
    case "panic": return [2.55 + beat * 0.22, 2.55 - beat * 0.22, 0.45, 0.62];
    case "shield": return [1.75, 1.75, 1.5, -0.25];
    case "wave": return [2.75 + beat * 0.2, 2.75 - beat * 0.2, 0.25, 0.62 + beat * 0.12];
    case "ears": return [1.95, 1.95, 2.25, 0.62];
    default: return [-swing * 0.95, swing * 0.95, 0.35 + pose.stride * 1.15, 0.1];
  }
}

/** Everybody who moves: the player, the rivals, the people of the town and the devils. One draw call for all of them. */
export class People {
  readonly mesh: THREE.InstancedMesh;
  private readonly colors: Record<"aCoat" | "aHelmet" | "aTowel", THREE.InstancedBufferAttribute>;
  private readonly wear: THREE.InstancedBufferAttribute;
  private readonly move: THREE.InstancedBufferAttribute;
  private readonly arms: THREE.InstancedBufferAttribute;
  private readonly sizes: Float32Array;
  private readonly matrix = new THREE.Matrix4();
  private readonly place = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly scale = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly tint = new THREE.Color();

  constructor(looks: readonly Look[], detail = 1, armed = false, uniforms: Record<string, THREE.IUniform> = {}) {
    const count = looks.length, geometry = humanShape(detail, armed), made = (size: number) => new THREE.InstancedBufferAttribute(new Float32Array(count * size), size);
    this.colors = { aCoat: made(3), aHelmet: made(3), aTowel: made(3) };
    this.wear = made(4); this.move = made(4); this.arms = made(4);
    this.sizes = new Float32Array(count);
    for (const [name, attribute] of Object.entries({ ...this.colors, aWear: this.wear, aMove: this.move, aArms: this.arms })) geometry.setAttribute(name, attribute);
    this.mesh = new THREE.InstancedMesh(geometry, humanMaterial({ ...OPTIONS, uniforms }), count);
    this.mesh.customDepthMaterial = humanDepth({ ...OPTIONS, uniforms });
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    looks.forEach((look, index) => { this.wear.setZ(index, (index * 0.6180339) % 1); this.dress(index, look); this.hide(index); });
  }

  dress(index: number, look: Partial<Look>): void {
    const paint = (name: "aCoat" | "aHelmet" | "aTowel", color?: string) => { if (color) { this.tint.set(color).toArray(this.colors[name].array, index * 3); this.colors[name].needsUpdate = true; } };
    paint("aCoat", look.coat); paint("aHelmet", look.helmet); paint("aTowel", look.cape);
    if (look.size) this.sizes[index] = look.size;
  }

  hide(index: number): void {
    this.mesh.setMatrixAt(index, this.matrix.makeScale(0, 0, 0));
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Places one person. Returns the matrix of the head, for things that sit on a helmet. */
  pose(index: number, pose: Pose): THREE.Matrix4 {
    const size = this.sizes[index]!;
    this.matrix.compose(this.place.set(pose.x, pose.y, pose.z), this.turn.setFromAxisAngle(this.up, pose.yaw), this.scale.setScalar(size));
    this.mesh.setMatrixAt(index, this.matrix);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.wear.setX(index, pose.wear);
    this.wear.setY(index, pose.burn);
    this.move.setXYZW(index, pose.walk, pose.stride, pose.lean, pose.crouch);
    this.arms.setXYZW(index, ...armsOf(pose));
    this.wear.needsUpdate = this.move.needsUpdate = this.arms.needsUpdate = true;
    const lean = pose.lean + pose.crouch * 0.5, high = HEAD - JOINT.hip[1], drop = pose.crouch * 0.34;
    return this.matrix.multiply(new THREE.Matrix4().makeTranslation(0, JOINT.hip[1] + Math.cos(lean) * high - drop, -Math.sin(lean) * high));
  }
}

