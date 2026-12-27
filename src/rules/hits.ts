import { GIFT_POWER } from "../data/gifts";
import { ROCKET } from "../data/patterns";
import { CHAIR, DAMAGE, SHOUT, SICKNESS } from "../data/tuning";
import { wearCoat, wearVisor, type DamageLimits } from "./damage";
import { distance, forward, right } from "./geometry";
import { earn, luckForHit } from "./luck";
import { KIND } from "./rockets";
import { hasGift, underFire, type RouteState } from "./state";

export function limits(state: RouteState): DamageLimits {
  const coat = hasGift(state, "coat");
  return {
    coatHits: state.mode.coatHits * (coat ? GIFT_POWER.coatHits[coat.lent ? 1 : 0]! : 1),
    visorHits: DAMAGE.visorHits / (hasGift(state, "cape") ? GIFT_POWER.capeVisor : 1),
  };
}

export function hurtCoat(state: RouteState, bearer: number, amount: number): void {
  const coat = state.body.coats[bearer]!, before = coat.step;
  if (!coat.up) return;
  if (wearCoat(coat, amount, limits(state))) { state.lost = true; state.events.push({ type: "coat", bearer, out: true }); }
  else if (coat.step !== before) state.events.push({ type: "coat", bearer, out: false });
}

export function hurtVisor(state: RouteState, amount: number): void {
  if (wearVisor(state.body, amount, limits(state))) state.events.push({ type: "visor", step: state.body.visorStep });
}

/** The way the bearers look right now, with backs turned counted in. */
export const lookYaw = (state: RouteState): number => state.chair.yaw + (state.chair.turned ? Math.PI : 0);

/** The bearer nearest to a point, or -1 when nobody is left. */
export function nearestBearer(state: RouteState, x: number, z: number): number {
  const { chair, body } = state, f = forward(chair.yaw), r = right(chair.yaw);
  let best = -1, least = Infinity;
  body.coats.forEach((coat, index) => {
    if (!coat.up) return;
    const side = index % 2 === 0 ? -0.55 : 0.55, front = index < 2 ? 1.25 : -1.25;
    const far = Math.hypot(chair.x + r.x * side + f.x * front - x, chair.z + r.z * side + f.z * front - z);
    if (far < least) { least = far; best = index; }
  });
  return best;
}

export function takeHit(state: RouteState, index: number): void {
  const { pool, random, chair, body } = state, x = pool.px[index]!, y = pool.py[index]!, z = pool.pz[index]!;
  const kind = pool.kind[index]!, worth = pool.worth[index]!;
  if (kind === KIND.gold) {
    pool.remove(index);
    state.golden += 1;
    if (state.barrage) state.barrage.goldTarget = null;
    state.events.push({ type: "gold" });
    return;
  }
  const look = forward(lookYaw(state)), broken = body.visorStep === 3;
  const front = kind === KIND.rain ? !chair.turned : pool.vx[index]! * look.x + pool.vz[index]! * look.z < 0;
  pool.remove(index);
  if (!underFire(state)) return;
  state.hits += 1;
  state.hitsThisStep += 1;
  const shouting = state.shouting > 0, harm = shouting ? SHOUT.damage : 1;
  // A broken visor cannot be faced with: the bearers look away, so the front counts no more than the back.
  const luck = luckForHit({ front: front && !broken, chain: state.chain, shouting, mode: state.mode.luck, cape: Boolean(hasGift(state, "cape")), worth });
  earn(state.purse, luck);
  for (const damp of state.damps) if (distance(damp, chair) < damp.radius) damp.hits += 1;
  if (state.watcher && front) state.watcher.stare += 1;
  const lot = random.next();
  let part: "cage" | "coat" | "visor" = "coat", stuck = false;
  const bearer = nearestBearer(state, x, z);
  if (lot < DAMAGE.cageShare || bearer < 0) {
    part = "cage";
    stuck = random.chance(DAMAGE.stick);
    if (stuck) state.stuck = Math.min(400, state.stuck + 1);
  } else if (front && lot < DAMAGE.cageShare + DAMAGE.visorShare) {
    part = "visor";
    if (broken) hurtCoat(state, bearer, harm * 1.4);
    else hurtVisor(state, harm);
  } else {
    hurtCoat(state, bearer, harm);
    const coat = body.coats[bearer]!;
    if (coat.up && random.chance(DAMAGE.burnChance)) coat.burning = Math.min(DAMAGE.burnTop, coat.burning + 1);
  }
  state.events.push({ type: "hit", x, y, z, part, bearer, luck, stuck, front });
}

/** Rockets on the ground skid. A few stay and turn into duds. */
export function landRocket(state: RouteState, index: number): void {
  const { pool, random, duds } = state, x = pool.px[index]!, z = pool.pz[index]!;
  state.events.push({ type: "ground", x, y: 0, z });
  if (pool.kind[index] === KIND.gold) { if (state.barrage) state.barrage.goldTarget = null; return; }
  const smoky = state.fortune === "blueSmoke" && state.station === 1 ? 5 : 1;
  if (state.dudPause > 0 || !underFire(state) || !random.chance(ROCKET.dudChance * 3 * smoky) || distance({ x, z }, state.chair) > 7) return;
  duds.push({ x, z, left: ROCKET.dudFuse + 0.25 });
  state.dudPause = ROCKET.dudPause / smoky;
  state.events.push({ type: "dud", x, z });
}

/** Everything that burns, lies on the road or falls from a tower. */
export function stepHazards(state: RouteState, dt: number): void {
  const { chair, body, events } = state;
  state.dudPause = Math.max(0, state.dudPause - dt);
  body.coats.forEach((coat, index) => { if (coat.burning > 0) hurtCoat(state, index, coat.burning * DAMAGE.burnRate * dt); });
  for (let index = state.duds.length - 1; index >= 0; index -= 1) {
    const dud = state.duds[index]!;
    if ((dud.left -= dt) > 0) continue;
    if (distance(dud, chair) < DAMAGE.dudReach && chair.y < 0.12) { hurtVisor(state, DAMAGE.dudVisor); stumble(state, 0.35); }
    events.push({ type: "pop", x: dud.x, z: dud.z });
    state.duds.splice(index, 1);
  }
  const barrage = state.barrage;
  if (barrage && state.boardTimes[0] !== undefined && barrage.time > state.boardTimes[0]) {
    state.boardTimes.shift();
    const side = state.fortune === "fallLeft" ? -1 : state.fortune === "fallRight" ? 1 : state.random.chance(0.5) ? 1 : -1;
    const r = right(chair.yaw), place = { x: chair.x + r.x * side * 0.5 + chair.vx * 0.3, z: chair.z + r.z * side * 0.5 + chair.vz * 0.3 };
    state.boards.push({ ...place, left: ROCKET.boardWarning, side });
    events.push({ type: "board", ...place, side });
  }
  for (let index = state.boards.length - 1; index >= 0; index -= 1) {
    const board = state.boards[index]!;
    if ((board.left -= dt) > 0) continue;
    const struck = distance(board, chair) < DAMAGE.boardReach;
    if (struck) {
      const front = nearestBearer(state, board.x, board.z);
      if (front >= 0) hurtCoat(state, front, DAMAGE.boardHits);
      stumble(state, CHAIR.stumbleTime);
    }
    events.push({ type: "boardHit", x: board.x, z: board.z, struck });
    state.boards.splice(index, 1);
  }
}

function stumble(state: RouteState, seconds: number): void {
  state.chair.stumble = Math.max(state.chair.stumble, seconds);
  state.events.push({ type: "stumble" });
}

/** Counts as hits taken from the front, without any damage. Used by the firecracker belt. */
export function freeHits(state: RouteState, count: number): void {
  state.hits += count;
  earn(state.purse, count * luckForHit({ front: true, chain: state.chain, shouting: false, mode: state.mode.luck }));
}

export const watcherBeaten = (state: RouteState): boolean => state.watcher !== null && state.watcher.stare >= SICKNESS.watcherStare;
