import { describe, expect, test } from "vitest";
import { FIREBALL } from "../../src/data/patterns";
import { RUN } from "../../src/data/stages";
import { CHAIR } from "../../src/data/tuning";
import { distance } from "../../src/rules/geometry";
import { fireballAt, type Fireball } from "../../src/rules/fireballs";
import { Route } from "../../src/rules/route";
import { REST } from "../../src/rules/state";
import { goalOf } from "../../src/ui/goal";

const STEP = 1 / 60;

/** Puts the chair in front of the first tower of a stage and waits for the fire. */
function underFire(stage: (typeof RUN)[number], seed = 5): Route {
  const route = new Route({ stage, mode: "bearer", seed }), { state } = route, { arena } = state.layout.stations[0]!;
  Object.assign(state.chair, { x: arena.x, z: arena.z });
  for (let time = 0; time < 30 && state.phase !== "barrage"; time += STEP) { route.step(STEP, REST); route.drain(); }
  expect(state.phase).toBe("barrage");
  return route;
}

describe("fireballs", () => {
  test.each(RUN)("can always be reached by a running chair (%s)", (stage) => {
    const route = underFire(stage), { state } = route, seen = new Set<Fireball>(), fastest = CHAIR.speed * CHAIR.underFire;
    while (state.phase === "barrage") {
      route.step(STEP, REST);
      route.drain();
      for (const ball of state.fireballs) {
        if (seen.has(ball)) continue;
        seen.add(ball);
        expect(distance(ball, state.chair)).toBeLessThan(fastest * ball.flight + FIREBALL.reach);
      }
    }
    expect(seen.size).toBeGreaterThan(8);
  });

  test("a catch pays more than a dozen rockets and grows the chain, a miss shortens it", () => {
    const { state } = underFire("A"), route = underFire("A");
    const { chair, purse } = route.state;
    const drop = (x: number, z: number) => { route.state.fireballs = [{ x, z, fromX: x, fromY: 6, fromZ: z - 14, age: 1, flight: 1.001, arc: 2 }]; route.step(STEP, REST); };
    route.state.pool.clear();
    route.state.chain = 1;
    const before = purse.carried;
    drop(chair.x, chair.z);
    expect(purse.carried - before).toBeGreaterThan(12);
    expect(route.state.chain).toBe(1.2);
    drop(chair.x, chair.z + 6);
    expect(route.state.chain).toBe(1);
    expect(state.caught).toBe(0);
  });

  test("fly from the tower to the ring on the ground", () => {
    const ball: Fireball = { x: 2, z: -10, fromX: 0, fromY: 6, fromZ: -25, age: 0, flight: 1.75, arc: 3 };
    expect(fireballAt(ball)).toEqual({ x: 0, y: 6, z: -25 });
    expect(fireballAt({ ...ball, age: 1.75 })).toMatchObject({ x: 2, z: -10 });
  });
});

test("the goal line always knows what comes next", () => {
  const route = new Route({ stage: "temple", mode: "bearer", seed: 2 }), { state } = route;
  expect(goalOf(state)).toBe("first");
  expect(goalOf(underFire("temple").state)).toBe("catch");
  Object.assign(state, { done: 1, banked: false });
  expect(goalOf(state)).toBe("burn");
});
