// Adapted from the Mint three.js starter kit (MIT, see src/kit/LICENSE).
import type * as THREE from "three";

/** Shakes the picture a little after a hit. Call `apply` after the camera has been placed. */
export function createShake(camera: THREE.PerspectiveCamera): { add(amount: number): void; apply(dt: number): void } {
  let force = 0, time = 0;
  return {
    add(amount) { force = Math.min(0.8, force + amount); },
    apply(dt) {
      if (force <= 0.001) return;
      time += dt;
      const size = force * force * 0.2;
      camera.position.x += Math.sin(time * 61) * size;
      camera.position.y += Math.sin(time * 47 + 1) * size;
      camera.rotateZ(Math.sin(time * 39 + 2) * size * 0.03);
      force *= Math.exp(-5 * dt);
    },
  };
}
