import { distance, type Spot } from "../rules/geometry";
import type { Blaze } from "./blaze";
import { SCORCHES, SHARED } from "./materials";
import type { SmokeField } from "./smoke";
import type { SparkField } from "./sparks";

/** Something in the street that can catch fire: washing, awnings, crates, signs. `x, y, z` is the middle of its lower edge. */
export interface Fuel extends Spot { y: number; wide: number; tall: number }

interface Fire extends Fuel { age: number; life: number; seed: number }

const CATCH = 6.5, MOST_FIRES = 16;

/** Things the rockets set alight. Each fire grows, throws smoke and embers, burns down and leaves the place black. */
export class Burning {
  private readonly fires: Fire[] = [];
  private readonly spent = new Set<Fuel>();
  private mark = 0;
  private owed = 0;

  constructor(private readonly fuel: readonly Fuel[]) { SHARED.uScorch.value.forEach((spot) => spot.set(0, -99, 0, 0)); }

  /** Fire lands here: a pool of flames on the road, and whatever can burn close by. */
  land(at: Spot, power: number): void {
    this.light({ x: at.x, y: 0.02, z: at.z, wide: 1.5 * power, tall: 1.25 * power }, 3.6 * power);
    const near = this.fuel.filter((thing) => !this.spent.has(thing) && distance(thing, at) < CATCH * power).sort((a, b) => distance(a, at) - distance(b, at)).slice(0, 2);
    for (const thing of near) { this.spent.add(thing); this.light(thing, 13 + Math.random() * 6); }
  }

  private light(thing: Fuel, life: number): void {
    if (this.fires.length >= MOST_FIRES) this.fires.shift();
    this.fires.push({ ...thing, age: 0, life, seed: Math.random() * 100 });
    this.scorch(thing.x, thing.y + thing.tall * 0.3, thing.z, Math.max(0.7, thing.wide * 0.75));
  }

  /** Blackens walls and road around a point. The newest marks stay, the oldest fade from memory. */
  scorch(x: number, y: number, z: number, reach: number): void {
    SHARED.uScorch.value[this.mark]!.set(x, y, z, reach);
    SHARED.uScorchAt.value[this.mark] = SHARED.uTime.value;
    this.mark = (this.mark + 1) % SCORCHES;
  }

  /** The strongest fire near a point, for the light it throws into the smoke. */
  brightest(at: Spot): { x: number; y: number; z: number; power: number } | null {
    let best: { x: number; y: number; z: number; power: number } | null = null;
    for (const fire of this.fires) {
      const power = Math.min(1, fire.age * 2) * Math.min(1, (fire.life - fire.age) / 2) * Math.max(0, 1 - distance(fire, at) / 24) * Math.min(1.4, fire.wide);
      if (!best || power > best.power) best = { x: fire.x, y: fire.y + fire.tall * 0.6, z: fire.z, power };
    }
    return best;
  }

  update(dt: number, blaze: Blaze, smoke: SmokeField, sparks: SparkField): void {
    this.owed += dt * 5;
    const puffs = this.owed >= 1;
    if (puffs) this.owed -= 1;
    for (let index = this.fires.length - 1; index >= 0; index -= 1) {
      const fire = this.fires[index]!;
      fire.age += dt;
      if (fire.age > fire.life) { this.fires.splice(index, 1); continue; }
      const power = Math.min(1, 0.25 + fire.age * 1.6) * Math.min(1, (fire.life - fire.age) / (fire.life * 0.45)), tongues = Math.max(2, Math.round(fire.wide / 0.55));
      for (let tongue = 0; tongue < tongues; tongue += 1) {
        const across = ((tongue + 0.5) / tongues - 0.5) * fire.wide;
        blaze.add(fire.x + across * 0.7, fire.y, fire.z + across * 0.7, 0.75 + power * 0.5, (0.7 + ((tongue * 7 + fire.seed) % 1) * 0.5) * fire.tall * (0.35 + power * 0.9), 0.35 + power * 0.65, fire.seed + tongue);
      }
      if (puffs && Math.random() < 0.6) smoke.puff(fire.x, fire.y + fire.tall, fire.z, 0.2, 1.1 + Math.random(), 0.1, 1.1 + fire.wide * 0.4, 2.6, 0.42 * power);
      if (puffs) sparks.burst(fire.x, fire.y + fire.tall * 0.5, fire.z, 2, 1.6, 0, 1.6, 0, [1.6, 0.5, 0.08], 1.4);
    }
  }
}
