import type { Random } from "../core/random";
import { POWER } from "../data/town";
import { distance, type Spot } from "./geometry";
import type { Runner } from "./runner";
import { reachOf } from "./runner";
import type { TownMap } from "./townMap";

/** Kinds of rockets. Each one looks and moves differently, so that a player can read it from afar. */
export const BOLT = { none: 0, /** A high arc onto a marked spot. */ lob: 1, /** A straight shot across the square. */ dart: 2, /** Turns after the nearest runner. */ hunter: 3, /** Runs through the streets of the town. */ roamer: 4 } as const;

export interface Bolt {
  kind: number;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  age: number; life: number;
  worth: number;
  /** Where a lob lands. */
  toX: number; toZ: number;
  /** Streets a roamer still has to run through. */
  way: Spot[];
  /** Darts wait here for a moment and glow, as a warning. */
  hold: number;
  color: string;
}

export const MOST_BOLTS = 200;
const LOB_REACH = 1.75, ROAMER_SPEED = 9.8, HUNTER_SPEED = 9, HUNTER_TURN = 2.1, DART_SPEED = 17;

export interface BoltEvents {
  hit(bolt: Bolt, runner: Runner): void;
  /** It exploded on the ground or at a wall. */
  boom(bolt: Bolt): void;
}

export class Bolts {
  readonly list: Bolt[] = [];

  constructor(private readonly map: TownMap, private readonly random: Random) {}

  private add(bolt: Partial<Bolt> & { kind: number; x: number; y: number; z: number; life: number; color: string }): Bolt | null {
    if (this.list.length >= MOST_BOLTS) return null;
    const made: Bolt = { vx: 0, vy: 0, vz: 0, age: 0, worth: 1, toX: bolt.x, toZ: bolt.z, way: [], hold: 0, ...bolt };
    this.list.push(made);
    return made;
  }

  /** From the tower in a high arc onto a spot, where a ring waits for it. */
  lob(from: Spot & { y: number }, to: Spot, flight: number, color: string, worth = 1): void {
    this.add({ kind: BOLT.lob, x: from.x, y: from.y, z: from.z, vx: (to.x - from.x) / flight, vz: (to.z - from.z) / flight, vy: (0 - from.y) / flight + 4.9 * flight, life: flight, toX: to.x, toZ: to.z, worth, color });
  }

  dart(from: Spot & { y: number }, angle: number, color: string, hold = 0.55, speed = DART_SPEED): void {
    this.add({ kind: BOLT.dart, x: from.x, y: from.y, z: from.z, vx: Math.sin(angle) * speed, vz: Math.cos(angle) * speed, life: 2.1 + hold, hold, color });
  }

  hunter(from: Spot & { y: number }, color: string): void {
    const angle = this.random.range(0, Math.PI * 2);
    this.add({ kind: BOLT.hunter, x: from.x, y: from.y, z: from.z, vx: Math.sin(angle) * HUNTER_SPEED, vz: Math.cos(angle) * HUNTER_SPEED, life: 7.5, worth: 2, color });
  }

  /** Runs along the streets to a place and then on to somewhere else in town. */
  roamer(from: Spot, towards: Spot, color: string): void {
    const beyond = this.random.pick(this.map.joints), way = [...this.map.route(from, towards).slice(1), ...this.map.route(towards, beyond).slice(1)];
    this.add({ kind: BOLT.roamer, x: from.x, y: 1.5, z: from.z, life: 26, worth: 5, way, color });
  }

  clear(): void { this.list.length = 0; }

  /** `still` holds every rocket in the air while runners go on. */
  step(dt: number, still: boolean, runners: readonly Runner[], events: BoltEvents): void {
    for (let index = this.list.length - 1; index >= 0; index -= 1) {
      const bolt = this.list[index]!;
      if (!still) this.move(bolt, dt, runners);
      const near = this.touching(bolt, runners);
      if (near) { events.hit(bolt, near); this.list.splice(index, 1); continue; }
      if (still) continue;
      const wall = bolt.kind !== BOLT.lob && bolt.hold <= 0 && this.map.free({ x: bolt.x, z: bolt.z }, 0.05) && bolt.kind !== BOLT.roamer;
      if (bolt.age < bolt.life && !wall) continue;
      if (bolt.kind === BOLT.lob) for (const runner of runners) if (runner.y < 1.6 && distance(runner, bolt) < Math.max(LOB_REACH, reachOf(runner))) events.hit(bolt, runner);
      events.boom(bolt);
      this.list.splice(index, 1);
    }
  }

  private touching(bolt: Bolt, runners: readonly Runner[]): Runner | null {
    if (bolt.hold > 0) return null;
    for (const runner of runners) {
      const reach = reachOf(runner) + (bolt.kind === BOLT.roamer ? 0.5 : 0.1), high = bolt.y - runner.y;
      if (high > -0.6 && high < 2.3 + (reach > 2 ? 1.5 : 0) && Math.hypot(bolt.x - runner.x, bolt.z - runner.z) < reach) return runner;
    }
    return null;
  }

  private move(bolt: Bolt, dt: number, runners: readonly Runner[]): void {
    bolt.age += dt;
    if (bolt.hold > 0) { bolt.hold -= dt; return; }
    if (this.pulled(bolt, dt, runners)) return;
    if (bolt.kind === BOLT.lob) bolt.vy -= 9.8 * dt;
    if (bolt.kind === BOLT.hunter) {
      let prey: Runner | null = null, least = 30;
      for (const runner of runners) { const far = distance(runner, bolt); if (far < least) { least = far; prey = runner; } }
      if (prey) this.steer(bolt, prey, HUNTER_SPEED, HUNTER_TURN * dt);
      bolt.y += (1.25 - bolt.y) * Math.min(1, dt * 2.5);
    }
    if (bolt.kind === BOLT.roamer) {
      const next = bolt.way[0];
      if (!next) { bolt.age = bolt.life; return; }
      this.steer(bolt, next, ROAMER_SPEED, 5.5 * dt);
      if (distance(bolt, next) < 1.6) bolt.way.shift();
      bolt.y = 1.45 + Math.sin(bolt.age * 5) * 0.35;
    }
    bolt.x += bolt.vx * dt; bolt.y += bolt.vy * dt; bolt.z += bolt.vz * dt;
  }

  /** Thunder and the storm orb draw rockets towards whoever uses them. */
  private pulled(bolt: Bolt, dt: number, runners: readonly Runner[]): boolean {
    for (const runner of runners) {
      const reach = runner.using === "orb" ? POWER.orbReach : runner.using === "thunder" || runner.using === "crown" ? POWER.thunderReach : 0, far = distance(runner, bolt);
      if (reach === 0 || far > reach) continue;
      const pace = runner.using === "orb" ? 24 : 15, swirl = Math.min(1, far / 5) * 0.8, dx = (runner.x - bolt.x) / (far || 1), dz = (runner.z - bolt.z) / (far || 1), ease = Math.min(1, dt * 7);
      bolt.vx += ((dx - dz * swirl) * pace - bolt.vx) * ease;
      bolt.vz += ((dz + dx * swirl) * pace - bolt.vz) * ease;
      bolt.vy = 0;
      bolt.y += (runner.y + 1.2 - bolt.y) * Math.min(1, dt * 5);
      bolt.x += bolt.vx * dt; bolt.z += bolt.vz * dt;
      // A drawn rocket no longer lands on its old mark.
      if (bolt.kind === BOLT.lob) { bolt.kind = BOLT.hunter; bolt.life = bolt.age + 3; }
      return true;
    }
    return false;
  }

  private steer(bolt: Bolt, goal: Spot, speed: number, most: number): void {
    const wanted = Math.atan2(goal.x - bolt.x, goal.z - bolt.z), now = bolt.vx === 0 && bolt.vz === 0 ? wanted : Math.atan2(bolt.vx, bolt.vz), gap = Math.atan2(Math.sin(wanted - now), Math.cos(wanted - now)), angle = now + Math.max(-most, Math.min(most, gap));
    bolt.vx = Math.sin(angle) * speed;
    bolt.vz = Math.cos(angle) * speed;
  }
}
