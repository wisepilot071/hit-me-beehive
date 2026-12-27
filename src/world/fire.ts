import * as THREE from "three";
import { ROCKET } from "../data/patterns";
import type { Palette } from "../data/palettes";
import { createFlashGuard } from "../rules/flash";
import { forward, right } from "../rules/geometry";
import type { RouteState } from "../rules/state";
import type { AshGround } from "./ash";
import { SHARED } from "./materials";
import type { RocketField } from "./rockets";
import type { SmokeField } from "./smoke";
import type { SparkField } from "./sparks";
import type { TowerView } from "./tower";

/** How bright each part of a barrage is, before single hits add to it. */
const HEAT: Record<string, number> = { lead: 0.12, waveOne: 0.5, gapOne: 0.24, waveTwo: 0.62, gapTwo: 0.28, climax: 0.9, late: 0.16, falseEnd: 0.05, over: 0.05 };
/** Rockets per second that only fill the sky, at full quality. */
const SKY: Record<string, number> = { waveOne: 520, waveTwo: 1050, climax: 3400, late: 3 };

/** Turns a barrage into light, haze, smoke and thousands of extra rockets. All brightness passes the flash guard. */
export class BarrageFire {
  readonly light = new THREE.SpotLight("#FF8A3A", 0, 70, 0.62, 0.7, 1.1);
  private readonly guard = createFlashGuard();
  private readonly fogCold: THREE.Color;
  private readonly at = new THREE.Vector3(0, 4, -20);
  private pulse = 0;
  private owed = 0;
  private puffs = 0;
  /** Daylight at the very end, 0 to 1. */
  day = 0;
  private dayGoal = 0;

  constructor(readonly palette: Palette, readonly scene: THREE.Scene, shadows: number) {
    this.fogCold = new THREE.Color(palette.fog);
    SHARED.uHaze.value.set(palette.haze);
    SHARED.uFire.value = 0;
    SHARED.uLamps.value = 1;
    this.light.castShadow = shadows > 0;
    if (shadows > 0) { this.light.shadow.mapSize.set(shadows / 2, shadows / 2); this.light.shadow.bias = -0.002; this.light.shadow.normalBias = 0.05; this.light.shadow.camera.near = 2; this.light.shadow.camera.far = 60; }
    scene.add(this.light, this.light.target);
  }

  get level(): number { return this.guard.level; }

  /** Night turns to day while the last towers empty themselves, then settles into dawn. It rises slowly and never flickers. */
  private sunrise(state: RouteState, dt: number): void {
    const { barrage, phase, station, stage, done } = state;
    if (stage.id !== "finale") return;
    if (station === 5 && phase === "barrage" && barrage && (barrage.part === "late" || (barrage.part === "climax" && barrage.time > barrage.total - 7.5))) this.dayGoal = 1;
    if (done > 5) this.dayGoal = 0.62;
    this.day += Math.max(-0.16 * dt, Math.min(0.55 * dt, this.dayGoal - this.day));
  }

  hit(power: number): void { this.pulse = Math.min(0.5, this.pulse + power); }

  update(state: RouteState, towers: readonly TowerView[], fields: { rockets: RocketField; smoke: SmokeField; sparks: SparkField; ash: AshGround }, dt: number, share: number): void {
    this.sunrise(state, dt);
    const { barrage, phase, chair } = state, part = phase === "barrage" && barrage ? barrage.part : "over";
    this.pulse *= Math.exp(-4 * dt);
    const volley = part === "falseEnd" && barrage && !barrage.waiting ? 0.6 : 0, wanted = (HEAT[part] ?? 0) + volley + this.pulse * (part === "climax" ? 0.25 : 0.6);
    const level = this.guard.step(phase === "lifted" ? 0.3 : wanted, dt);
    SHARED.uFire.value = level;
    const main = towers[0]?.spot, focus = barrage?.warning[0] ?? barrage?.foci[0];
    if (main) {
      const walls = main.kind === "walls", high = walls ? 3 : Math.min(7, main.height * 0.62);
      const goal = walls && focus ? { x: 0, z: focus.z - 3 } : main.kind === "belt" ? { x: chair.x, z: chair.z - 1.5 } : { x: main.x, z: main.z };
      this.at.x += (goal.x - this.at.x) * Math.min(1, dt * 3); this.at.y += (high - this.at.y) * Math.min(1, dt * 3); this.at.z += (goal.z - this.at.z) * Math.min(1, dt * 3);
      SHARED.uFireAt.value.copy(this.at);
      const away = forward(main.yaw);
      this.light.position.set(this.at.x - away.x * 1.6, this.at.y + 1.5, this.at.z - away.z * 1.6);
      const aim = focus ?? chair, target = this.light.target.position;
      target.x += (aim.x - target.x) * Math.min(1, dt * 8); target.z += (aim.z - target.z) * Math.min(1, dt * 8); target.y = 0.8;
      this.light.intensity = level * 210;
    }
    const fog = this.scene.fog as THREE.Fog, thick = Math.min(1, level * 0.95);
    fog.color.copy(this.fogCold).lerp(SHARED.uHaze.value, Math.min(1, thick * 1.45) * 0.88);
    fog.near = this.palette.fogNear * (1 - thick * 0.75);
    fog.far = this.palette.fogFar * (1 - thick * 0.36);
    if (part !== "over" && barrage) this.fill(state, towers, fields, part, dt, share);
  }

  /** Rockets that miss on purpose: over the roofs, along the walls, into the crowd's smoke. */
  private fill(state: RouteState, towers: readonly TowerView[], { rockets, smoke, sparks, ash }: { rockets: RocketField; smoke: SmokeField; sparks: SparkField; ash: AshGround }, part: string, dt: number, share: number): void {
    const { barrage, chair, layout, stage } = state, random = Math.random;
    this.owed += (SKY[part] ?? (part === "falseEnd" && !barrage!.waiting ? 900 : 0)) * share * state.mode.rockets ** 0.5 * dt * (stage.id === "temple" ? 0.12 : 1);
    this.puffs += dt * (part === "climax" ? 26 : part.startsWith("wave") ? 15 : 7) * (0.35 + share * 0.65);
    const live = towers.filter((tower) => !tower.drowned);
    while (this.owed >= 1) {
      this.owed -= 1;
      const { spot } = live[Math.floor(random() * live.length)]!, r = right(spot.yaw), f = forward(spot.yaw), speed = ROCKET.slowest + random() * 12, life = ROCKET.shortest + random() * 0.75;
      if (spot.kind === "belt") { const turn = random() * 6.28; rockets.decor(chair.x, 1.2, chair.z, Math.cos(turn) * 9, 2 + random() * 5, Math.sin(turn) * 9, 0.5); continue; }
      if (spot.kind === "walls") { const side = random() < 0.5 ? -1 : 1, z = (barrage!.foci[0]?.z ?? chair.z) - 2 + (random() - 0.3) * 16, high = 2.5 + random() * 17; rockets.decor(side * layout.halfWidth, high, z, -side * speed * (0.25 + random() * 0.5), (random() - 0.62) * 9, (random() - 0.2) * speed * 0.9, 0.35 + random() * 0.6); continue; }
      const across = (random() - 0.5) * spot.width, high = spot.height * (0.12 + random() * 0.84);
      let ax = 0, az = 0;
      if (spot.kind === "queen") { const turn = random() * 6.28; ax = Math.cos(turn); az = Math.sin(turn); } else { const wide = (random() + random() - 1) * 1.1; ax = -f.x + r.x * wide; az = -f.z + r.z * wide; }
      const far = Math.hypot(ax, az), rise = random() < 0.55 ? 4 + random() * 12 : (random() - 0.6) * 5;
      rockets.decor(spot.x + (spot.kind === "queen" ? ax * 2 : r.x * across), high, spot.z + (spot.kind === "queen" ? az * 2 : r.z * across), (ax / far) * speed, rise, (az / far) * speed, spot.kind === "queen" ? 0.35 : life);
      if (random() < 0.05) ash.add(chair.x + (random() - 0.5) * 16, chair.z + (random() - 0.5) * 22, 0.16, 0.9);
    }
    while (this.puffs >= 1) {
      this.puffs -= 1;
      const { spot } = live[Math.floor(random() * live.length)]!, r = right(spot.yaw), f = forward(spot.yaw), across = (random() - 0.5) * Math.min(spot.width, 10);
      if (random() < 0.45 && spot.kind !== "belt") smoke.puff(spot.x + r.x * across - f.x * 1.2, 1 + random() * spot.height * 0.8, spot.z + r.z * across - f.z * 1.2, -f.x * 2.2 + (random() - 0.5), 0.5 + random() * 0.8, -f.z * 2.2 + (random() - 0.5), 2.6 + random() * 2.2, 3.2, 0.42);
      else smoke.puff(chair.x + (random() - 0.5) * 13, 0.4 + random() * 1.4, chair.z + (random() - 0.5) * 14 - 2, (random() - 0.5) * 0.8, 0.35 + random() * 0.5, (random() - 0.5) * 0.8, 1.8 + random() * 2, 3.6, 0.3);
      if (part === "climax") { const x = chair.x + (random() - 0.5) * 11, z = chair.z + (random() - 0.5) * 12; sparks.burst(x, 0.1, z, 7, 5, 0, 0.8, 0); ash.add(x, z, 0.2, 0.8); }
    }
  }
}
