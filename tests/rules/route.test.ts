import { describe, expect, test } from "vitest";
import { createRandom } from "../../src/core/random";
import { ENVELOPES, GIFTS, type GiftId } from "../../src/data/gifts";
import { FAMILIES } from "../../src/data/families";
import { FORTUNES } from "../../src/data/gifts";
import { RUN, STAGES } from "../../src/data/stages";
import { endingFor, offerGifts, openEnvelope, priceOf } from "../../src/rules/economy";
import { createLayout } from "../../src/rules/layout";
import { Route } from "../../src/rules/route";
import { REST, type RouteEvent } from "../../src/rules/state";
import { BOTS, play } from "../balance/bots";

const STEP = 1 / 60;

function until(route: Route, done: () => boolean, command = REST, limit = 120): RouteEvent[] {
  const seen: RouteEvent[] = [];
  for (let time = 0; time < limit && !done(); time += STEP) { route.step(STEP, command); seen.push(...route.drain()); }
  return seen;
}

describe("the plan of the game", () => {
  test("has 28 barrages and 35 windows", () => {
    expect(RUN.reduce((sum, id) => sum + STAGES[id].barrages.length, 0)).toBe(28);
    expect(FAMILIES).toHaveLength(35);
    expect(new Set(FAMILIES.map((family) => family.id)).size).toBe(35);
    expect(RUN.map((id) => FAMILIES.filter((family) => family.stage === id).length)).toEqual([1, 5, 6, 7, 7, 8, 1]);
  });

  test("every arena, fire and window can be reached", () => {
    for (const id of RUN) {
      const layout = createLayout(STAGES[id]);
      layout.stations.forEach((station, index) => {
        if (station.arena.kind !== "ring") expect(layout.inside(station.arena.x, station.arena.z, index), `${id} arena ${index}`).toBe(true);
        expect(layout.inside(station.fire.x, station.fire.z, index + 1), `${id} fire ${index}`).toBe(true);
        for (const slot of station.slots) expect(layout.inside(slot.x, slot.z, index + 1), `${id} window ${index}`).toBe(true);
      });
    }
  });

  test("a street stays closed until its tower is empty", () => {
    const layout = createLayout(STAGES.A), past = layout.stations[0]!.towers[0]!.z - 2;
    expect(layout.inside(0, past, 0)).toBe(false);
    expect(layout.inside(0, past, 1)).toBe(true);
  });

  test("endings follow the number of windows", () => {
    expect([0, 11, 12, 34, 35].map((count) => endingFor(count))).toEqual(["few", "few", "many", "many", "all"]);
  });

  test("window prices add up to the cost of the route", () => {
    const sum = FAMILIES.filter((family) => family.stage === "A").reduce((total, family) => total + priceOf(family.id), 0);
    expect(Math.abs(sum - STAGES.A.cost)).toBeLessThan(20);
  });
});

describe("one barrage", () => {
  const start = () => {
    const route = new Route({ stage: "temple", mode: "bearer", seed: 5 });
    return { route, before: until(route, () => route.state.phase === "barrage", { ...REST, y: 1 }) };
  };

  test("goes fuse, silence, barrage, cheer", () => {
    const { route, before } = start(), after = until(route, () => route.state.phase === "walk");
    const phases = [...before, ...after].flatMap((event) => (event.type === "phase" ? [event.phase] : []));
    expect(phases).toEqual(["fuse", "silence", "barrage", "cheer", "walk"]);
    expect(route.state.hits).toBeGreaterThan(25);
  });

  test("is the same for the same seed", () => {
    const tell = () => { const { route } = start(); until(route, () => route.state.phase === "walk"); return [route.state.hits, route.state.purse.earned]; };
    expect(tell()).toEqual(tell());
  });

  test("off-beat bounces reset the chain, bounces in the silence do not count", () => {
    const { route } = start(), { state } = route;
    state.chain = 2;
    until(route, () => state.clock.offset > 0.25 && state.barrage!.part === "waveOne");
    route.step(STEP, { ...REST, bounce: true });
    expect(state.chain).toBe(1);
  });

  test("a third fall ends the attempt and keeps the fire's luck", () => {
    const { route } = start();
    for (let fall = 0; fall < 3; fall += 1) {
      until(route, () => route.state.phase === "barrage");
      for (const coat of route.state.body.coats) coat.up = false;
      route.step(STEP, REST);
    }
    expect(route.state.phase).toBe("over");
    expect(route.checkpoint).toEqual({ done: 0, banked: 0 });
  });

  test.each(FORTUNES)("runs with the fortune %s", (fortune) => {
    const report = play(BOTS[1]!, { stage: "A", mode: "pilgrim", seed: 77, fortune });
    expect(report.finished).toBe(true);
    if (fortune === "fallLeft" || fortune === "fallRight") expect(report.events.has("board")).toBe(true);
    if (fortune === "blueSmoke") expect(report.events.has("dud")).toBe(true);
  });
});

describe("gifts and envelopes", () => {
  test("the cloth always shows three gifts and never two press gifts", () => {
    const ids = Object.keys(GIFTS) as GiftId[], random = createRandom(3);
    for (let round = 0; round < 400; round += 1) {
      const owned = ids.filter(() => random.chance(round % 10 / 9)).sort(() => random.next() - 0.5);
      for (const stage of ["A", "B", "C", "D", "E", "finale"] as const) {
        const offer = offerGifts(stage, owned, owned.slice(0, 2), random);
        expect(offer).toHaveLength(3);
        expect(new Set(offer.map((entry) => entry.id)).size).toBe(3);
        expect(offer.filter((entry) => GIFTS[entry.id].use === "press").length).toBeLessThanOrEqual(1);
        expect(offer.filter((entry) => entry.suits)).toHaveLength(1);
      }
    }
  });

  test("envelopes are never idle and never the same twice in a row", () => {
    expect(ENVELOPES.reduce((sum, entry) => sum + entry.share, 0)).toBe(100);
    const random = createRandom(9);
    let last: ReturnType<typeof openEnvelope> | null = null;
    for (let round = 0; round < 2000; round += 1) {
      const found = openEnvelope(random, { last, burning: false, worn: false, visor: false, catFound: true, keepsakes: false });
      expect(["luck", "voice", "feet"]).toContain(found);
      expect(found).not.toBe(last);
      last = found;
    }
  });
});

test("a chair outside the street can always walk back in", () => {
  const route = new Route({ stage: "D", mode: "bearer", seed: 1 }), { chair } = route.state;
  chair.z = 6;
  until(route, () => chair.z < 2, { ...REST, y: 1 }, 10);
  expect(chair.z).toBeLessThan(2);
});
