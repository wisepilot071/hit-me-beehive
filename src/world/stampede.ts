import { People, type Arms } from "../characters/people";
import { CROWD_COATS, CROWD_HELMETS } from "../data/palettes";
import { clamp, distance, forward, right } from "../rules/geometry";
import type { RouteState } from "../rules/state";
import type { Blaze } from "./blaze";

const COUNT = 78;
/** Every third person is brave: they run with the chair, into the fire. The others run away from it. */
const BRAVE = 3;
type Mood = "gone" | "flee" | "cheer" | "join";
interface Runner { x: number; z: number; yaw: number; pace: number; side: number; mood: Mood; wait: number; phase: number; turn: number; fear: number; step: number }

/** The running crowd around the chair. */
export class Stampede {
  readonly people: People;
  private readonly runners: Runner[];

  constructor(most: number) {
    const count = Math.max(20, Math.round(COUNT * Math.min(1, most / 420)));
    this.people = new People(Array.from({ length: count }, (_, index) => ({
      coat: CROWD_COATS[(index * 3) % CROWD_COATS.length]!, helmet: CROWD_HELMETS[(index * 5) % CROWD_HELMETS.length]!, cape: CROWD_COATS[(index * 7 + 2) % CROWD_COATS.length]!, size: 0.95 + (index % 5) * 0.03,
    })), most > 300 ? 0.8 : 0.45);
    this.runners = Array.from({ length: count }, (_, index) => ({ x: 0, z: 0, yaw: 0, pace: 5.4 + Math.random() * 2.4, side: Math.random() * 2 - 1, mood: "gone", wait: index * 0.03, phase: Math.random() * 6, turn: Math.PI + ((index + 0.5) / count - 0.5) * 4.1, fear: Math.random(), step: 0 }));
  }

  /** How many flee right now, from 0 to 1. */
  private panic(state: RouteState): number {
    const next = state.layout.stations[state.done];
    if (state.phase === "fuse") return 1;
    if (state.phase === "barrage") return state.barrage?.part === "climax" ? 0.7 : 0.45;
    if (state.phase !== "walk" || !next) return 0;
    // Calm around the lit windows, more and more people the closer the next tower comes.
    return distance(state.chair, next.towers[0]!) < 48 ? 0.9 : 0;
  }

  private flee(state: RouteState, runner: Runner): void {
    const { chair, layout } = state, place = layout.stations[Math.min(state.done, layout.stations.length - 1)]!, { arena } = place, spot = place.towers[0]!;
    const f = forward(arena.yaw), r = right(arena.yaw), wide = arena.kind === "corridor" ? layout.halfWidth - 0.35 : Math.min(arena.halfA + 0.6, 7);
    const dx = spot.x - chair.x, dz = spot.z - chair.z, ahead = Math.max(6, dx * f.x + dz * f.z), from = Math.min(ahead - 1.5, 17 + Math.random() * 12);
    // They keep to the sides, so that the chair has the middle for itself.
    const side = Math.sign(runner.side || 1) * (wide * (0.42 + Math.abs(runner.side) * 0.58));
    const across = (chair.x - arena.x) * r.x + (chair.z - arena.z) * r.z;
    runner.x = chair.x + f.x * from + r.x * (side - across);
    runner.z = chair.z + f.z * from + r.z * (side - across);
    runner.yaw = arena.yaw + Math.PI + (Math.random() - 0.5) * 0.24;
    runner.mood = "flee";
  }

  /** The brave ones keep their place around the chair: beside it, and at the edges of what the camera sees. */
  private join(state: RouteState, runner: Runner, index: number, dt: number): number {
    const { chair, layout, phase } = state, place = Math.floor(index / BRAVE), side = place % 2 ? 1 : -1, f = forward(chair.yaw), r = right(chair.yaw), narrow = state.stage.width < 6;
    // The camera looks past the right side of the chair, so people there keep farther away.
    const half = state.stage.kind === "street" ? layout.halfWidth - 0.45 : 9, back = phase === "walk" ? 2.6 : 3.8, aside = side * Math.min(half, 2.5 + (place % 4) * 0.85 + (phase === "walk" ? 0 : 0.7) + (side > 0 ? 1.2 : 0)), along = (narrow ? -5.5 : 2.4) - (Math.floor(place / 2) % 7) * back * 0.55 + runner.fear;
    let goalX = chair.x + r.x * aside + f.x * along, goalZ = chair.z + r.z * aside + f.z * along;
    if (state.stage.kind === "street" && Math.abs(r.x) > 0.7) goalX = clamp(goalX, -half, half);
    if (runner.mood === "gone") { runner.mood = "join"; runner.x = goalX - f.x * 9; runner.z = goalZ - f.z * 9; }
    const dx = goalX - runner.x, dz = goalZ - runner.z, far = Math.hypot(dx, dz), speed = Math.min(far * 2.6, 8.6);
    if (far > 30) { runner.x = goalX; runner.z = goalZ; return 0; }
    if (far > 0.05) { runner.x += (dx / far) * speed * dt; runner.z += (dz / far) * speed * dt; }
    goalX = speed > 1.2 ? Math.atan2(-dx, -dz) : chair.yaw;
    const turn = Math.atan2(Math.sin(goalX - runner.yaw), Math.cos(goalX - runner.yaw));
    runner.yaw += turn * Math.min(1, dt * 8);
    return Math.min(1.1, speed / 4.2);
  }

  update(state: RouteState, dt: number, blaze: Blaze): void {
    const panic = this.panic(state), { chair, phase, clock } = state, cheering = phase === "cheer", storm = phase === "barrage";
    this.runners.forEach((runner, index) => {
      const brave = index % BRAVE === 0;
      runner.wait -= dt;
      if (cheering && runner.mood !== "cheer" && (brave || index % 2 === 0)) {
        if (runner.mood !== "join") {
          const far = 11 + Math.random() * 5;
          runner.x = chair.x + Math.sin(chair.yaw + (Math.random() - 0.5) * 1.1) * far;
          runner.z = chair.z + Math.cos(chair.yaw + (Math.random() - 0.5) * 1.1) * far;
        }
        runner.mood = "cheer";
      }
      if (!brave && runner.mood === "gone" && runner.wait <= 0 && index < this.runners.length * panic) this.flee(state, runner);
      let speed = 0;
      if (brave && !cheering && (runner.mood === "gone" || runner.mood === "join")) speed = this.join(state, runner, index, dt);
      else if (runner.mood === "flee") {
        speed = 1;
        const f = forward(runner.yaw), dx = runner.x - chair.x, dz = runner.z - chair.z, near = Math.hypot(dx, dz), r = right(runner.yaw), aside = dx * r.x + dz * r.z;
        runner.x += f.x * runner.pace * dt;
        runner.z += f.z * runner.pace * dt;
        // They swerve around the chair at the last moment.
        if (near < 3.2) { const push = ((3.2 - near) * 3.4 * dt) * (aside < 0 ? -1 : 1); runner.x += r.x * push; runner.z += r.z * push; }
        if ((chair.x - runner.x) * f.x + (chair.z - runner.z) * f.z < -12) { runner.mood = "gone"; runner.wait = Math.random() * 0.9; }
      } else if (runner.mood === "cheer") {
        // They gather in front of the chair and at its sides, never between it and the camera.
        const ring = 3.1 + (index % 3) * 1.05, tight = state.stage.width < 5, around = chair.yaw + runner.turn, goalX = chair.x + Math.sin(around) * (tight ? Math.min(1.3, ring * 0.4) : ring), goalZ = chair.z + Math.cos(around) * (tight ? ring * 1.7 : ring), dx = goalX - runner.x, dz = goalZ - runner.z, far = Math.hypot(dx, dz);
        if (far > 0.3) { const step = Math.min(far, 8.5 * dt); runner.x += (dx / far) * step; runner.z += (dz / far) * step; runner.yaw = Math.atan2(-dx, -dz); speed = 1; } else runner.yaw = Math.atan2(runner.x - chair.x, runner.z - chair.z);
        // They run along for a few metres, then go home.
        if (!cheering && (brave || phase !== "walk" || (runner.wait -= dt) < -9 - index * 0.12)) { runner.mood = brave ? "join" : "gone"; runner.wait = Math.random(); }
        if (cheering) runner.wait = 0;
      }
      runner.step += (speed - runner.step) * Math.min(1, dt * 9);
      runner.phase += dt * (runner.mood === "join" ? 3 + runner.step * 9 : runner.pace * 1.75);
      if (runner.mood === "gone") { this.people.hide(index); return; }
      const fled = runner.mood === "flee", stands = runner.step < 0.3, hop = stands && (runner.mood === "cheer" || (runner.mood === "join" && storm)) ? Math.abs(Math.sin((clock.beat + index * 0.03) * Math.PI)) * 0.36 : 0;
      // Some throw their arms up, some shield the visor, some just run.
      const hands: Arms = runner.mood === "cheer" ? (stands ? "wave" : "rest") : fled ? (runner.fear < 0.4 ? "panic" : runner.fear < 0.62 ? "ears" : "rest") : storm ? (runner.fear < 0.5 ? "shield" : "wave") : "rest";
      const burn = ((storm || state.done > 0) && fled && runner.fear > 0.8) || (storm && runner.mood === "join" && runner.fear > 0.72) ? 0.55 : 0;
      this.people.pose(index, { x: runner.x, y: hop, z: runner.z, yaw: runner.yaw, walk: runner.phase, stride: runner.step, lean: runner.step * 0.26, crouch: fled && runner.fear > 0.8 ? 0.3 : storm && stands ? 0.18 : 0, arms: hands, wear: runner.fear * (state.done > 0 || storm ? 2.4 : 1.2), burn, time: clock.time + runner.fear * 3 });
      if (burn > 0) { const f = forward(runner.yaw); for (let tongue = 0; tongue < 2; tongue += 1) blaze.add(runner.x - f.x * 0.18, hop + 0.5 + tongue * 0.35, runner.z - f.z * 0.18, 0.6, 0.75 + tongue * 0.25, 0.75, index * 2 + tongue, -f.x * runner.step * 0.32, -f.z * runner.step * 0.32); }
    });
  }
}
