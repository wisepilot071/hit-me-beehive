import * as THREE from "three";
import { Folder } from "../world/folder";
import { paint } from "../world/materials";

export type Arms = "carry" | "wave" | "ears" | "rest" | "drum" | "reach" | "stick";

export interface Look { coat: string; helmet: string; cape: string; size: number; legs?: string }

export interface Pose {
  x: number; y: number; z: number; yaw: number;
  /** Walking phase and how long the steps are, 0 to 1. */
  walk: number; stride: number;
  lean: number; crouch: number; arms: Arms;
  /** Coat damage 0 to 3, and burning 0 to 1. */
  wear: number; burn: number;
  /** Any running number, for waving and drumming. */
  time: number;
  hidden?: boolean;
}

const PARTS = ["coat", "helmet", "cape", "armLeft", "armRight", "legLeft", "legRight"] as const;
type PartName = (typeof PARTS)[number];

/** White parts take the person's colour, everything else keeps its own. */
function shape(part: PartName): THREE.BufferGeometry {
  const folder = new Folder(), white = "#ffffff", tape = "#B9AE95", dark = "#191512", shoe = "#241C18";
  if (part === "coat") {
    folder.post(0, -0.02, 0, 0.36, 0.86, 8, white, { taper: 0.68, crook: 0.035 });
    folder.box(0, 0.56, 0, 0.56, 0.3, 0.32, white, { taper: 0.82, crook: 0.03 });
    folder.box(0, 0.06, -0.335, 0.035, 0.78, 0.02, tape, { pitch: -0.13 });
    folder.box(-0.17, 0.2, -0.315, 0.16, 0.15, 0.04, tape, { pitch: -0.13, crook: 0.012 });
    folder.box(0.17, 0.2, -0.315, 0.16, 0.15, 0.04, tape, { pitch: -0.13, crook: 0.012 });
    folder.box(0, 0.3, 0.3, 0.42, 0.05, 0.05, tape, { crook: 0.01 });
  } else if (part === "helmet") {
    folder.ball(0, 0.02, 0, 0.225, white, { tall: 1.08 });
    folder.box(0, -0.2, -0.05, 0.3, 0.14, 0.27, white, { taper: 1.12, crook: 0.012 });
    folder.box(0, -0.07, -0.15, 0.33, 0.16, 0.15, dark, { taper: 0.94 });
    folder.box(0, 0.085, -0.16, 0.35, 0.03, 0.15, white);
    folder.ball(-0.215, -0.02, -0.03, 0.045, dark);
    folder.ball(0.215, -0.02, -0.03, 0.045, dark);
  } else if (part === "cape") {
    folder.post(0, -0.3, 0.02, 0.37, 0.34, 9, white, { taper: 0.56, crook: 0.045 });
  } else if (part === "armLeft" || part === "armRight") {
    folder.box(0, -0.34, 0, 0.17, 0.36, 0.19, white, { crook: 0.02 });
    folder.box(0, -0.62, 0, 0.145, 0.3, 0.16, white, { crook: 0.02 });
    folder.box(0, -0.64, 0, 0.15, 0.05, 0.165, tape);
    folder.box(0, -0.76, 0, 0.13, 0.14, 0.15, dark, { crook: 0.012 });
  } else {
    folder.box(0, -0.52, 0, 0.17, 0.52, 0.2, white, { crook: 0.015 });
    folder.box(0, -0.62, -0.05, 0.18, 0.13, 0.32, shoe, { crook: 0.012 });
  }
  return folder.geometry();
}

/** People made of seven moving paper parts, without a skeleton. Each part is one draw call for everybody. */
export class Puppets {
  readonly group = new THREE.Group();
  private readonly meshes = {} as Record<PartName, THREE.InstancedMesh>;
  private readonly wear: THREE.InstancedBufferAttribute;
  private readonly root = new THREE.Matrix4();
  private readonly local = new THREE.Matrix4();
  private readonly place = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly euler = new THREE.Euler(0, 0, 0, "YXZ");
  private readonly scale = new THREE.Vector3();
  private readonly nothing = new THREE.Matrix4().makeScale(0, 0, 0);
  private readonly looks: Look[];

  constructor(looks: readonly Look[]) {
    this.looks = looks.map((look) => ({ ...look }));
    const count = looks.length;
    this.wear = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2);
    for (const part of PARTS) {
      const cloth = part === "coat" || part.startsWith("arm") || part === "cape";
      const material = paint(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), {
        key: cloth ? "cloth" : "puppet", rim: 1.25,
        ...(cloth ? {
          vertexHead: "attribute vec2 aWear; varying vec2 vWear; varying vec3 vLocal;",
          vertexBody: "vWear = aWear; vLocal = position;",
          fragmentHead: "varying vec2 vWear; varying vec3 vLocal;",
          fragmentBody: `
            // Coats tell the damage: clean, sooty, full of holes, smoking.
            float patches = texture2D(uGrain, vLocal.xy * 0.85 + vLocal.zz * 0.6 + 0.31).b * 0.7 + texture2D(uGrain, vLocal.xy * 2.7 + vLocal.z).r * 0.3;
            float soot = smoothstep(0.66 - vWear.x * 0.085, 0.8 - vWear.x * 0.07, patches);
            diffuseColor.rgb *= mix(1.0, 0.24, soot * step(0.4, vWear.x));
            vec2 cell = floor(vLocal.xy * 7.0 + vLocal.z * 5.0), inCell = fract(vLocal.xy * 7.0 + vLocal.z * 5.0) - 0.5;
            float lot = fract(sin(dot(cell, vec2(12.99, 78.23))) * 43758.5);
            float hole = step(1.0 - (vWear.x - 1.0) * 0.13, lot) * step(1.5, vWear.x), far = length(inCell + (patches - 0.5) * 0.5);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012), hole * step(far, 0.3));
            float ember = hole * smoothstep(0.24, 0.3, far) * smoothstep(0.38, 0.32, far) * (0.5 + 0.5 * sin(uTime * 5.0 + lot * 40.0));
            paintGlow += vec3(1.3, 0.34, 0.05) * ember * step(2.5, vWear.x);
            float flame = vWear.y * smoothstep(0.56, 0.8, texture2D(uGrain, vec2(vLocal.x * 0.5 + vLocal.z * 0.3, vLocal.y * 0.32 - uTime * 0.42)).b * 0.75 + 0.35 - vLocal.y * 0.12);
            paintGlow += mix(vec3(1.9, 0.5, 0.06), vec3(2.2, 1.3, 0.3), flame) * flame * 0.75;`,
        } : {}),
      });
      const geometry = shape(part), mesh = new THREE.InstancedMesh(geometry, material, count);
      if (cloth) geometry.setAttribute("aWear", this.wear);
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      this.meshes[part] = mesh;
      this.group.add(mesh);
    }
    looks.forEach((_, index) => { this.dress(index, {}); this.hide(index); });
  }

  dress(index: number, change: Partial<Look>): void {
    const look = Object.assign(this.looks[index]!, change), color = new THREE.Color();
    const tint: Record<PartName, string> = { coat: look.coat, helmet: look.helmet, cape: look.cape, armLeft: look.coat, armRight: look.coat, legLeft: look.legs ?? "#2B3346", legRight: look.legs ?? "#2B3346" };
    for (const part of PARTS) {
      this.meshes[part].setColorAt(index, color.set(tint[part]));
      this.meshes[part].instanceColor!.needsUpdate = true;
    }
  }

  hide(index: number): void {
    for (const part of PARTS) { this.meshes[part].setMatrixAt(index, this.nothing); this.meshes[part].instanceMatrix.needsUpdate = true; }
  }

  private put(part: PartName, index: number, x: number, y: number, z: number, pitch: number, yaw: number, roll: number): THREE.Matrix4 {
    this.local.compose(this.place.set(x, y, z), this.turn.setFromEuler(this.euler.set(pitch, yaw, roll)), this.scale.set(1, 1, 1));
    this.local.premultiply(this.root);
    this.meshes[part].setMatrixAt(index, this.local);
    this.meshes[part].instanceMatrix.needsUpdate = true;
    return this.local;
  }

  /** Places one person. Returns the matrix of the head, for things that sit on a helmet. */
  pose(index: number, pose: Pose): THREE.Matrix4 {
    if (pose.hidden) { this.hide(index); return this.nothing; }
    const look = this.looks[index]!, swing = Math.sin(pose.walk) * pose.stride, bob = Math.abs(Math.cos(pose.walk)) * 0.045 * pose.stride, down = pose.crouch * 0.34;
    this.wear.setXY(index, pose.wear, pose.burn);
    this.wear.needsUpdate = true;
    this.root.compose(this.place.set(pose.x, pose.y, pose.z), this.turn.setFromEuler(this.euler.set(0, pose.yaw, 0)), this.scale.setScalar(look.size));
    const hip = 0.62 - down + bob, tip = -pose.lean * 0.5 - pose.crouch * 0.35;
    this.put("legLeft", index, -0.12, hip, 0, swing * 0.75 + pose.crouch * 0.5, 0, 0);
    this.put("legRight", index, 0.12, hip, 0, -swing * 0.75 + pose.crouch * 0.5, 0, 0);
    this.put("coat", index, 0, hip - 0.12, 0, tip, swing * 0.07, 0);
    const shoulder = hip + 0.66, ahead = Math.sin(tip) * 0.7;
    let left = [0, 0, -0.12], right = [0, 0, 0.12];
    if (pose.arms === "carry") { left = [1.75, 0, 0.12]; right = [1.75, 0, -0.12]; }
    if (pose.arms === "ears") { left = [2.75, 0, 0.42]; right = [2.75, 0, -0.42]; }
    if (pose.arms === "wave") { const beat = Math.sin(pose.time * 8); left = [3 + beat * 0.12, 0, -0.35 + beat * 0.3]; right = [3 - beat * 0.12, 0, 0.35 + beat * 0.3]; }
    if (pose.arms === "drum") { const beat = Math.max(0, Math.cos((pose.time % 1) * Math.PI * 2)); left = [1.3 + beat, 0, -0.1]; right = [1.3 + Math.max(0, -Math.cos((pose.time % 1) * Math.PI * 2)) * 0.6, 0, 0.1]; }
    if (pose.arms === "rest") { left = [-swing * 0.6, 0, -0.14]; right = [swing * 0.6, 0, 0.14]; }
    if (pose.arms === "reach") { left = [1.5, 0, 0.1]; right = [1.5, 0, -0.1]; }
    if (pose.arms === "stick") { left = [-swing * 0.4, 0, -0.14]; right = [0.75, 0, 0.12]; }
    this.put("armLeft", index, -0.32, shoulder, ahead, left[0]!, left[1]!, left[2]!);
    this.put("armRight", index, 0.32, shoulder, ahead, right[0]!, right[1]!, right[2]!);
    this.put("cape", index, 0, shoulder + 0.16, ahead, tip * 0.6, 0, swing * 0.04);
    return this.put("helmet", index, 0, shoulder + 0.34, ahead * 1.25, tip * 0.4 + Math.sin(pose.walk * 2) * 0.02, swing * -0.05, 0);
  }
}
