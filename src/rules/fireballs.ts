import { FIREBALL } from "../data/patterns";
import { CHAIR } from "../data/tuning";
import { clamp, distance, forward, right, type Spot } from "./geometry";
import { hurtCoat, hurtVisor, lookYaw, nearestBearer } from "./hits";
import type { Arena } from "./layout";
import { earn, growChain, luckForHit } from "./luck";
import { hasGift, type RouteState } from "./state";

/** A big, slow ball of fire that everybody can see coming. Everyone else runs from it. The player runs under it. */
export interface Fireball extends Spot {
  /** Where it was fired from. */
  fromX: number;
  fromY: number;
  fromZ: number;
  age: number;
  flight: number;
  /** Highest point above the straight line, in metres. */
  arc: number;
}

/** Where a fireball is right now. */
export function fireballAt(ball: Fireball): { x: number; y: number; z: number } {
  const part = clamp(ball.age / ball.flight, 0, 1);
  return { x: ball.fromX + (ball.x - ball.fromX) * part, y: ball.fromY + (1.4 - ball.fromY) * part + Math.sin(part * Math.PI) * ball.arc, z: ball.fromZ + (ball.z - ball.fromZ) * part };
}

/** Keeps a landing place inside the arena. */
function insideArena(arena: Arena, spot: Spot): Spot {
  if (arena.kind === "ring") return spot;
  const r = right(arena.yaw), f = forward(arena.yaw), dx = spot.x - arena.x, dz = spot.z - arena.z;
  const a = clamp(dx * r.x + dz * r.z, -arena.halfA, arena.halfA), b = clamp(dx * f.x + dz * f.z, -arena.halfF, arena.halfF);
  return { x: arena.x + r.x * a + f.x * b, z: arena.z + r.z * a + f.z * b };
}

/** Fires at the place where the tower aims, but never farther away than a running chair can reach in time. */
function launch(state: RouteState, late: number): void {
  const { barrage, chair, random } = state;
  if (!barrage) return;
  const { arena, towers } = barrage.setup, flight = FIREBALL.flight + late, focus = random.pick(barrage.aim(barrage.time + flight));
  const aimed = focus ?? { x: arena.x + random.range(-1, 1) * arena.halfA * 0.7, z: arena.z + random.range(-1, 1) * arena.halfF * 0.6, tower: 0, across: random.range(-0.7, 0.7) };
  const reach = CHAIR.speed * CHAIR.underFire * flight * FIREBALL.fair, far = distance(aimed, chair), share = far > reach ? reach / far : 1;
  const target = insideArena(arena, { x: chair.x + (aimed.x - chair.x) * share, z: chair.z + (aimed.z - chair.z) * share });
  const spot = towers[aimed.tower] ?? towers[0]!, side = right(spot.yaw), across = clamp(aimed.across, -0.9, 0.9) * (spot.width / 2);
  const from = spot.kind === "walls" ? { x: 0, y: 7, z: target.z - 15 }
    : spot.kind === "queen" ? { x: spot.x, y: 8, z: spot.z }
    : { x: spot.x + side.x * across, y: spot.height * 0.75, z: spot.z + side.z * across };
  state.fireballs.push({ x: target.x, z: target.z, fromX: from.x, fromY: from.y, fromZ: from.z, age: 0, flight, arc: FIREBALL.arc });
  state.events.push({ type: "fireball", x: from.x, z: from.z });
}

function land(state: RouteState, ball: Fireball): void {
  const { chair, body, events } = state, caught = distance(ball, chair) < FIREBALL.reach;
  let luck = 0;
  if (caught) {
    const look = forward(lookYaw(state)), front = (ball.x - ball.fromX) * look.x + (ball.z - ball.fromZ) * look.z < 0, shouting = state.shouting > 0;
    luck = luckForHit({ front: front && body.visorStep < 3, chain: state.chain, shouting, mode: state.mode.luck, cape: Boolean(hasGift(state, "cape")), worth: FIREBALL.worth });
    earn(state.purse, luck);
    state.hits += 1;
    state.hitsThisStep += FIREBALL.loud;
    state.caught += 1;
    state.chain = growChain(state.chain, FIREBALL.chain);
    state.bestChain = Math.max(state.bestChain, state.chain);
    state.stuck = Math.min(400, state.stuck + 5);
    const harm = FIREBALL.harm * (shouting ? 2 : 1), bearer = nearestBearer(state, ball.x, ball.z);
    if (front) hurtVisor(state, harm * 0.6);
    if (bearer >= 0) { hurtCoat(state, bearer, harm); if (body.coats[bearer]!.up) body.coats[bearer]!.burning += 1; }
    for (const damp of state.damps) if (distance(damp, chair) < damp.radius) damp.hits += 3;
    if (state.watcher && front) state.watcher.stare += 5;
  } else state.chain = Math.max(1, growChain(state.chain, -FIREBALL.miss));
  events.push({ type: "landed", x: ball.x, z: ball.z, caught, luck });
}

export function stepFireballs(state: RouteState, dt: number): void {
  const { barrage, phase, mode, random } = state;
  for (let index = state.fireballs.length - 1; index >= 0; index -= 1) {
    const ball = state.fireballs[index]!;
    if ((ball.age += dt) < ball.flight) continue;
    land(state, ball);
    state.fireballs.splice(index, 1);
  }
  if (phase !== "barrage" || !barrage) return;
  const every = FIREBALL.every[barrage.part];
  if (!every) { state.nextFireball = Math.min(state.nextFireball, 0.15); return; }
  state.nextFireball -= dt;
  if (state.nextFireball > 0) return;
  state.nextFireball = (every / Math.sqrt(mode.rockets)) * random.range(0.85, 1.15);
  launch(state, 0);
  // In the loudest part a second one follows close behind, so that there is something to choose.
  if (barrage.part === "climax" && random.chance(0.5)) launch(state, 0.45);
}
