import { COMBO, POWER, RUN, TOWERS, type PowerId } from "../data/town";
import { clamp, turnTowards, type Spot } from "./geometry";
import type { TownMap } from "./townMap";

/** What a runner wants to do in this step. The direction is on the ground and never longer than 1. */
export interface Wish { x: number; z: number; run: boolean; jump: boolean; flash: boolean; ride: boolean; power: boolean }
export const REST: Wish = { x: 0, z: 0, run: false, jump: false, flash: false, ride: false, power: false };

export interface Runner extends Spot {
  /** 0 is the player. */
  id: number;
  name: string;
  y: number; vx: number; vz: number; vy: number; yaw: number;
  jog: number; sprint: number;
  /** 1 is rested, 0 has to jog. */
  breath: number;
  bike: number;
  flash: number; flashWait: number; flashX: number; flashZ: number;
  bounces: number; sinceLanding: number;
  hits: number; hitsAt: number[];
  light: number;
  combo: number; comboTime: number; best: number;
  /** Fire on the coat, 0 to 1, and how burnt it already is, 0 to 3. */
  burn: number; wear: number;
  powers: PowerId[];
  /** 1 to 3 for every power that was won. */
  grades: Partial<Record<PowerId, number>>;
  chosen: number;
  using: PowerId | null; usingTime: number;
  waits: Partial<Record<PowerId, number>>;
}

export const createRunner = (id: number, name: string, spot: Spot, jog: number = RUN.jog, sprint: number = RUN.sprint): Runner => ({
  id, name, x: spot.x, z: spot.z, y: 0, vx: 0, vz: 0, vy: 0, yaw: 0, jog, sprint, breath: 1, bike: -1, flash: 0, flashWait: 0, flashX: 0, flashZ: 0, bounces: 0, sinceLanding: 1,
  hits: 0, hitsAt: TOWERS.map(() => 0), light: 0, combo: 1, comboTime: 0, best: 1, burn: 0, wear: 0, powers: [], grades: {}, chosen: 0, using: null, usingTime: 0, waits: {},
});

export interface Steps { jumped: boolean; landed: boolean; flashed: boolean; bumped: boolean }

/** Moves one runner. Walls always win: nobody ends a step inside a house. */
export function stepRunner(runner: Runner, wish: Wish, map: TownMap, dt: number): Steps {
  const steps: Steps = { jumped: false, landed: false, flashed: false, bumped: false }, riding = runner.bike >= 0, moving = Math.hypot(wish.x, wish.z) > 0.1;
  const rushing = runner.using === "rush", running = moving && wish.run && (runner.breath > 0.02 || rushing);
  if (!riding) runner.breath = clamp(runner.breath + (running && !rushing ? -RUN.tire : RUN.breathe) * dt, 0, 1);
  runner.flashWait = Math.max(0, runner.flashWait - dt);
  if (wish.flash && runner.flashWait <= 0 && runner.flash <= 0 && !riding) {
    const far = Math.hypot(wish.x, wish.z);
    runner.flashX = far > 0.1 ? wish.x / far : -Math.sin(runner.yaw);
    runner.flashZ = far > 0.1 ? wish.z / far : -Math.cos(runner.yaw);
    runner.flash = RUN.flashTime;
    runner.flashWait = RUN.flashWait;
    steps.flashed = true;
  }
  if (runner.flash > 0) {
    runner.flash -= dt;
    runner.vx = runner.flashX * RUN.flashSpeed;
    runner.vz = runner.flashZ * RUN.flashSpeed;
    if (runner.flash <= 0) { runner.vx = runner.flashX * runner.sprint; runner.vz = runner.flashZ * runner.sprint; }
  } else {
    const speed = (riding ? RUN.bike : running ? runner.sprint : runner.jog) * (rushing ? POWER.rushSpeed : 1), ease = 1 - Math.exp(-(riding ? RUN.bikeGrip : RUN.grip) * dt);
    runner.vx += (wish.x * speed - runner.vx) * ease;
    runner.vz += (wish.z * speed - runner.vz) * ease;
  }
  const pace = Math.hypot(runner.vx, runner.vz);
  if (pace > 0.6) runner.yaw = turnTowards(runner.yaw, Math.atan2(-runner.vx, -runner.vz), Math.min(1, dt * (riding ? 7 : 12)));
  // Fast bodies move in small steps, so that even a flash cannot pass through a wall.
  const parts = Math.max(1, Math.ceil((pace * dt) / 0.2)), was = { x: runner.x, z: runner.z };
  for (let part = 0; part < parts; part += 1) {
    runner.x += (runner.vx * dt) / parts;
    runner.z += (runner.vz * dt) / parts;
    if (map.free(runner, RUN.radius + (riding ? 0.2 : 0))) steps.bumped = true;
  }
  if (steps.bumped && dt > 0) { runner.vx = clamp((runner.x - was.x) / dt, -Math.abs(runner.vx), Math.abs(runner.vx)); runner.vz = clamp((runner.z - was.z) / dt, -Math.abs(runner.vz), Math.abs(runner.vz)); }

  runner.sinceLanding += dt;
  if (wish.jump && runner.y <= 0.001 && !riding) {
    // Jumping again at the moment of landing bounces higher.
    runner.bounces = runner.sinceLanding < RUN.bounceTime ? Math.min(RUN.bounces, runner.bounces + 1) : 0;
    runner.vy = RUN.jump + runner.bounces * RUN.bounce;
    runner.y = 0.002;
    steps.jumped = true;
  }
  if (runner.y > 0) {
    runner.vy -= RUN.gravity * (runner.using === "phoenix" && runner.vy < 0 ? 0.3 : 1) * dt;
    runner.y += runner.vy * dt;
    if (runner.y <= 0) { runner.y = 0; runner.vy = 0; runner.sinceLanding = 0; steps.landed = true; }
  }
  runner.burn = Math.max(0, runner.burn - dt * 0.13);
  if (runner.comboTime > 0) { runner.comboTime -= dt; if (runner.comboTime <= 0) runner.combo = 1; }
  if (runner.using) { runner.usingTime -= dt; if (runner.usingTime <= 0) runner.using = null; }
  for (const power of runner.powers) runner.waits[power] = Math.max(0, (runner.waits[power] ?? 0) - dt);
  return steps;
}

/** Counts a hit: one for the score, and more light the longer the row. */
export function takeHit(runner: Runner, tower: number, worth: number): number {
  runner.hits += worth;
  if (tower >= 0) runner.hitsAt[tower] = runner.hitsAt[tower]! + worth;
  runner.light += worth * runner.combo;
  runner.combo = Math.min(COMBO.most, runner.combo + COMBO.step * worth);
  runner.comboTime = COMBO.time;
  runner.best = Math.max(runner.best, runner.combo);
  runner.burn = Math.min(1, runner.burn + 0.16);
  runner.wear = Math.min(3, runner.wear + 0.022 * worth);
  return worth;
}

/** Starts the chosen power. Returns false while it still gathers strength. */
export function usePower(runner: Runner): PowerId | null {
  const power = runner.powers[runner.chosen];
  if (!power || runner.using || (runner.waits[power] ?? 0) > 0) return null;
  runner.using = power;
  runner.usingTime = POWER.seconds[power] * (1 + ((runner.grades[power] ?? 1) - 1) * POWER.grade);
  runner.waits[power] = POWER.wait + runner.usingTime;
  return power;
}

/** How far away a rocket still counts. */
export function reachOf(runner: Runner): number {
  if (runner.using === "devil") return POWER.bladeReach;
  if (runner.using === "phoenix") return POWER.phoenixReach;
  if (runner.using === "crown") return POWER.crownReach;
  return runner.id === 0 ? 1.15 : 0.95;
}
