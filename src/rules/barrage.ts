import type { Random } from "../core/random";
import { PATTERNS, ROCKET, WARNING, type PatternId, type Timeline } from "../data/patterns";
import type { BarrageDef } from "../data/stages";
import { GOLDEN } from "../data/tuning";
import { forward, right, type Spot } from "./geometry";
import type { Arena, TowerSpot } from "./layout";
import { patternFoci, type Focus } from "./patterns";
import { KIND, type RocketPool } from "./rockets";

export type Part = "lead" | "waveOne" | "gapOne" | "waveTwo" | "gapTwo" | "climax" | "late" | "falseEnd" | "over";

export interface BarrageSetup {
  def: BarrageDef;
  timeline: Timeline;
  arena: Arena;
  towers: TowerSpot[];
  random: Random;
  seed: number;
  /** Rockets fired, from the difficulty mode. */
  share: number;
  /** Seconds between drumbeats. */
  beat: number;
  halfWidth: number;
  goldSpeed: number;
  golds: ("gapOne" | "gapTwo")[];
  /** The chair. A firecracker belt is tied to it and goes where it goes. */
  chair: Spot;
}

const FALSE_SILENCE = 2.3, FALSE_VOLLEY = 1.7;

/** Runs one barrage from the first whistle to the last lone rocket. Fires into the pool and says where it aims. */
export class Barrage {
  time = 0;
  part: Part = "lead";
  /** Aimed at now, and aimed at after the warning time. */
  foci: Focus[] = [];
  warning: Focus[] = [];
  goldTarget: { x: number; z: number } | null = null;
  private owed = 0;
  private golds: string[];
  readonly total: number;
  private readonly marks: { part: Part; until: number }[];

  constructor(readonly setup: BarrageSetup) {
    const { timeline: t, def } = setup;
    let at = 0;
    const mark = (part: Part, seconds: number) => ({ part, until: (at += seconds) });
    this.marks = [mark("lead", t.lead), mark("waveOne", t.waveOne), mark("gapOne", t.gapOne), mark("waveTwo", t.waveTwo), mark("gapTwo", t.gapTwo), mark("climax", t.climax), mark("late", t.late)];
    if (def.falseEnd) this.marks.push(mark("falseEnd", FALSE_SILENCE + FALSE_VOLLEY));
    this.total = at;
    this.golds = [...setup.golds];
  }

  private partAt(time: number): Part {
    return this.marks.find((mark) => time < mark.until)?.part ?? "over";
  }

  private patternsAt(part: Part, time: number): PatternId[] {
    const { def } = this.setup;
    if (part === "waveOne") return def.waveOne;
    if (part === "waveTwo") return def.waveTwo;
    if (part === "climax") return def.climax;
    return part === "falseEnd" && time > this.total - FALSE_VOLLEY ? ["storm"] : [];
  }

  /** Where rockets will be aimed at some moment of this barrage. */
  aim(time: number): Focus[] {
    const { seed, beat, arena, towers, chair } = this.setup;
    const foci = this.patternsAt(this.partAt(time), time).flatMap((id, side) => patternFoci(id, time, time / this.total, seed, beat, arena, towers, side));
    return towers[0]!.kind === "belt" ? foci.map((focus) => ({ ...focus, x: chair.x, z: chair.z })) : foci;
  }

  /** True while a silence may be a lie. */
  get waiting(): boolean { return this.part === "falseEnd" && this.time < this.total - FALSE_VOLLEY; }

  step(dt: number, pool: RocketPool): void {
    const before = this.part;
    this.time += dt;
    this.part = this.partAt(this.time);
    this.foci = this.aim(this.time);
    this.warning = this.aim(this.time + WARNING);
    if (this.part !== before) {
      if (this.golds[0] === this.part) { this.golds.shift(); this.fireGold(pool); }
      if (this.part === "late" || before === "lead") this.fireAt(pool, this.lone(), 1);
    }
    if (this.foci.length === 0) return;
    const patterns = this.patternsAt(this.part, this.time), loud = this.part === "climax" ? 1.45 : 1;
    const rate = (patterns.reduce((sum, id) => sum + PATTERNS[id].rate, 0) / patterns.length) * (patterns.length > 1 ? 1.2 : 1);
    this.owed += rate * loud * this.setup.def.force * this.setup.share * this.pulse() * dt;
    while (this.owed >= 1) {
      this.owed -= 1;
      this.fireAt(pool, this.foci[this.setup.random.int(this.foci.length)]!);
    }
  }

  /** Heartbeat barrages fire everything on the drum, the others evenly. */
  private pulse(): number {
    const heart = this.foci.some((focus) => focus.pattern === "heartbeat");
    if (!heart) return 1;
    const inBeat = (this.time % this.setup.beat) / this.setup.beat, share = this.foci.every((focus) => focus.pattern === "heartbeat") ? 1 : 0.6;
    return 1 - share + (inBeat < 0.25 ? share * 4 : 0);
  }

  private lone(): Focus {
    const { arena } = this.setup;
    return { pattern: "row", x: arena.x, z: arena.z, tower: 0, across: 0, spread: 1.4 };
  }

  private origin(focus: Focus): { x: number; y: number; z: number } {
    const { towers, random, halfWidth } = this.setup, spot = towers[focus.tower] ?? towers[0]!;
    if (focus.pattern === "rain") return { x: focus.x + random.bell() * 0.6, y: ROCKET.rainHeight, z: focus.z + random.bell() * 0.6 };
    if (spot.kind === "belt") {
      const angle = random.range(0, Math.PI * 2);
      return { x: focus.x + Math.cos(angle) * 3.2, y: random.range(0.4, 2.6), z: focus.z + Math.sin(angle) * 3.2 };
    }
    if (spot.kind === "walls") return { x: (random.chance(0.5) ? 1 : -1) * (halfWidth - 0.05), y: random.range(0.6, 6), z: focus.z - random.range(1.2, 6) };
    if (spot.kind === "queen") {
      const dx = focus.x - spot.x, dz = focus.z - spot.z, far = Math.hypot(dx, dz) || 1;
      return { x: spot.x + (dx / far) * 2, y: random.range(1, 9), z: spot.z + (dz / far) * 2 };
    }
    const side = right(spot.yaw), across = Math.max(-0.96, Math.min(0.96, focus.across * 0.85 + random.bell() * 0.12)) * (spot.width / 2);
    // The second pattern of the Mirror comes out of the water, from the reflection.
    const drowned = spot.kind === "mirror" && focus.pattern === this.patternsAt(this.part, this.time)[1];
    return { x: spot.x + side.x * across, y: drowned ? 0.3 : spot.height * random.range(0.18, 0.92), z: spot.z + side.z * across };
  }

  private fireAt(pool: RocketPool, focus: Focus, lonely = 0): void {
    const { random } = this.setup, from = this.origin(focus), worth = PATTERNS[focus.pattern].worth;
    const tx = focus.x + random.bell() * focus.spread, tz = focus.z + random.bell() * focus.spread, ty = random.range(0.5, 2.7);
    const dx = tx - from.x, dy = ty - from.y, dz = tz - from.z, far = Math.hypot(dx, dy, dz) || 1;
    if (focus.pattern === "swarm") {
      const spin = random.range(0, Math.PI * 2);
      const index = pool.launch(KIND.swarm, from.x, from.y, from.z, (dx / far) * ROCKET.swarmSpeed + Math.cos(spin) * 2, (dy / far) * 3, (dz / far) * ROCKET.swarmSpeed + Math.sin(spin) * 2, 3.4, worth);
      if (index >= 0) { pool.tx[index] = tx; pool.tz[index] = tz; }
      return;
    }
    const speed = random.range(ROCKET.slowest, ROCKET.fastest) * (lonely ? 0.7 : 1), flight = far / speed, rain = focus.pattern === "rain";
    // Aim a little high, so that the drop on the way ends at the target.
    const lift = rain ? 0 : 0.5 * ROCKET.drop * flight;
    pool.launch(rain ? KIND.rain : KIND.plain, from.x, from.y, from.z, (dx / far) * speed, (dy / far) * speed + lift, (dz / far) * speed, Math.max(flight + 0.35, random.range(ROCKET.shortest, ROCKET.longest)), worth);
  }

  private fireGold(pool: RocketPool): void {
    const { random, arena, towers, goldSpeed } = this.setup, spot = towers[0]!, way = forward(arena.yaw);
    const target = arena.kind === "ring" ? patternFoci("spiral", this.time + 2.4, 0, this.setup.seed, 1, arena, towers)[0]! : {
      x: arena.x + right(arena.yaw).x * random.range(-0.75, 0.75) * arena.halfA + way.x * random.range(-0.4, 0.4) * arena.halfF,
      z: arena.z + right(arena.yaw).z * random.range(-0.75, 0.75) * arena.halfA + way.z * random.range(-0.4, 0.4) * arena.halfF,
    };
    const from = spot.kind === "walls" ? { x: 0, y: 5.5, z: target.z - 9 } : spot.kind === "belt" ? { x: 0, y: 3, z: spot.z - 9 } : { x: spot.x, y: Math.min(7, spot.height * 0.9), z: spot.z };
    const dx = target.x - from.x, dz = target.z - from.z, flight = Math.max(1.5, Math.hypot(dx, dz) / (GOLDEN.speed * goldSpeed));
    pool.launch(KIND.gold, from.x, from.y, from.z, dx / flight, (1.2 - from.y) / flight + 0.5 * 5 * flight, dz / flight, flight + 2, 1);
    this.goldTarget = { x: target.x, z: target.z };
  }
}
