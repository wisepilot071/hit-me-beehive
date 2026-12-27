import { isPair, type RouteState } from "../rules/state";
import { STREET } from "../data/tuning";
import { DECAL, type Decals } from "./decals";

/** Marks on the ground that tell where to stand and where not to. */
export function markGround(state: RouteState, decals: Decals): void {
  const { barrage, phase, layout } = state;
  for (const damp of state.damps) decals.add(DECAL.damp, damp.x, damp.z, damp.radius * 1.25, damp.radius * 1.25, 1);
  if (barrage && phase === "barrage") {
    for (const { pattern, x, z, spread } of barrage.warning.slice(0, 4)) {
      const size = spread * 1.55 + 0.35;
      if (pattern !== "belt") decals.add(pattern === "rain" ? DECAL.shadow : DECAL.focus, x, z, size, size, pattern === "storm" ? 0.55 : 0.85);
    }
    const tide = isPair(state, "boat", "drum"), size = tide ? 2.4 : 1.5;
    if (barrage.goldTarget) decals.add(DECAL.gold, barrage.goldTarget.x, barrage.goldTarget.z, size, size, tide ? 1 : 0.45);
  }
  if (phase !== "walk") return;
  const last = layout.stations[state.done - 1], next = layout.stations[state.done], filled = (goal: string, time: number) => (state.dwellAt === goal && state.dwell > 0 ? state.dwell / time : 0);
  if (last && !state.banked) decals.add(DECAL.ring, last.fire.x, last.fire.z, 2.3, 2.3, 0.9, filled("fire", STREET.bankTime));
  for (const window of state.open) {
    const slot = last?.slots[window.slot];
    if (slot && !window.lit) decals.add(DECAL.ring, slot.x, slot.z, 1.3, 1.3, 0.85, filled(window.family, STREET.windowTime));
  }
  if (state.volunteer) decals.add(DECAL.ring, state.volunteer.x, state.volunteer.z, 1.6, 1.6, 0.8, state.courting / STREET.volunteerBeats);
  if (next && state.stage.kind !== "street") decals.add(DECAL.ring, next.arena.x, next.arena.z, 2.2, 2.2, 0.8);
  if (!next && state.stage.kind === "yard") decals.add(DECAL.ring, layout.end.x, layout.end.z, 1.8, 1.8, 0.8);
}
