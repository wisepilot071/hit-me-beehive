import * as THREE from "three";
import { turnTowards } from "../rules/geometry";
import { lookYaw } from "../rules/hits";
import type { RouteState } from "../rules/state";
import { createShake } from "./shake";

const EASY = { back: 8.6, up: 4.7, aim: 1.5, fov: 62 }, FIRE = { back: 7.4, up: 3.3, aim: 3, fov: 72 };

export interface FollowCamera {
  /** True for the view through the visor. */
  inside: boolean;
  shake(amount: number): void;
  snap(): void;
  update(dt: number, state: RouteState, at: THREE.Vector3, calm: boolean): void;
}

/** Third person behind the chair. It drops low and opens up under fire, so that the tower looks enormous. */
export function createFollowCamera(camera: THREE.PerspectiveCamera): FollowCamera {
  const shake = createShake(camera), spot = new THREE.Vector3(), aim = new THREE.Vector3();
  let yaw = 0, heat = 0, swing = 0, first = true, fov: number = EASY.fov;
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
      const narrow = camera.aspect < 0.8 ? 1.28 : 1, tight = stage.width < 5 ? 0.92 : 1, wantedFov = calm ? 66 : EASY.fov + (FIRE.fov - EASY.fov) * heat;
      fov += (wantedFov - fov) * ease(2);
      camera.fov = fov * (camera.aspect < 0.8 ? 1.12 : 1);
      camera.updateProjectionMatrix();
      if (this.inside) {
        const look = turnTowards(yaw, lookYaw(state), 1), side = -0.74, ahead = 1.72;
        spot.set(at.x + Math.cos(chair.yaw) * side - Math.sin(chair.yaw) * ahead, 1.62 + chair.y * 0.7, at.z - Math.sin(chair.yaw) * side - Math.cos(chair.yaw) * ahead);
        camera.position.copy(spot);
        camera.lookAt(spot.x - Math.sin(look) * 8, 2.6 + heat * 0.8, spot.z - Math.cos(look) * 8);
        first = false;
        if (!calm) shake.apply(dt);
        return;
      }
      const angle = yaw + swing, back = (EASY.back + (FIRE.back - EASY.back) * heat) * narrow * tight, up = (EASY.up + (FIRE.up - EASY.up) * heat) * narrow;
      const wanted = aim.set(at.x + Math.sin(angle) * back, up, at.z + Math.cos(angle) * back);
      if (first) spot.copy(wanted); else spot.lerp(wanted, ease(9));
      camera.position.copy(spot);
      const reach = 5.5 + heat * 2;
      aim.set(at.x - Math.sin(yaw) * reach, EASY.aim + (FIRE.aim - EASY.aim) * heat + chair.y * 0.2, at.z - Math.cos(yaw) * reach);
      camera.lookAt(aim);
      first = false;
      if (!calm) shake.apply(dt);
    },
  };
}
