import * as THREE from "three";
import { CROWD_COATS, CROWD_HELMETS } from "../data/palettes";
import { distance, forward, right } from "../rules/geometry";
import type { RouteState } from "../rules/state";
import { personShape } from "./crowd";
import { paint } from "./materials";

const COUNT = 54;
type Mood = "gone" | "flee" | "cheer";
interface Runner { x: number; z: number; yaw: number; pace: number; side: number; mood: Mood; wait: number; phase: number; turn: number }

const HEAD = "attribute vec3 aCoat, aHelmet; attribute vec3 aRun; varying vec3 vCoat, vHelmet, vMask;";
const BODY = `
  vCoat = aCoat; vHelmet = aHelmet; vMask = color;
  // aRun: where in the step, how fast, and how much the arms fly up in panic.
  float swing = sin(aRun.x + step(0.0, position.x) * 3.14159) * aRun.y;
  float leg = step(position.y, 0.5) * (0.5 - position.y) * 2.0;
  transformed.z += swing * 0.42 * leg; transformed.y += max(0.0, swing) * 0.16 * leg;
  float arm = step(0.26, abs(position.x)) * step(0.6, position.y) * step(position.y, 1.3);
  transformed.y += arm * aRun.z * (0.55 + 0.12 * sin(uTime * 13.0 + aRun.x)); transformed.x += arm * sign(position.x) * aRun.z * 0.14;
  transformed.z += position.y * 0.2 * aRun.y;
  transformed.y += abs(cos(aRun.x)) * 0.12 * aRun.y;`;

/** The town runs away from the fire, right past the chair that runs into it. When it is over they come back and jump. */
export class Stampede {
  readonly mesh: THREE.InstancedMesh;
  private readonly runners: Runner[];
  private readonly run: THREE.InstancedBufferAttribute;
  private readonly matrix = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly place = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(most: number) {
    const count = Math.max(14, Math.round(COUNT * Math.min(1, most / 420))), geometry = personShape(), coats = new Float32Array(count * 3), helmets = new Float32Array(count * 3), color = new THREE.Color();
    this.run = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    for (let index = 0; index < count; index += 1) {
      color.set(CROWD_COATS[(index * 3) % CROWD_COATS.length]!).toArray(coats, index * 3);
      color.set(CROWD_HELMETS[(index * 5) % CROWD_HELMETS.length]!).toArray(helmets, index * 3);
    }
    geometry.setAttribute("aCoat", new THREE.InstancedBufferAttribute(coats, 3));
    geometry.setAttribute("aHelmet", new THREE.InstancedBufferAttribute(helmets, 3));
    geometry.setAttribute("aRun", this.run);
    this.mesh = new THREE.InstancedMesh(geometry, paint(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), {
      key: "stampede", rim: 1.5, vertexHead: HEAD, vertexBody: BODY, fragmentHead: "varying vec3 vCoat, vHelmet, vMask;",
      fragmentBody: `
        float white = step(0.5, vMask.r) * step(0.5, vMask.g), red = step(0.5, vMask.r) * (1.0 - step(0.5, vMask.g)), green = step(0.5, vMask.g) * (1.0 - step(0.5, vMask.r));
        diffuseColor.rgb = (vCoat * white + vHelmet * red + vCoat * 0.62 * green + vec3(0.03) * (1.0 - white - red - green)) * (0.75 + paintGrain.r * 0.35);`,
    }), count);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.runners = Array.from({ length: count }, (_, index) => ({ x: 0, z: 0, yaw: 0, pace: 6 + Math.random() * 2.6, side: Math.random() * 2 - 1, mood: "gone", wait: index * 0.05, phase: Math.random() * 6, turn: Math.PI + ((index + 0.5) / count - 0.5) * 4.1 }));
  }

  /** How many flee right now, from 0 to 1. */
  private panic(state: RouteState): number {
    const next = state.layout.stations[state.done];
    if (state.phase === "fuse") return 1;
    if (state.phase === "barrage") return state.barrage?.part === "climax" ? 0.5 : 0.32;
    if (state.phase !== "walk" || !next) return 0;
    // Calm around the lit windows, more and more people the closer the next tower comes.
    const far = distance(state.chair, next.towers[0]!);
    return far < 48 ? 0.8 : 0;
  }

  private start(state: RouteState, runner: Runner): void {
    const { chair, layout } = state, place = layout.stations[Math.min(state.done, layout.stations.length - 1)]!, { arena } = place, spot = place.towers[0]!;
    const f = forward(arena.yaw), r = right(arena.yaw), wide = arena.kind === "corridor" ? layout.halfWidth - 0.35 : Math.min(arena.halfA + 0.6, 7);
    const dx = spot.x - chair.x, dz = spot.z - chair.z, ahead = Math.max(6, dx * f.x + dz * f.z), from = Math.min(ahead - 1.5, 17 + Math.random() * 12);
    // They keep to the sides, so that the chair has the middle for itself.
    const side = Math.sign(runner.side || 1) * (wide * (0.42 + Math.abs(runner.side) * 0.58));
    const across = (chair.x - arena.x) * r.x + (chair.z - arena.z) * r.z;
    runner.x = chair.x + f.x * from + r.x * (side - across);
    runner.z = chair.z + f.z * from + r.z * (side - across);
    runner.yaw = arena.yaw + Math.PI + (Math.random() - 0.5) * 0.24;
    runner.mood = "flee";
  }

  update(state: RouteState, dt: number): void {
    const panic = this.panic(state), { chair, phase } = state, cheering = phase === "cheer";
    this.runners.forEach((runner, index) => {
      runner.wait -= dt;
      if (cheering && runner.mood !== "cheer" && index % 2 === 0) {
        runner.mood = "cheer";
        const far = 11 + Math.random() * 5;
        runner.x = chair.x + Math.sin(chair.yaw + (Math.random() - 0.5) * 1.1) * far;
        runner.z = chair.z + Math.cos(chair.yaw + (Math.random() - 0.5) * 1.1) * far;
      }
      if (runner.mood === "gone" && runner.wait <= 0 && index < this.runners.length * panic) { this.start(state, runner); }
      let speed = 0, arms = 0;
      if (runner.mood === "flee") {
        speed = 1;
        arms = 1;
        const f = forward(runner.yaw), dx = runner.x - chair.x, dz = runner.z - chair.z, near = Math.hypot(dx, dz), r = right(runner.yaw), aside = dx * r.x + dz * r.z;
        runner.x += f.x * runner.pace * dt;
        runner.z += f.z * runner.pace * dt;
        // They swerve around the chair at the last moment.
        if (near < 3.2) { const push = ((3.2 - near) * 3.4 * dt) * (aside < 0 ? -1 : 1); runner.x += r.x * push; runner.z += r.z * push; }
        const passed = (chair.x - runner.x) * f.x + (chair.z - runner.z) * f.z;
        if (passed < -12) { runner.mood = "gone"; runner.wait = Math.random() * 0.9; }
      } else if (runner.mood === "cheer") {
        // They gather in front of the chair and at its sides, never between it and the camera.
        const ring = 3.1 + (index % 3) * 1.05, tight = state.stage.width < 5, around = chair.yaw + runner.turn, goalX = chair.x + Math.sin(around) * (tight ? Math.min(1.3, ring * 0.4) : ring), goalZ = chair.z + Math.cos(around) * (tight ? ring * 1.7 : ring), dx = goalX - runner.x, dz = goalZ - runner.z, far = Math.hypot(dx, dz);
        if (far > 0.3) { const step = Math.min(far, 8.5 * dt); runner.x += (dx / far) * step; runner.z += (dz / far) * step; runner.yaw = Math.atan2(-dx, -dz); speed = 1; } else runner.yaw = Math.atan2(runner.x - chair.x, runner.z - chair.z);
        arms = 1;
        // They run along for a few metres, then go home.
        if (!cheering && (phase !== "walk" || (runner.wait -= dt) < -9 - index * 0.12)) { runner.mood = "gone"; runner.wait = Math.random(); }
        if (cheering) runner.wait = 0;
      }
      runner.phase += dt * runner.pace * 2.1;
      const shown = runner.mood !== "gone", hop = runner.mood === "cheer" && speed === 0 ? Math.abs(Math.sin((state.clock.beat + index * 0.03) * Math.PI)) * 0.45 : 0;
      // The person shape looks along +z, forward is -z.
      this.matrix.compose(this.place.set(runner.x, hop, runner.z), this.turn.setFromAxisAngle(this.up, runner.yaw + Math.PI), this.size.setScalar(shown ? 0.95 + (index % 5) * 0.03 : 0));
      this.mesh.setMatrixAt(index, this.matrix);
      this.run.setXYZ(index, runner.phase, speed, arms);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.run.needsUpdate = true;
  }
}
