import { CHAIR, SHOUT } from "../data/tuning";
import { ROCKET } from "../data/patterns";

/** Kinds of rockets in the pool. 0 is an empty place. */
export const KIND = { none: 0, plain: 1, gold: 2, swarm: 3, rain: 4 } as const;

export interface RocketWorld {
  x: number;
  y: number;
  z: number;
  shouting: boolean;
  goldReach: number;
  /** Half the street width where walls throw rockets back once, or 0. */
  wall: number;
  /** Sideways push in metres per second squared. */
  wind: number;
  onHit(index: number): void;
  onGround(index: number): void;
  onWall(index: number): void;
}

/** All rockets live in plain number arrays of fixed size. Nothing is created during a barrage. */
export class RocketPool {
  readonly size: number;
  readonly px: Float32Array; readonly py: Float32Array; readonly pz: Float32Array;
  readonly vx: Float32Array; readonly vy: Float32Array; readonly vz: Float32Array;
  readonly tx: Float32Array; readonly tz: Float32Array;
  readonly age: Float32Array; readonly life: Float32Array; readonly worth: Float32Array;
  readonly kind: Uint8Array;
  /** 1 once a wall has thrown the rocket back, or a swarm rocket has started its rush. */
  readonly turned: Uint8Array;
  private next = 0;

  constructor(size: number = ROCKET.pool) {
    const numbers = () => new Float32Array(size);
    this.size = size;
    this.px = numbers(); this.py = numbers(); this.pz = numbers();
    this.vx = numbers(); this.vy = numbers(); this.vz = numbers();
    this.tx = numbers(); this.tz = numbers();
    this.age = numbers(); this.life = numbers(); this.worth = numbers();
    this.kind = new Uint8Array(size);
    this.turned = new Uint8Array(size);
  }

  /** Returns the place in the pool, or -1 when it is full. */
  launch(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, worth = 1): number {
    for (let tried = 0; tried < this.size; tried += 1) {
      const index = (this.next + tried) % this.size;
      if (this.kind[index] !== KIND.none) continue;
      this.next = index + 1;
      this.kind[index] = kind;
      this.px[index] = x; this.py[index] = y; this.pz[index] = z;
      this.vx[index] = vx; this.vy[index] = vy; this.vz[index] = vz;
      this.age[index] = 0; this.life[index] = life; this.worth[index] = worth; this.turned[index] = 0;
      return index;
    }
    return -1;
  }

  remove(index: number): void { this.kind[index] = KIND.none; }

  clear(): void { this.kind.fill(KIND.none); }

  get flying(): number {
    let sum = 0;
    for (let index = 0; index < this.size; index += 1) if (this.kind[index] !== KIND.none) sum += 1;
    return sum;
  }

  step(dt: number, world: RocketWorld): void {
    for (let index = 0; index < this.size; index += 1) {
      const kind = this.kind[index]!;
      if (kind === KIND.none) continue;
      this.age[index]! += dt;
      if (kind === KIND.swarm) this.wander(index, dt);
      else if (kind !== KIND.rain) this.vy[index]! -= (kind === KIND.gold ? 5 : ROCKET.drop) * dt;
      if (world.wind !== 0 && kind === KIND.plain) this.vx[index]! += world.wind * dt;
      const x = (this.px[index]! += this.vx[index]! * dt);
      const y = (this.py[index]! += this.vy[index]! * dt);
      const z = (this.pz[index]! += this.vz[index]! * dt);
      const dx = world.x - x, dz = world.z - z, flat = dx * dx + dz * dz;
      if (world.shouting && kind !== KIND.gold && flat < SHOUT.reach * SHOUT.reach) this.bend(index, dx, world.y + 1.5 - y, dz, dt);
      const reach = kind === KIND.gold ? world.goldReach : CHAIR.hitRadius;
      if (flat < reach * reach && y > world.y && y < world.y + CHAIR.hitHeight) { world.onHit(index); continue; }
      if (y <= 0.05) { world.onGround(index); this.remove(index); continue; }
      if (world.wall > 0 && Math.abs(x) > world.wall && this.turned[index] === 0 && kind === KIND.plain) {
        this.turned[index] = 1;
        this.px[index] = Math.sign(x) * world.wall;
        this.vx[index]! *= -0.86;
        world.onWall(index);
      }
      if (this.age[index]! > this.life[index]!) this.remove(index);
    }
  }

  /** A shout pulls rockets in. Their speed stays the same, only the way changes. */
  private bend(index: number, dx: number, dy: number, dz: number, dt: number): void {
    const far = Math.hypot(dx, dy, dz) || 1, pull = SHOUT.bend * dt;
    const vx = this.vx[index]! , vy = this.vy[index]!, vz = this.vz[index]!, speed = Math.hypot(vx, vy, vz);
    // Rockets that already flew past are left alone, or they would circle the chair.
    if (vx * dx + vz * dz < 0) return;
    const nx = vx + (dx / far) * pull * 2, ny = vy + (dy / far) * pull, nz = vz + (dz / far) * pull * 2, scale = speed / (Math.hypot(nx, ny, nz) || 1);
    this.vx[index] = nx * scale; this.vy[index] = ny * scale; this.vz[index] = nz * scale;
  }

  /** Slow circles first, then a rush to the marked point. */
  private wander(index: number, dt: number): void {
    const age = this.age[index]!;
    if (age < 1.35) {
      const swing = Math.sin(age * 7 + index) * 9 * dt;
      this.vx[index]! += this.vz[index]! * swing * 0.35;
      this.vz[index]! -= this.vx[index]! * swing * 0.35;
      this.vy[index]! += (2.6 - this.py[index]!) * dt * 2;
    } else if (this.turned[index] === 0) {
      this.turned[index] = 1;
      const dx = this.tx[index]! - this.px[index]!, dy = 1.5 - this.py[index]!, dz = this.tz[index]! - this.pz[index]!, far = Math.hypot(dx, dy, dz) || 1;
      this.vx[index] = (dx / far) * ROCKET.swarmRush; this.vy[index] = (dy / far) * ROCKET.swarmRush; this.vz[index] = (dz / far) * ROCKET.swarmRush;
    }
  }
}
