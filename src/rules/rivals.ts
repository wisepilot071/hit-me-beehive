import type { Random } from "../core/random";
import { RIVALS, RUN, type RivalDef } from "../data/town";
import { BOLT, type Bolt } from "./bolts";
import { distance, type Spot } from "./geometry";
import type { Runner, Wish } from "./runner";
import type { Plaza, TownMap } from "./townMap";

/** The mind of one rival. It sees the same town and the same rockets as the player and only answers with a wish. */
export class Rival {
  readonly def: RivalDef;
  private way: Spot[] = [];
  private goal: Plaza | null = null;
  private late = 0;
  private think = 0;
  private prey: Spot | null = null;
  private home: Spot = { x: 0, z: 0 };
  private stuck = 0;
  /** Everybody keeps to an own line on the street. */
  private readonly lane: number;
  private sprinting = false;

  constructor(readonly runner: Runner, private readonly map: TownMap, private readonly random: Random) {
    this.def = RIVALS[runner.id - 1]!;
    this.lane = random.range(-2.9, 2.9);
  }

  /** A new tower calls. Nobody starts at the same moment or takes the same streets. */
  call(plaza: Plaza): void {
    const { random } = this, tastes = new Map<number, number>();
    this.goal = plaza;
    this.late = random.range(0.2, 2.6);
    this.way = this.map.route(this.runner, plaza, (_, next) => { let taste = tastes.get(next); if (taste === undefined) { taste = random.range(0.75, 1.7); tastes.set(next, taste); } return taste; });
    // The way begins where the runner already is, not at the corner behind.
    if (this.way.length > 1 && distance(this.runner, this.way[1]!) < distance(this.way[0]!, this.way[1]!)) this.way.shift();
    this.home = this.stand(plaza);
  }

  private stand(plaza: Plaza): Spot {
    const angle = this.random.range(-1.5, 1.5), far = plaza.reach * (0.85 - this.def.nerve * 0.55) + this.random.range(0, 3);
    return { x: plaza.x + Math.sin(angle) * far, z: plaza.z + Math.cos(angle) * far * 0.8 };
  }

  wish(dt: number, bolts: readonly Bolt[], fire: boolean): Wish {
    const { runner, random, def } = this, wish: Wish = { x: 0, z: 0, run: false, jump: false, flash: false, ride: false, power: false };
    if (this.late > 0) { this.late -= dt; return wish; }
    if (!this.goal) return wish;
    if (distance(runner, this.goal) > this.goal.reach + 1.5 && this.way.length > 0) return this.travel(wish, dt);
    if (runner.bike >= 0) { wish.ride = true; return wish; }
    this.think -= dt;
    if (this.think <= 0) {
      this.think = random.range(0.18, 0.5) * (1.6 - def.skill);
      this.prey = fire ? this.choose(bolts) : null;
      if (!fire || random.chance(0.12)) this.home = this.stand(this.goal);
      if (runner.breath > 0.5) this.sprinting = true;
      if (runner.breath < 0.15) this.sprinting = false;
    }
    const to = this.prey ?? this.home, far = distance(runner, to);
    if (far > 0.4) { wish.x = (to.x - runner.x) / far; wish.z = (to.z - runner.z) / far; const slow = this.prey ? 1 : Math.min(1, far / 2); wish.x *= slow; wish.z *= slow; }
    wish.run = this.prey !== null && this.sprinting;
    wish.jump = fire && random.chance(dt * 0.5);
    wish.flash = this.prey !== null && far > 4 && far < 9 && random.chance(dt * def.skill * 0.9);
    wish.power = fire && random.chance(dt * 0.12);
    return wish;
  }

  /** Reads where rockets will be, and picks one that can still be reached. */
  private choose(bolts: readonly Bolt[]): Spot | null {
    const { runner, random, def } = this;
    let best: Spot | null = null, least = 14;
    for (const bolt of bolts) {
      if (random.next() > def.skill) continue;
      const left = bolt.life - bolt.age, spot = bolt.kind === BOLT.lob ? { x: bolt.toX, z: bolt.toZ } : { x: bolt.x + bolt.vx * 0.35, z: bolt.z + bolt.vz * 0.35 }, far = distance(runner, spot);
      if (far > runner.sprint * (bolt.kind === BOLT.lob ? left + 0.2 : 1.6) || (this.goal && distance(spot, this.goal) > this.goal.reach + 3)) continue;
      const score = far - bolt.worth * 1.5;
      if (score < least) { least = score; best = spot; }
    }
    return best;
  }

  private travel(wish: Wish, dt: number): Wish {
    const { runner, way } = this, next = way[0]!, after = way[1] ?? next, dx = after.x - next.x, dz = after.z - next.z, long = Math.hypot(dx, dz) || 1, last = way.length <= 1, lane = last ? 0 : this.lane;
    // Beside the middle of the street, on the side this runner likes.
    const goal = { x: next.x - (dz / long) * lane, z: next.z + (dx / long) * lane }, far = distance(runner, goal);
    if (far < 2.4 || (way.length > 1 && distance(runner, after) < long * 0.7)) { way.shift(); if (way.length === 0) return wish; }
    wish.x = (goal.x - runner.x) / (far || 1);
    wish.z = (goal.z - runner.z) / (far || 1);
    if (runner.breath > 0.8) this.sprinting = true;
    if (runner.breath < 0.12) this.sprinting = false;
    wish.run = this.sprinting;
    // Bumped into something? Walk around it for a moment.
    const pace = Math.hypot(runner.vx, runner.vz);
    this.stuck = pace < runner.jog * 0.35 ? this.stuck + dt : Math.max(0, this.stuck - dt * 2);
    if (this.stuck > 0.35) { const side = Math.floor(this.stuck * 0.8) % 2 ? 1 : -1; [wish.x, wish.z] = [wish.x * 0.3 - wish.z * side, wish.z * 0.3 + wish.x * side]; if (this.stuck > 3.4) this.stuck = 0; }
    // Whoever passes a free bike and has far to go takes it.
    wish.ride = runner.bike < 0 && this.way.length > 2 && this.random.chance(dt * (this.def.name === "Nell" ? 4 : 1.2));
    return wish;
  }
}

export const RIDE_REACH = RUN.radius + 1.7;
