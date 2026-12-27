import { describe, expect, test } from "vitest";
import { createRandom } from "../../src/core/random";
import type { GiftId } from "../../src/data/gifts";
import { offerGifts } from "../../src/rules/economy";
import { applyEnvelope, meiGift, stepSparePole } from "../../src/rules/giftbox";
import { Route, type RouteOptions } from "../../src/rules/route";
import { REST, type Command } from "../../src/rules/state";

const STEP = 1 / 60;
const start = (options: Partial<RouteOptions> = {}) => new Route({ stage: "A", mode: "bearer", seed: 5, ...options });

function run(route: Route, seconds: number, command: Command = REST): void {
  for (let time = 0; time < seconds; time += STEP) { route.step(STEP, command); route.drain(); }
}

describe("a new try from the last fire", () => {
  /** Stands beside the first fire with some luck in the cage. */
  function atFire(): Route {
    const route = start({ from: { done: 1, banked: 0 } }), { state } = route;
    state.banked = false;
    state.purse.carried = 3000;
    state.hits = 120;
    state.bestChain = 2.4;
    run(route, 1.5);
    return route;
  }

  test("keeps the rockets and the chain of the barrages already done", () => {
    const { checkpoint } = atFire();
    expect(checkpoint).toMatchObject({ done: 1, banked: 3000, hits: 120, chain: 2.4 });
    expect(start({ from: checkpoint }).state).toMatchObject({ hits: 120, bestChain: 2.4 });
  });

  test("does not give spent luck back", () => {
    const route = atFire(), { state } = route, window = state.open[0]!, slot = state.layout.stations[0]!.slots[window.slot]!;
    Object.assign(state.chair, { x: slot.x, z: slot.z });
    run(route, 1.2);
    expect(state.woke).toEqual([window.family]);
    expect(route.checkpoint.banked).toBe(3000 - window.price);
  });

  test("finds the windows beside the fire again", () => {
    expect(start({ from: { done: 1, banked: 500 } }).state.open.length).toBeGreaterThanOrEqual(2);
  });
});

describe("gifts", () => {
  test("a gift the player owns is never offered as a loan", () => {
    const owned: GiftId[] = ["towel", "coat", "cape"], random = createRandom(4);
    for (let round = 0; round < 300; round += 1) for (const offer of offerGifts("C", owned, [], random)) expect(offer.lent && owned.includes(offer.id)).toBe(false);
  });

  test("Auntie Mei offers something that is not aboard", () => {
    const { state } = start({ gifts: [{ id: "coat", lent: false }, { id: "sausage", lent: false }] });
    expect(meiGift(state)).toBe("drum");
    expect(meiGift(start().state)).toBe("towel");
  });

  test("the spare pole waits until a bearer is lost, also on Crazy", () => {
    const { state } = start({ mode: "crazy", gifts: [{ id: "pole", lent: false }] });
    stepSparePole(state);
    expect(state.sparePole).toBe(true);
    state.lost = true;
    stepSparePole(state);
    expect(state.sparePole).toBe(false);
  });
});

test("two golden rockets bring two envelopes, one after the other", () => {
  const route = start({ from: { done: 1, banked: 0 } }), { state } = route;
  state.banked = false;
  state.golden = 2;
  let envelopes = 0;
  for (let time = 0; time < 6; time += STEP) { route.step(STEP, REST); envelopes += route.drain().filter((event) => event.type === "envelope").length; }
  expect(envelopes).toBe(2);
});

test("in the endless night an envelope of luck counts as rockets", () => {
  const { state } = start({ stage: "night" }), before = state.hits;
  applyEnvelope(state, "luck");
  expect(state.hits).toBe(before + 20);
  expect(state.cat.found).toBe(true);
});

test("automatic bounce can be switched on in the middle of a route", () => {
  const route = start();
  let bounces = 0;
  const count = () => { for (let time = 0; time < 4; time += STEP) { route.step(STEP, REST); bounces += route.drain().filter((event) => event.type === "bounce").length; } };
  count();
  expect(bounces).toBe(0);
  route.rhythm = true;
  count();
  expect(bounces).toBeGreaterThan(3);
});
