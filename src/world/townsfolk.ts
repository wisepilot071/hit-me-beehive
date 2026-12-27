import * as THREE from "three";
import { People, type Arms } from "../characters/people";
import { RIVALS, ROAD } from "../data/town";
import { createRandom } from "../core/random";
import type { Night } from "../rules/night";
import type { Blaze } from "./blaze";
import { colorOf } from "./hero";
import type { Lightning } from "./lightning";
import { SHARED } from "./materials";

const COATS = ["#5AA9E6", "#F2B632", "#7BC47F", "#E8618C", "#8E7CE0", "#F4F1E8", "#3FB8A8", "#F0803C"] as const, HELMETS = ["#F4F7FF", "#24406B", "#FFD25A", "#3D7DD8", "#E8618C", "#3FB8A8"] as const;

/** The seven rivals and the people who live here. Residents walk around their own block at their own pace, and run home when it burns. */
export class Townsfolk {
  readonly rivals = new People(RIVALS.map(({ coat, helmet, cape }) => ({ coat, helmet, cape, size: 1.02 })), 1.05);
  readonly residents: People;
  private readonly walks: { block: number; at: number; pace: number; way: 1 | -1; lane: number; step: number; stop: number; size: number }[];
  private readonly rivalWalk = RIVALS.map((_, index) => index * 1.3);
  private readonly stride = RIVALS.map(() => 0);
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();

  constructor(private readonly night: Night, count: number, detail: number) {
    const random = createRandom(404);
    this.residents = new People(Array.from({ length: count }, (_, index) => ({ coat: COATS[index % COATS.length]!, helmet: HELMETS[(index * 5) % HELMETS.length]!, cape: COATS[(index * 3 + 2) % COATS.length]!, size: random.range(0.86, 1.04) })), detail);
    this.walks = Array.from({ length: count }, (_, index) => ({ block: index % night.map.blocks.length, at: random.range(0, 1), pace: random.range(0.8, 1.9), way: random.chance(0.5) ? 1 : -1, lane: random.range(1.35, ROAD.pavement - 0.35), step: random.range(0, 6), stop: 0, size: 1 }));
  }

  update(dt: number, blaze: Blaze, lightning: Lightning, camera: THREE.Vector3): void {
    const { night } = this, time = SHARED.uTime.value;
    night.runners.slice(1).forEach((runner, index) => {
      const pace = Math.hypot(runner.vx, runner.vz), riding = runner.bike >= 0;
      this.stride[index]! += ((riding || runner.y > 0.05 ? 0 : Math.min(1.15, pace / 6)) - this.stride[index]!) * Math.min(1, dt * 10);
      this.rivalWalk[index]! += dt * (1.6 + pace * 1.7);
      const arms: Arms = riding ? "ride" : runner.using ? "charge" : night.phase === "fire" && pace < 1 ? "wave" : "rest";
      this.rivals.pose(index, { x: runner.x, y: runner.y + (riding ? 0.32 : 0), z: runner.z, yaw: runner.yaw, walk: this.rivalWalk[index]!, stride: this.stride[index]!, lean: riding ? 0.25 : this.stride[index]! * 0.24, crouch: riding ? 0.85 : 0, arms, wear: runner.wear, burn: runner.burn, time: time + index });
      if (runner.burn > 0.3) for (let tongue = 0; tongue < 2; tongue += 1) blaze.add(runner.x + Math.sin(tongue * 3 + index) * 0.2, runner.y + 0.7 + tongue * 0.3, runner.z + Math.cos(tongue * 3 + index) * 0.2, 0.45, 0.45 + runner.burn * 0.5, runner.burn * 0.7, index * 2 + tongue, -runner.vx * 0.05, -runner.vz * 0.05);
      if (runner.using) for (let arc = 0; arc < 2; arc += 1) { const a = time * 12 + arc * 3 + index; lightning.arc(this.from.set(runner.x + Math.sin(a) * 0.5, runner.y + 0.3, runner.z + Math.cos(a) * 0.5), this.to.set(runner.x + Math.sin(a + 2) * 0.7, runner.y + 1.8, runner.z + Math.cos(a + 2) * 0.7), colorOf(runner.using), 0.045, 0.3, 0.9, camera, time); }
    });
    const { map, plaza } = night, danger = night.phase === "fire" || night.phase === "devil" || night.phase === "wake";
    this.walks.forEach((walk, index) => {
      const block = map.blocks[walk.block]!, wide = block.x1 - block.x0 - walk.lane * 2, deep = block.z1 - block.z0 - walk.lane * 2, round = (wide + deep) * 2, scared = danger && Math.hypot(block.x - plaza.x, block.z - plaza.z) < 40;
      if (walk.stop > 0 && !scared) walk.stop -= dt; else { walk.at = (walk.at + (walk.way * dt * walk.pace * (scared ? 2.6 : 1)) / round + 1) % 1; if (Math.random() < dt * 0.04) walk.stop = 2 + Math.random() * 5; }
      let along = walk.at * round, x = block.x0 + walk.lane, z = block.z0 + walk.lane, yaw = 0;
      if (along < wide) { x += along; yaw = -Math.PI / 2; } else if ((along -= wide) < deep) { x += wide; z += along; yaw = Math.PI; } else if ((along -= deep) < wide) { x += wide - along; z += deep; yaw = Math.PI / 2; } else { along -= wide; z += deep - along; }
      if (walk.way < 0) yaw += Math.PI;
      const walking = walk.stop <= 0 || scared, stride = walking ? Math.min(0.9, walk.pace * (scared ? 0.6 : 0.36)) : 0;
      walk.step += dt * (walking ? 2 + walk.pace * (scared ? 5 : 2.2) : 0);
      this.residents.pose(index, { x, y: 0, z, yaw: walking ? yaw : yaw + 1.2, walk: walk.step, stride, lean: scared ? 0.22 : 0.03, crouch: 0, arms: scared ? (index % 3 ? "panic" : "ears") : !walking && night.phase === "race" ? "wave" : "rest", wear: 0, burn: 0, time: time + index });
    });
  }
}
