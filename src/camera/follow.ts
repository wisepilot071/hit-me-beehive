import * as THREE from "three";
import { clamp, distance, turnTowards, type Spot } from "../rules/geometry";
import type { Night } from "../rules/night";
import type { Solid } from "../rules/townMap";
import { createShake } from "./shake";

const RUNNING = { back: 5.4, up: 2.5, fov: 64 }, RIDING = { back: 6.6, up: 2.7, fov: 72 }, FIGHTING = { back: 7.2, up: 3.4, fov: 68 };
/** Seconds after the last look around until the camera follows by itself again. */
const PATIENCE = 1.6;
/** The camera keeps this far away from walls, in metres. */
const MARGIN = 0.4;

/** How much of the way from the player to the camera is free, 0 to 1. */
export function freeShare(walls: readonly Solid[], from: Spot, to: Spot): number {
  let share = 1;
  const dx = to.x - from.x, dz = to.z - from.z;
  for (const { x, z, halfX, halfZ } of walls) {
    // A player who leans on a wall stands closer to it than the margin.
    const room = clamp(Math.max(Math.abs(from.x - x) - halfX, Math.abs(from.z - z) - halfZ) - 0.02, 0.05, MARGIN);
    let enter = 0, leave = 1;
    for (const [start, way, middle, half] of [[from.x, dx, x, halfX + room], [from.z, dz, z, halfZ + room]] as const) {
      if (Math.abs(way) < 1e-6) { if (Math.abs(start - middle) >= half) leave = -1; continue; }
      const one = (middle - half - start) / way, two = (middle + half - start) / way;
      enter = Math.max(enter, Math.min(one, two)); leave = Math.min(leave, Math.max(one, two));
    }
    if (enter < leave) share = Math.min(share, enter);
  }
  return share;
}

export interface FollowCamera {
  /** The way the camera looks. Running is meant relative to it. */
  readonly yaw: number;
  /** True for the view through the visor. */
  inside: boolean;
  /** The runner looks at themself. */
  selfie: boolean;
  /** A wall leaves no room behind the player, so that their own back would fill the picture. */
  readonly tight: boolean;
  shake(amount: number): void;
  face(yaw: number): void;
  look(x: number, y: number): void;
  update(dt: number, night: Night, calm: boolean): void;
}

/** Runs behind the player, looks around with the mouse, stays out of walls, and turns around for a picture of the player. */
export function createFollowCamera(camera: THREE.PerspectiveCamera): FollowCamera {
  const shake = createShake(camera), at = new THREE.Vector3(), spot = new THREE.Vector3(), goal = new THREE.Vector3(), aim = new THREE.Vector3();
  let yaw = 0, pitch = 0.1, rest = 9, fov = 64, back = RUNNING.back, first = true, near = 1, front = 0, stride = 0, time = 0, town: Night["map"] | null = null, walls: Solid[] = [];
  const view: FollowCamera = {
    get yaw() { return yaw; },
    get tight() { return near * back < 1.1 && front < 0.5; },
    inside: false, selfie: false,
    shake: (amount) => shake.add(amount),
    face(to) { yaw = to; pitch = 0.1; first = true; },
    look(x, y) { if (Math.abs(x) + Math.abs(y) < 1e-4) return; yaw -= x; pitch = clamp(pitch + y, -0.45, 0.85); rest = 0; },
    update(dt, night, calm) {
      const { player, phase, plaza, devil, map } = night, ease = (rate: number) => (first ? 1 : 1 - Math.exp(-rate * dt)), pace = Math.hypot(player.vx, player.vz), riding = player.bike >= 0, there = distance(player, plaza) < plaza.reach + 2, fight = devil !== null && phase !== "gift";
      if (town !== map) { town = map; walls = map.solids.filter(({ halfX, high }) => halfX > 1 && high >= 2.4); }
      rest += dt; time += dt; stride += dt * (2 + pace * 1.7);
      if (rest > PATIENCE) {
        if (fight) yaw = turnTowards(yaw, Math.atan2(player.x - devil.x, player.z - devil.z), ease(2.2));
        else if (phase === "fire" && there) yaw = turnTowards(yaw, Math.atan2(player.x - plaza.tower.x, player.z - plaza.tower.z), ease(0.9));
        else if (pace > 2) { const way = Math.atan2(-player.vx, -player.vz), off = Math.abs(Math.atan2(Math.sin(way - yaw), Math.cos(way - yaw))); if (off < 2.5) yaw = turnTowards(yaw, way, ease(riding ? 2.6 : 1.7)); }
        pitch += (0.1 - pitch) * ease(0.7);
      }
      const look = fight || (phase === "fire" && there) ? FIGHTING : riding ? RIDING : RUNNING, narrow = camera.aspect < 0.8 ? 1.25 : 1;
      back += (look.back * narrow - back) * ease(3);
      fov += (look.fov + (player.flash > 0 ? 16 : player.using === "rush" ? 9 : pace > 8 ? 4 : 0) - fov) * ease(player.flash > 0 ? 18 : 5);
      camera.fov = fov * (camera.aspect < 0.8 ? 1.12 : 1);
      at.lerp(goal.set(player.x + (front > 0.5 ? player.vx * 0.05 : 0), player.y * 0.7, player.z + (front > 0.5 ? player.vz * 0.05 : 0)), ease(front > 0.5 ? 60 : 16));
      front += ((view.selfie || phase === "gift" ? 1 : 0) - front) * ease(6);
      if (view.inside) {
        camera.position.set(player.x - Math.sin(player.yaw) * 0.15, player.y + 1.72, player.z - Math.cos(player.yaw) * 0.15);
        camera.lookAt(camera.position.x - Math.sin(yaw) * 8, camera.position.y + 0.9 - pitch * 7, camera.position.z - Math.cos(yaw) * 8);
        camera.updateProjectionMatrix(); first = true;
        if (!calm) shake.apply(dt);
        return;
      }
      // In front of the player for a picture, behind them for running.
      const angle = front > 0.5 ? player.yaw + Math.PI + 0.45 : yaw, far = front > 0.5 ? (phase === "gift" ? 5 - Math.min(1, night.phaseTime / 5) * 1.2 : 4.1) : back, up = front > 0.5 ? (phase === "gift" ? 1.5 : 1.35) : look.up;
      const flat = Math.cos(pitch) * far;
      goal.set(at.x + Math.sin(angle) * flat, at.y + (front > 0.5 ? up : Math.max(0.5, up + Math.sin(pitch) * far)), at.z + Math.cos(angle) * flat);
      // Walls push the camera closer to the player instead of standing in front of it.
      const open = freeShare(walls, at, goal), low = at.y + 1.95;
      near = Math.min(open, near + (open - near) * ease(3));
      spot.set(at.x + (goal.x - at.x) * near, low + (goal.y - low) * near, at.z + (goal.z - at.z) * near);
      camera.position.copy(spot);
      const ahead = front > 0.5 ? 0 : 3.4;
      aim.set(at.x - Math.sin(yaw) * ahead, at.y + (front > 0.5 ? (phase === "gift" ? 1.95 : 1.5) : 1.75 - pitch * 1.6), at.z - Math.cos(yaw) * ahead);
      if (fight && front < 0.5) aim.lerp(goal.set(devil.x, 2.1, devil.z), 0.3);
      camera.lookAt(aim);
      if (!calm && front < 0.5) { camera.rotateZ(Math.sin(stride) * 0.007 * Math.min(1, pace / 6)); camera.position.y += Math.abs(Math.sin(stride)) * 0.035 * Math.min(1, pace / 6) + Math.sin(time) * 0.012; }
      camera.updateProjectionMatrix();
      first = false;
      if (!calm) shake.apply(dt);
    },
  };
  return view;
}
