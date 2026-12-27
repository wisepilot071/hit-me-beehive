import { GIFT_POWER } from "../data/gifts";
import { BEAT_LAG, CHAIR, SICKNESS, STREET } from "../data/tuning";
import { lean, shakeOff, standing } from "./damage";
import { clamp, distance, forward, right, turnTowards, yawTo, type Spot } from "./geometry";
import { growChain } from "./luck";
import { hasGift, isPair, underFire, type Command, type RouteState } from "./state";

/** Which way the chair wants to look: at the tower under fire, along the street otherwise. */
export function wantedYaw(state: RouteState): number {
  const { chair, layout, station, phase, stage } = state, place = layout.stations[station];
  if (place && (phase === "fuse" || phase === "silence" || phase === "barrage" || phase === "lifted")) {
    return place.arena.kind === "ring" ? yawTo(chair, place.arena) : place.arena.yaw;
  }
  if (stage.kind !== "field") return 0;
  const goal = objective(state);
  return distance(chair, goal) > 2.5 ? yawTo(chair, goal) : chair.yaw;
}

/** The next place that matters: a fire to bank at, a window, the next arena or the end of the street. */
export function objective(state: RouteState): Spot {
  const { layout, done, banked, open } = state, last = layout.stations[done - 1];
  if (last && !banked) return last.fire;
  const window = open.find((entry) => !entry.lit);
  if (last && window && state.stage.kind === "field") return last.slots[window.slot]!;
  return layout.stations[done]?.arena ?? layout.end;
}

export function moveChair(state: RouteState, command: Command, dt: number): void {
  const { chair, body } = state, yaw = wantedYaw(state);
  chair.yaw = turnTowards(chair.yaw, yaw, 1 - Math.exp(-(state.stage.kind === "field" ? 2.2 : 3.5) * dt));
  chair.stumble = Math.max(0, chair.stumble - dt);
  const r = right(chair.yaw), f = forward(chair.yaw), pull = lean(body), able = state.phase === "lifted" ? 0 : chair.stumble > 0 ? 0.25 : 1;
  let pace = CHAIR.strength[standing(body)]! * able * (state.phase === "barrage" ? CHAIR.underFire : 1);
  chair.slowed = false;
  if (state.damps.some((damp) => distance(damp, chair) < damp.radius)) { pace *= SICKNESS.dampSlow; chair.slowed = true; }
  if (state.clutter.some((thing) => distance(thing, chair) < thing.reach)) { pace *= STREET.clutterSlow; chair.slowed = true; }
  const ahead = command.y * (command.y > 0 ? CHAIR.speed : CHAIR.backSpeed), aside = command.x * CHAIR.speed * 0.92;
  const wish = {
    x: (r.x * (aside + pull.x * CHAIR.pull) + f.x * (ahead - pull.z * CHAIR.pull)) * pace,
    z: (r.z * (aside + pull.x * CHAIR.pull) + f.z * (ahead - pull.z * CHAIR.pull)) * pace,
  };
  const grip = 1 - Math.exp(-CHAIR.grip * dt);
  chair.vx += (wish.x - chair.vx) * grip;
  chair.vz += (wish.z - chair.vz) * grip;
  slide(state, chair.vx * dt, chair.vz * dt);
  for (const post of state.layout.posts) {
    const dx = chair.x - post.x, dz = chair.z - post.z, far = Math.hypot(dx, dz) || 1;
    if (far >= post.reach || state.done > post.until || (state.phase === "cheer" && state.phaseTime > 1.4 && state.station === post.until)) continue;
    chair.x = post.x + (dx / far) * post.reach;
    chair.z = post.z + (dz / far) * post.reach;
  }
  if (state.phase === "barrage" || state.phase === "silence" || state.phase === "fuse") keepInArena(state);
  chair.hop = Math.max(0, chair.hop - dt);
  chair.y = Math.sin((1 - chair.hop / CHAIR.hopTime) * Math.PI) * CHAIR.hopHeight * (chair.hop > 0 ? 1 : 0);
}

/** Moves along walls instead of stopping at them. */
function slide(state: RouteState, dx: number, dz: number): void {
  const { chair, layout, done } = state;
  // Whoever stands outside for any reason may always walk back in.
  if (layout.inside(chair.x + dx, chair.z + dz, done) || !layout.inside(chair.x, chair.z, done)) { chair.x += dx; chair.z += dz; return; }
  if (layout.inside(chair.x + dx, chair.z, done)) { chair.x += dx; chair.vz *= 0.5; return; }
  if (layout.inside(chair.x, chair.z + dz, done)) { chair.z += dz; chair.vx *= 0.5; return; }
  chair.vx *= 0.3;
  chair.vz *= 0.3;
}

/** Nobody walks out of a barrage: the crowd stands shoulder to shoulder around the arena. */
function keepInArena(state: RouteState): void {
  const { chair, layout, station } = state, arena = layout.stations[station]!.arena;
  if (arena.kind === "ring") return;
  const r = right(arena.yaw), f = forward(arena.yaw), dx = chair.x - arena.x, dz = chair.z - arena.z;
  const a = dx * r.x + dz * r.z, b = dx * f.x + dz * f.z;
  const inA = clamp(a, -arena.halfA, arena.halfA), inB = clamp(b, -arena.halfF, arena.halfF), ease = 0.12;
  chair.x += (r.x * (inA - a) + f.x * (inB - b)) * ease;
  chair.z += (r.z * (inA - a) + f.z * (inB - b)) * ease;
}

/** How far from the beat a bounce may be, with gifts and coughs counted in. */
export function beatWindow(state: RouteState): number {
  const drum = hasGift(state, "drum"), cough = state.coughs.some((entry) => entry.bearer >= 0);
  return state.mode.beatWindow * (drum ? GIFT_POWER.drumTiming[drum.lent ? 1 : 0]! : 1) * (cough ? SICKNESS.coughTiming : 1);
}

/** The drum stops for the silence, so there is no beat to hit or miss. */
export const drumming = (state: RouteState): boolean =>
  state.phase !== "silence" && !(state.barrage && (state.barrage.part === "lead" || state.barrage.waiting));

export function bounce(state: RouteState): void {
  const { chair, clock, events } = state;
  if (chair.hop > 0.08 || state.phase === "lifted" || state.phase === "over" || state.phase === "done") return;
  chair.hop = CHAIR.hopTime;
  if (!drumming(state)) { events.push({ type: "bounce", result: "free", chain: state.chain }); return; }
  const sure = state.sureBeats > 0, offset = clock.offset - (sure ? 0 : BEAT_LAG), on = (sure || Math.abs(offset) <= beatWindow(state)) && clock.nearest !== state.lastBeat;
  if (on) {
    if (sure) state.sureBeats -= 1;
    state.lastBeat = clock.nearest;
    if (underFire(state)) {
      state.chain = growChain(state.chain, chair.turned && isPair(state, "cape", "drum") ? GIFT_POWER.dancersStep : undefined);
      if (chair.turned && isPair(state, "cape", "drum")) events.push({ type: "pair", pair: "dancers" });
      state.bestChain = Math.max(state.bestChain, state.chain);
    }
    shakeOff(state.body);
    for (const cough of state.coughs) if (cough.bearer >= 0) cough.beats -= 1;
    const near = state.volunteer && distance(state.volunteer, chair) < STREET.volunteerReach;
    state.courting = near ? state.courting + 1 : 0;
    events.push({ type: "bounce", result: "on", chain: state.chain });
    return;
  }
  state.courting = 0;
  const drum = hasGift(state, "drum");
  if (drum && !drum.lent && !state.forgiven && underFire(state)) state.forgiven = true;
  else if (underFire(state)) state.chain = 1;
  events.push({ type: "bounce", result: offset < 0 ? "early" : "late", chain: state.chain });
}
