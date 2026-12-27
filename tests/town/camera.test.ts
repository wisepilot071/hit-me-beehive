import * as THREE from "three";
import { expect, test } from "vitest";
import { createFollowCamera } from "../../src/camera/follow";
import { createRandom } from "../../src/core/random";
import { Night } from "../../src/rules/night";
import { REST } from "../../src/rules/runner";

test("the camera never looks out of a house, however the player leans on a wall", () => {
  const night = new Night(3), { player, map } = night, eye = new THREE.PerspectiveCamera(60, 1.6), camera = createFollowCamera(eye), random = createRandom(5);
  let inside = 0;
  for (const house of map.houses) for (const side of [-1, 1]) {
    // Runs into the wall and along it, and looks everywhere meanwhile.
    Object.assign(player, { x: house.x, z: house.z + side * (house.halfZ + 1) });
    camera.face(random.range(0, 6.28));
    const x = random.range(-1, 1);
    for (let step = 0; step < 90; step += 1) {
      night.phaseTime = 0;
      night.step(1 / 60, { ...REST, x, z: -side, run: true });
      if (step % 7 === 0) camera.look(random.range(-0.5, 0.5), random.range(-0.2, 0.2));
      camera.update(1 / 60, night, true);
      if (map.houses.some((entry) => entry.high > eye.position.y && Math.abs(eye.position.x - entry.x) < entry.halfX && Math.abs(eye.position.z - entry.z) < entry.halfZ)) inside += 1;
    }
  }
  expect(inside).toBe(0);
});
