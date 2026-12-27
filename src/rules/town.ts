import type { StageDef } from "../data/stages";
import { STREET } from "../data/tuning";
import type { Random } from "../core/random";
import { emptyPole, fillPole } from "./damage";
import { openEnvelope } from "./economy";
import { distance, type Spot } from "./geometry";
import { applyEnvelope } from "./giftbox";
import { trackPoint, type Layout } from "./layout";
import { bank, earn } from "./luck";
import type { Clutter, RouteState } from "./state";

/** Squares of gold paper that show a good line through each calm street. */
export function layScraps(stage: StageDef, layout: Layout, random: Random): (Spot & { taken: boolean })[] {
  const scraps: (Spot & { taken: boolean })[] = [];
  layout.stations.forEach((station, index) => {
    const bend = random.range(0, 6);
    for (let count = 0; count < 9; count += 1) {
      const share = count / 9;
      if (stage.kind === "field") {
        const at = trackPoint(16 + index * 24 - 4 - share * 9);
        if (index < 5) scraps.push({ x: at.x, z: at.z, taken: false });
        continue;
      }
      const from = index === 0 ? layout.spawn.z - 5 : layout.stations[index - 1]!.slots.at(-1)!.z - 2, to = station.arena.z + station.arena.halfF + 1.5;
      if (from - to < 3 && stage.kind === "street") continue;
      const wide = Math.max(0, layout.halfWidth - 1.6) * (stage.kind === "yard" ? 0.15 : 1);
      scraps.push({ x: Math.sin(bend + share * 5) * wide, z: from + (to - from) * share, taken: false });
    }
  });
  return scraps;
}

const REACH: Record<Clutter["what"], number> = { scooter: 1.15, stools: 0.95, cone: 0.7, crates: 1.05, barrel: 0.8 };

/** Scooters, stools and crates slow the chair. They never stand in an arena or in front of a window. */
export function layClutter(stage: StageDef, layout: Layout, random: Random): Clutter[] {
  const clutter: Clutter[] = [], kinds = Object.keys(REACH) as Clutter["what"][];
  if (stage.kind === "yard") return clutter;
  layout.stations.forEach((station, index) => {
    const amount = stage.width < 5 ? 2 : 4;
    for (let count = 0; count < amount; count += 1) {
      const what = random.pick(kinds), yaw = random.range(0, 6.3);
      if (stage.kind === "field") {
        const at = trackPoint(16 + index * 24 - 6 - count * 2.2);
        if (index < 5 && count < 2) clutter.push({ x: at.x * (count ? 1.16 : 0.86), z: at.z * (count ? 1.16 : 0.86), what: "barrel", yaw, reach: REACH.barrel });
        continue;
      }
      const from = index === 0 ? -6 : layout.stations[index - 1]!.slots.at(-1)!.z - 3, to = station.arena.z + station.arena.halfF + 3;
      if (from - to < 2) continue;
      const side = count % 2 === 0 ? 1 : -1;
      clutter.push({ x: side * random.range(0.25, 0.82) * layout.halfWidth, z: random.range(to, from), what, yaw, reach: Math.min(REACH[what], layout.halfWidth * 0.42) });
    }
  });
  return clutter;
}

/** The town cat hides once in every stage. */
export function hideCat(stage: StageDef, layout: Layout, random: Random): Spot {
  if (stage.kind === "yard") return { x: 9.6, z: -12 };
  if (stage.kind === "field") return { x: -22.5, z: 14 };
  const station = layout.stations[1 + random.int(layout.stations.length - 1)]!, side = random.chance(0.5) ? 1 : -1;
  return { x: side * (layout.halfWidth - 0.2), z: station.volunteer.z - random.range(1, 3) };
}

/** Crazy mode has a paper-money fire only after every second barrage, and always after the last one. */
export const hasFire = (state: RouteState, station: number): boolean =>
  (station + 1) % state.mode.bankEvery === 0 || station === state.layout.stations.length - 1;

/** The two or three families whose windows wait after a barrage. Families nobody has met yet come first. */
export function familiesAt(state: RouteState, met: ReadonlyMap<string, number>, station: number): { id: string; price: number }[] {
  const amount = station === 0 ? 2 : 3, slots = state.layout.stations[station]?.slots.length ?? 0;
  return [...state.dark].sort((a, b) => (met.get(a.id) ?? 0) - (met.get(b.id) ?? 0)).slice(0, Math.min(amount, slots));
}

export function openWindows(state: RouteState, met: Map<string, number>): void {
  const next = familiesAt(state, met, state.station);
  state.open = next.map((family, slot) => ({ family: family.id, price: family.price, slot, lit: false }));
  for (const family of next) met.set(family.id, (met.get(family.id) ?? 0) + 1);
}

function stepDwell(state: RouteState, at: string, seconds: number, dt: number): boolean {
  if (state.dwellAt !== at) { state.dwellAt = at; state.dwell = 0; }
  if (state.dwell < 0) return false;
  state.dwell += dt;
  if (state.dwell < seconds) return false;
  state.dwell = -1;
  return true;
}

function burnMoney(state: RouteState): void {
  state.banked = true;
  state.events.push({ type: "bank", amount: bank(state.purse) });
  state.stuck = 0;
}

/** Opens one envelope, or offers two when the Paper Boat is aboard. */
export function drawEnvelope(state: RouteState, last: RouteStateEnvelope): RouteStateEnvelope {
  const { random, body } = state;
  const needs = {
    burning: body.coats.some((coat) => coat.burning > 0), worn: body.coats.some((coat) => coat.up && coat.step > 0), visor: body.visorStep > 0,
    catFound: state.cat.found, keepsakes: last.keepsakes, last: last.last,
  };
  const first = openEnvelope(random, needs);
  if (!last.pair) { applyEnvelope(state, first); return { ...last, last: first, choice: null }; }
  return { ...last, last: first, choice: [first, openEnvelope(random, { ...needs, last: first })] };
}

export interface RouteStateEnvelope {
  last: Parameters<typeof openEnvelope>[1]["last"];
  keepsakes: boolean;
  /** Two envelopes to pick from. */
  pair: boolean;
  choice: [NonNullable<Parameters<typeof openEnvelope>[1]["last"]>, NonNullable<Parameters<typeof openEnvelope>[1]["last"]>] | null;
}

/** Everything in a calm street: gold paper, the cat, volunteers, the fire and the windows. Returns true when the fire took the luck. */
export function stepTown(state: RouteState, dt: number): boolean {
  const { chair, layout, events, purse } = state;
  for (const scrap of state.scraps) {
    if (scrap.taken || distance(scrap, chair) > STREET.scrapReach) continue;
    scrap.taken = true;
    earn(purse, STREET.scrapLuck * state.mode.luck);
    events.push({ type: "scrap" });
  }
  if (!state.cat.found && distance(state.cat, chair) < STREET.catReach) {
    state.cat.found = true;
    events.push({ type: "cat", x: state.cat.x, z: state.cat.z });
  }
  const free = emptyPole(state.body), next = layout.stations[state.done];
  state.volunteer = free >= 0 && next ? next.volunteer : null;
  if (state.volunteer && state.courting >= STREET.volunteerBeats) {
    fillPole(state.body, free);
    state.courting = 0;
    events.push({ type: "volunteer" });
  }
  const last = layout.stations[state.done - 1];
  if (!last) return false;
  if (!state.banked && distance(last.fire, chair) < STREET.bankReach) {
    if (!stepDwell(state, "fire", STREET.bankTime, dt)) return false;
    burnMoney(state);
    return true;
  }
  const at = state.open.find((entry) => !entry.lit && distance(last.slots[entry.slot]!, chair) < STREET.windowReach);
  if (!at) { state.dwellAt = ""; state.dwell = 0; return false; }
  if (!stepDwell(state, at.family, STREET.windowTime, dt)) return false;
  // Nobody can fail the first window or their own home.
  const price = state.stage.kind === "street" ? at.price : Math.min(at.price, purse.banked);
  if (purse.banked < price) { events.push({ type: "tooPoor" }); return false; }
  purse.banked -= price;
  at.lit = true;
  state.dark = state.dark.filter((family) => family.id !== at.family);
  state.woke.push(at.family);
  events.push({ type: "window", family: at.family, price });
  return false;
}
