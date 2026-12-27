import * as THREE from "three";
import { CHAIR } from "../data/tuning";
import { clamp, turnTowards } from "../rules/geometry";
import { lookYaw } from "../rules/hits";
import { HIVE_ROOM } from "../rules/layout";
import type { RouteState } from "../rules/state";
import { createShake } from "./shake";

const EASY = { back: 6.3, up: 2.75, aim: 1.75, fov: 64 }, FIRE = { back: 6.9, up: 3.35, aim: 2.05, fov: 72 };
/** Running opens the view a little, which makes the speed felt. */
const RUSH = 7;
/** Seconds from the view through the visor to the view from behind. */
const PULL_OUT = 1.1;

export interface FollowCamera {
  /** True for the view through the visor. */
  inside: boolean;
  shake(amount: number): void;
  snap(): void;
  update(dt: number, state: RouteState, at: THREE.Vector3, calm: boolean): void;
}

/** Keeps the camera out of walls and out of the crowd. */
function keepInside(wanted: THREE.Vector3, { stage, layout, station, phase }: RouteState, at: THREE.Vector3, yaw: number): void {
  if (stage.kind === "field") { wanted.x = clamp(wanted.x, -25.5, 25.5); wanted.z = clamp(wanted.z, -17.8, 17.8); return; }
  if (stage.kind !== "street") return;
  const { arena } = layout.stations[station]!, dx = wanted.x - arena.x, dz = wanted.z - arena.z, far = Math.hypot(dx, dz), most = HIVE_ROOM.wall - 1.3;
  if (arena.kind === "ring" && phase !== "walk") {
    if (far > most) { wanted.x = arena.x + (dx / far) * most; wanted.z = arena.z + (dz / far) * most; }
    return;
  }
  if (Math.abs(Math.sin(yaw)) > 0.5) return;
  // Along a street it stays nearer to the middle, away from signs.
  wanted.x = clamp(at.x * (phase === "walk" ? 0.7 : 0.42) + (wanted.x - at.x) * 0.8, 0.9 - stage.width / 2, stage.width / 2 - 0.9);
}

/** The eyes of the bearer at the front left pole. */
function eyeOf(eye: THREE.Vector3, { chair }: RouteState, at: THREE.Vector3): void {
  const side = -0.98, ahead = 1.78;
  eye.set(at.x + Math.cos(chair.yaw) * side - Math.sin(chair.yaw) * ahead, 1.7 + chair.y * 0.7, at.z - Math.sin(chair.yaw) * side - Math.cos(chair.yaw) * ahead);
}

/** Someone who runs behind the chair with a camera in one hand: just above the helmets, never quite still. */
export function createFollowCamera(camera: THREE.PerspectiveCamera): FollowCamera {
  const shake = createShake(camera), spot = new THREE.Vector3(), aim = new THREE.Vector3(), eye = new THREE.Vector3();
  let yaw = 0, heat = 0, swing = 0, lean = 0, time = 0, stride = 0, out = 0, first = true, fov: number = EASY.fov;
  return {
    inside: false,
    shake: (amount) => shake.add(amount),
    snap() { first = true; },
    update(dt, state, at, calm) {
      const { chair, phase, stage } = state, fire = phase === "barrage" || phase === "silence" || phase === "lifted" || phase === "fuse", ease = (rate: number) => (first ? 1 : 1 - Math.exp(-rate * dt));
      yaw = turnTowards(yaw, chair.yaw, ease(3.4));
      heat += ((fire ? 1 : 0) - heat) * ease(1.5);
      // With backs turned the bearers look at the camera, which swings a little to the side to show their chests.
      swing += ((chair.turned ? 0.42 : 0) - swing) * ease(4);
      const narrowScreen = camera.aspect < 0.8, narrow = narrowScreen ? 1.28 : 1, tight = stage.width < 5 ? 0.92 : 1, pace = Math.min(1, Math.hypot(chair.vx, chair.vz) / CHAIR.speed), wantedFov = calm ? 66 : EASY.fov + (FIRE.fov - EASY.fov) * heat + pace * RUSH;
      fov += (wantedFov - fov) * ease(2);
      camera.fov = fov * (narrowScreen ? 1.12 : 1);
      camera.updateProjectionMatrix();
      eyeOf(eye, state, at);
      if (this.inside) {
        const look = turnTowards(yaw, lookYaw(state), 1);
        camera.position.copy(eye);
        camera.lookAt(eye.x - Math.sin(look) * 8, 2.6 + heat * 0.8, eye.z - Math.cos(look) * 8);
        first = true;
        out = calm ? 0 : 1;
        if (!calm) shake.apply(dt);
        return;
      }
      const angle = yaw + swing, back = (EASY.back + (FIRE.back - EASY.back) * heat) * narrow * tight, up = (EASY.up + (FIRE.up - EASY.up) * heat) * narrow;
      // Under fire it steps to the right, so that the chair never hides the middle of the tower.
      const roomy = stage.width >= 7 && !narrowScreen, step = roomy ? 1.15 + heat * 0.75 : 0.35, wanted = aim.set(at.x + Math.sin(angle) * back + Math.cos(yaw) * step, up, at.z + Math.cos(angle) * back - Math.sin(yaw) * step);
      keepInside(wanted, state, at, yaw);
      if (first) spot.copy(wanted); else spot.lerp(wanted, ease(9));
      camera.position.copy(spot);
      const reach = 5.5 + heat * 2;
      // Deep inside the Hive the whole corridor slowly leans on its side.
      lean += ((!calm && stage.id === "D" && state.station === 2 && phase === "barrage" ? 0.42 : 0) - lean) * ease(0.35);
      aim.set(at.x - Math.sin(yaw) * reach + Math.cos(yaw) * step, EASY.aim + (FIRE.aim - EASY.aim) * heat + chair.y * 0.2, at.z - Math.cos(yaw) * reach - Math.sin(yaw) * step);
      if (out > 0) {
        // Out of the helmet the camera swings around the side of the chair, never through it.
        out = Math.max(0, out - dt / PULL_OUT);
        const part = out * out * (3 - 2 * out), aside = Math.sin(part * Math.PI) * 2.8;
        camera.position.lerp(eye, part).add(eye.set(-Math.cos(yaw) * aside, 0.4 * Math.sin(part * Math.PI), Math.sin(yaw) * aside));
      }
      camera.lookAt(aim);
      if (Math.abs(lean) > 0.001) camera.rotateZ(lean);
      if (!calm) {
        // The hand that holds the camera: slow drift while standing, a bounce for every stride while running.
        time += dt;
        stride += dt * (2 + pace * 9);
        camera.rotateZ(Math.sin(time * 0.7) * 0.006 + Math.sin(stride) * 0.011 * pace);
        camera.rotateX(Math.sin(time * 0.9 + 1) * 0.004 + Math.abs(Math.sin(stride)) * 0.007 * pace);
        camera.position.y += Math.abs(Math.sin(stride)) * 0.06 * pace;
      }
      first = false;
      if (!calm) shake.apply(dt);
    },
  };
}
