import type { Creature } from "../data/stages";
import { SICKNESS } from "../data/tuning";
import { clamp, distance, type Spot } from "./geometry";
import { watcherBeaten } from "./hits";
import { spill } from "./luck";
import { arenaPoint } from "./patterns";
import type { RouteState } from "./state";

/** The sickness gathers in the arena before a barrage. Rocket smoke is what destroys it. */
export function gather(state: RouteState, creatures: readonly Creature[]): void {
  const { random, layout, station, events } = state, arena = layout.stations[station]!.arena;
  for (const what of creatures) {
    const place = arenaPoint(arena, random.range(-0.8, 0.8), random.range(0.2, 0.9));
    if (what === "damp") addDamp(state, place);
    if (what === "cough") {
      state.coughs.push({ x: place.x, y: 2, z: place.z, bearer: -1, beats: SICKNESS.coughBeats });
      events.push({ type: "sick", what, born: true, ...place });
    }
    if (what === "watcher") {
      const side = random.chance(0.5) ? 1 : -1;
      const at = arena.kind === "ring" ? { x: side * 8.4, z: arena.z - 5 } : { x: side * (layout.halfWidth + 0.6), z: arena.z - arena.halfF * 0.6 };
      state.watcher = { ...at, y: 5.2, stare: 0, wait: SICKNESS.watcherEvery * 0.6 };
      events.push({ type: "sick", what, born: true, ...at });
    }
    if (what === "fever") {
      const at = arenaPoint(arena, random.chance(0.5) ? 1.6 : -1.6, 1.2);
      state.fever = { ...at, radius: SICKNESS.feverRadius };
      events.push({ type: "sick", what, born: true, ...at });
    }
  }
}

export function addDamp(state: RouteState, at: Spot): void {
  if (state.damps.length >= 4) return;
  state.damps.push({ x: at.x, z: at.z, hits: 0, radius: SICKNESS.dampRadius });
  state.events.push({ type: "sick", what: "damp", born: true, x: at.x, z: at.z });
}

function creep(from: Spot, to: Spot, step: number): void {
  const far = distance(from, to);
  if (far < 0.05) return;
  const share = clamp(step / far, 0, 1);
  from.x += (to.x - from.x) * share;
  from.z += (to.z - from.z) * share;
}

export function stepSickness(state: RouteState, dt: number): void {
  const { chair, mode, purse, events, body } = state, pace = mode.sickness * dt;
  for (let index = state.damps.length - 1; index >= 0; index -= 1) {
    const damp = state.damps[index]!;
    creep(damp, chair, SICKNESS.dampSpeed * pace);
    if (distance(damp, chair) < damp.radius) spill(purse, SICKNESS.dampSteal * pace);
    if (damp.hits < SICKNESS.dampHits) continue;
    state.damps.splice(index, 1);
    events.push({ type: "sick", what: "damp", born: false, x: damp.x, z: damp.z });
  }
  for (let index = state.coughs.length - 1; index >= 0; index -= 1) {
    const cough = state.coughs[index]!;
    if (cough.bearer < 0) {
      creep(cough, chair, SICKNESS.coughSpeed * pace);
      if (distance(cough, chair) < 0.9) cough.bearer = Math.max(0, body.coats.findIndex((coat) => coat.up));
    } else {
      cough.x = chair.x;
      cough.z = chair.z;
      spill(purse, SICKNESS.coughSteal * pace);
    }
    if (cough.beats > 0) continue;
    state.coughs.splice(index, 1);
    events.push({ type: "sick", what: "cough", born: false, x: cough.x, z: cough.z }, { type: "shaken" });
  }
  const watcher = state.watcher;
  if (watcher) {
    watcher.wait -= pace;
    if (watcher.wait <= 0) { watcher.wait = SICKNESS.watcherEvery; addDamp(state, chair); }
    if (watcherBeaten(state)) {
      events.push({ type: "sick", what: "watcher", born: false, x: watcher.x, z: watcher.z });
      state.watcher = null;
    }
  }
  const fever = state.fever;
  if (fever) {
    creep(fever, chair, SICKNESS.feverSpeed * pace);
    if (state.shouting > 0 && distance(fever, chair) < fever.radius) {
      events.push({ type: "sick", what: "fever", born: false, x: fever.x, z: fever.z });
      state.fever = null;
    }
  }
}

/** Clears mist around the chair. Everything goes when no reach is given, as after a barrage. */
export function clearMist(state: RouteState, reach = Infinity): number {
  const gone = [...state.damps, ...state.coughs, ...(state.watcher ? [state.watcher] : []), ...(state.fever ? [state.fever] : [])].filter((entry) => distance(entry, state.chair) < reach);
  for (const entry of gone) state.events.push({ type: "sick", what: "damp", born: false, x: entry.x, z: entry.z });
  state.damps = state.damps.filter((entry) => !gone.includes(entry));
  state.coughs = state.coughs.filter((entry) => !gone.includes(entry));
  if (state.watcher && gone.includes(state.watcher)) state.watcher = null;
  if (state.fever && gone.includes(state.fever)) state.fever = null;
  return gone.length;
}
