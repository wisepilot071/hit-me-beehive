import { createRandom } from "../../src/core/random";
import type { ModeId } from "../../src/data/difficulty";
import type { GiftId } from "../../src/data/gifts";
import type { StageId } from "../../src/data/stages";
import { forward, right, type Spot } from "../../src/rules/geometry";
import { objective } from "../../src/rules/chair";
import { Route, type RouteOptions } from "../../src/rules/route";
import { BEAT_LAG } from "../../src/data/tuning";
import { REST, type Command, type RouteEvent } from "../../src/rules/state";

/** How a kind of player behaves. Three bots stand in for careful, average and reckless people. */
export interface Habits {
  name: "careful" | "average" | "reckless";
  /** Typical timing error of a bounce, in seconds. */
  timing: number;
  /** Share of beats the bot bounces on. */
  bounces: number;
  /** Share of fireballs it runs for, and how late it reacts in seconds. */
  chase: number;
  delay: number;
  /** Turns its backs once the visor is this bad. */
  turnAt: number;
  shouts: number;
}

export const BOTS: Habits[] = [
  { name: "careful", timing: 0.05, bounces: 0.9, chase: 0.62, delay: 0.5, turnAt: 1, shouts: 0 },
  { name: "average", timing: 0.072, bounces: 0.75, chase: 0.78, delay: 0.4, turnAt: 2, shouts: 1 },
  { name: "reckless", timing: 0.09, bounces: 0.55, chase: 0.92, delay: 0.3, turnAt: 9, shouts: 3 },
];

export interface Report { stage: StageId; bot: string; finished: boolean; tries: number; seconds: number; woke: string[]; hits: number; earned: number; chain: number; falls: number; caught: number; events: Set<string> }

const STEP = 1 / 60;

export function play(bot: Habits, options: RouteOptions, tries = 6): Report {
  const report: Report = { stage: options.stage, bot: bot.name, finished: false, tries: 0, seconds: 0, woke: [], hits: 0, earned: 0, chain: 1, falls: 0, caught: 0, events: new Set() };
  let from = options.from, lit = [...(options.lit ?? [])];
  while (report.tries < tries && !report.finished) {
    report.tries += 1;
    const route = new Route({ ...options, seed: options.seed + report.tries * 101, lit, ...(from ? { from } : {}) });
    drive(bot, route, report);
    from = route.checkpoint;
    lit = [...lit, ...route.state.woke];
    report.woke.push(...route.state.woke);
  }
  return report;
}

function drive(bot: Habits, route: Route, report: Report): void {
  const { state } = route, random = createRandom(route.options.seed + 7), refused = new Set<string>();
  const skipped = new WeakMap<object, boolean>();
  let press = -1, planned = -1, now = 0;
  while (state.phase !== "done" && state.phase !== "over" && now < 1500) {
    now += STEP;
    const command: Command = { ...REST }, { chair, clock } = state;
    const fire = state.phase === "barrage";
    if (clock.nearest !== planned && clock.offset > -0.22) {
      planned = clock.nearest;
      if (random.chance(bot.bounces) && (fire || state.volunteer || state.coughs.length > 0)) press = now - clock.offset + BEAT_LAG + random.bell() * bot.timing;
    }
    if (press > 0 && now >= press) { command.bounce = true; press = -1; }
    let goal: Spot = objective(state);
    if (fire || state.phase === "silence") {
      // It runs for the next fireball it has noticed, and stays where it is when there is none.
      for (const ball of state.fireballs) if (!skipped.has(ball)) skipped.set(ball, !random.chance(bot.chase));
      const next = state.fireballs.filter((ball) => ball.age > bot.delay && !skipped.get(ball)).sort((a, b) => a.flight - a.age - (b.flight - b.age))[0];
      goal = next ?? (state.layout.stations[state.station]!.arena.kind === "ring" && state.barrage?.warning[0] ? state.barrage.warning[0] : { x: chair.x, z: chair.z });
      command.turn = state.body.visorStep >= bot.turnAt;
      command.shout = fire && state.shoutsLeft > 3 - bot.shouts && state.barrage!.part === "climax";
      command.gift = state.body.coats.some((coat) => coat.burning > 2);
    } else if (state.volunteer && state.phase === "walk" && state.banked) {
      goal = state.volunteer;
    } else if (state.banked && state.phase === "walk") {
      const last = state.layout.stations[state.done - 1];
      const window = state.open.find((entry) => !entry.lit && !refused.has(entry.family) && (entry.price <= state.purse.banked || state.stage.kind !== "street"));
      if (last && window) goal = last.slots[window.slot]!;
    }
    const dx = goal.x - chair.x, dz = goal.z - chair.z, far = Math.hypot(dx, dz), r = right(chair.yaw), f = forward(chair.yaw), push = Math.min(1, far * 1.6);
    if (far > 0.12) { command.x = ((dx * r.x + dz * r.z) / far) * push; command.y = ((dx * f.x + dz * f.z) / far) * push; }
    route.step(STEP, command);
    if (route.envelopes) route.pickEnvelope(0);
    for (const event of route.drain()) note(event, state.open.find((entry) => entry.family === state.dwellAt)?.family, refused, report);
  }
  report.seconds += now;
  report.hits += state.hits;
  report.earned += state.purse.earned;
  report.falls += state.falls;
  report.caught += state.caught;
  report.chain = Math.max(report.chain, state.bestChain);
  report.finished = state.phase === "done";
}

function note(event: RouteEvent, at: string | undefined, refused: Set<string>, report: Report): void {
  report.events.add(event.type);
  if (event.type === "tooPoor" && at) refused.add(at);
}

/** The gifts a first run has by the time it reaches each stage. */
export const FIRST_GIFTS: Record<string, { id: GiftId; lent: boolean }[]> = {
  A: [{ id: "drum", lent: true }, { id: "coat", lent: true }],
  B: [{ id: "coat", lent: false }, { id: "towel", lent: false }],
  C: [{ id: "cape", lent: false }, { id: "coat", lent: false }],
  D: [{ id: "drum", lent: false }, { id: "coat", lent: false }],
  E: [{ id: "fuse", lent: false }, { id: "drum", lent: false }],
  finale: [{ id: "belt", lent: false }, { id: "coat", lent: false }],
};

export function runs(bot: Habits, stage: StageId, mode: ModeId, seeds: number): Report[] {
  return Array.from({ length: seeds }, (_, index) => play(bot, { stage, mode, seed: 1000 + index * 977, gifts: FIRST_GIFTS[stage] ?? [], helps: 5 }));
}
