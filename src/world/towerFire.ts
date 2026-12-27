import * as THREE from "three";
import { TOWERS } from "../data/town";
import { BOLT } from "../rules/bolts";
import { createFlashGuard } from "../rules/flash";
import type { Night } from "../rules/night";
import { AIR } from "./air";
import type { Burning } from "./burning";
import { SHARED } from "./materials";
import type { RocketField } from "./rockets";
import type { SmokeField } from "./smoke";
import type { SparkField } from "./sparks";

const CRACKLE = [[0.5, 1.6, 0.8], [1.1, 1.3, 1.9], [1.8, 0.7, 1.4], [1.8, 1.4, 0.5]] as const;

/** The light of the tower that burns now, its smoke, and hundreds of rockets that only fill the sky. All of it passes the flash guard. */
export class TowerFire {
  readonly light = new THREE.SpotLight("#FFFFFF", 0, 80, 0.95, 0.8, 1.1);
  private readonly guard = createFlashGuard();
  private readonly color = new THREE.Color();
  private readonly at = new THREE.Vector3();
  private pulse = 0;
  private owed = 0;
  private puffs = 0;
  private haze = 0;

  constructor(scene: THREE.Scene, shadows: number) {
    this.light.castShadow = shadows > 0;
    if (shadows > 0) { this.light.shadow.mapSize.set(1024, 1024); this.light.shadow.bias = -0.002; this.light.shadow.normalBias = 0.05; this.light.shadow.camera.near = 2; this.light.shadow.camera.far = 50; }
    scene.add(this.light, this.light.target);
  }

  get level(): number { return this.guard.level; }
  hit(power: number): void { this.pulse = Math.min(0.3, this.pulse + power); }

  update(night: Night, fields: { rockets: RocketField; smoke: SmokeField; sparks: SparkField; burning: Burning }, camera: THREE.Vector3, dt: number, share: number): void {
    const { phase, plaza, def, devil, player } = night, { rockets, smoke, sparks } = fields, fire = phase === "fire", random = Math.random;
    this.pulse *= Math.exp(-4 * dt);
    const wanted = { race: 0.05, fire: 0.62, tally: 0.2, reload: 0.12, wake: 0.55, devil: 0.42, gift: 0.5, build: 0.05, crowned: 0.3 }[phase] + this.pulse, level = this.guard.step(wanted, dt), color = this.color.set(def.color);
    SHARED.uFire.value = level;
    SHARED.uFireColor.value.copy(color).lerp(new THREE.Color("#FFFFFF"), 0.12);
    SHARED.uHaze.value.copy(color).multiplyScalar(0.5);
    rockets.tint.value.copy(color);
    const source = devil ? { x: devil.x, y: 3, z: devil.z } : { x: plaza.tower.x, y: def.height * 0.6, z: plaza.tower.z + 1.5 };
    this.at.lerp(new THREE.Vector3(source.x, source.y, source.z), this.at.lengthSq() === 0 ? 1 : Math.min(1, dt * 3));
    SHARED.uFireAt.value.copy(this.at);
    this.light.color.copy(SHARED.uFireColor.value); this.light.position.set(this.at.x, this.at.y + 4, this.at.z - 1); this.light.target.position.set(plaza.x, 0, plaza.z + 1); this.light.intensity = level * 80;
    this.glow(night, level, fields.burning, camera, dt);
    if (fire || phase === "devil") {
      this.owed += dt * share * (fire ? 150 + night.tower * 34 : 24) * (night.left < 7 && fire ? 2.2 : 1);
      while (this.owed >= 1) { this.owed -= 1; const angle = random() * 6.283, out = 5 + random() * 12, side = def.shape === "twins" ? (random() < 0.5 ? 7 : -7) : 0; rockets.decor(plaza.tower.x + side + (random() - 0.5) * def.width, def.height * (0.4 + random() * 0.6), plaza.tower.z, Math.sin(angle) * out, 13 + random() * 13, Math.cos(angle) * out, 1 + random() * 0.8); }
      this.puffs += dt * (fire ? 10 : 5) * (0.4 + share * 0.6);
      while (this.puffs >= 1) { this.puffs -= 1; smoke.puff(plaza.tower.x + (random() - 0.5) * def.width * 1.6, 1 + random() * def.height, plaza.tower.z + 1, (random() - 0.5) * 2, 1 + random() * 1.6, random() * 1.6, 2 + random() * 2, 2.8, 0.27); }
      if (random() < dt * (fire ? 5 : 1.5)) sparks.burst(plaza.tower.x + (random() - 0.5) * 18, def.height + 7 + random() * 9, plaza.tower.z + (random() - 0.5) * 10, Math.round(46 * share), 8, 0, 0.1, 0, CRACKLE[Math.floor(random() * CRACKLE.length)]!, 1.5);
    }
    if (player.using === "still" && random() < dt * 20) sparks.burst(player.x + (random() - 0.5) * 12, 0.2 + random() * 3, player.z + (random() - 0.5) * 12, 1, 0.4, 0, 0.4, 0, [0.9, 0.7, 1.8], 1.4);
  }

  /** Which lights shine through the air: tower or devil, rockets in the streets, the player's power and the nearest fire. */
  private glow(night: Night, level: number, burning: Burning, camera: THREE.Vector3, dt: number): void {
    const at = AIR.uAirAt.value, colors = AIR.uAirColor.value;
    this.haze += ((night.phase === "race" || night.phase === "build" ? 0.2 : 0.3) - this.haze) * Math.min(1, dt * 0.8);
    AIR.uAirThick.value = this.haze;
    // Close to the tower the same glow would hide the runners, so it steps back.
    const clear = THREE.MathUtils.clamp((Math.hypot(camera.x - this.at.x, camera.z - this.at.z) - 4) / 16, 0.28, 1);
    at[0]!.set(this.at.x, this.at.y, this.at.z, 1.6); colors[0]!.copy(this.color).multiplyScalar(level * 0.18 * clear);
    // The tower that calls stands in a pillar of light, seen from everywhere.
    const { plaza, def } = night; at[1]!.set(plaza.tower.x, def.height + 3, plaza.tower.z, 2.2); colors[1]!.copy(this.color).multiplyScalar((night.phase === "race" ? 0.3 : 0.12) * clear);
    const roamer = night.bolts.list.filter(({ kind }) => kind === BOLT.roamer).sort((a, b) => Math.hypot(a.x - camera.x, a.z - camera.z) - Math.hypot(b.x - camera.x, b.z - camera.z))[0];
    if (roamer) at[2]!.set(roamer.x, roamer.y, roamer.z, 0.6);
    colors[2]!.lerp(roamer ? this.color.clone().multiplyScalar(0.14) : new THREE.Color(0), Math.min(1, dt * 5));
    const { player } = night, power = player.using ?? (night.phase === "gift" ? night.def.power : null);
    at[3]!.set(player.x, player.y + 1.2, player.z, 0.7); colors[3]!.lerp(power ? new THREE.Color(TOWERS.find((tower) => tower.power === power)!.color).multiplyScalar(0.05) : new THREE.Color(0), Math.min(1, dt * 5));
    const flame = burning.brightest(camera); if (flame) at[4]!.set(flame.x, flame.y, flame.z, 0.9);
    colors[4]!.lerp(new THREE.Color("#FFA552").multiplyScalar(0.22 * (flame?.power ?? 0)), Math.min(1, dt * 4));
  }
}
