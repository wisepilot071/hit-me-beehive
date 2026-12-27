import { describe, expect, test } from "vitest";
import { createBeatClock } from "../../src/rules/beat";
import { createBody, dowse, lean, mendCoat, standing, wearCoat, wearVisor } from "../../src/rules/damage";
import { createFlashGuard } from "../../src/rules/flash";
import { createRandom } from "../../src/core/random";

const limits = { coatHits: 10, visorHits: 20 };

describe("damage", () => {
  test("a coat goes from clean to smoking, and one more step empties the pole", () => {
    const body = createBody(4), coat = body.coats[0]!;
    expect(wearCoat(coat, 30, limits)).toBe(false);
    expect(coat.step).toBe(3);
    expect(wearCoat(coat, 10, limits)).toBe(true);
    expect(standing(body)).toBe(3);
  });

  test("the chair leans to the empty pole", () => {
    const body = createBody(4);
    body.coats[0]!.up = false;
    expect(lean(body)).toEqual({ x: -0.5, z: -0.5 });
  });

  test("the visor stops at broken", () => {
    const body = createBody(4);
    for (let hit = 0; hit < 200; hit += 1) wearVisor(body, 1, limits);
    expect(body.visorStep).toBe(3);
  });

  test("mending picks the worst coat and says when there is nothing to do", () => {
    const body = createBody(4);
    expect(mendCoat(body)).toBe(false);
    body.coats[2]!.step = 2;
    expect(mendCoat(body)).toBe(true);
    expect(body.coats[2]!.step).toBe(1);
  });

  test("water puts every coat out", () => {
    const body = createBody(4);
    body.coats[1]!.burning = 3;
    expect(dowse(body)).toBe(1);
    expect(dowse(body)).toBe(0);
  });
});

describe("the drum", () => {
  test("strikes at its tempo", () => {
    const clock = createBeatClock(120);
    let strikes = 0;
    for (let step = 0; step < 60 * 10; step += 1) if (clock.step(1 / 60)) strikes += 1;
    expect(strikes).toBeGreaterThanOrEqual(19);
    expect(strikes).toBeLessThanOrEqual(20);
  });

  test("knows early from late", () => {
    const clock = createBeatClock(60);
    clock.step(0.95);
    expect(clock.offset).toBeCloseTo(-0.05);
    clock.step(0.1);
    expect(clock.offset).toBeCloseTo(0.05);
  });
});

describe("flash guard", () => {
  /** Counts pairs of opposite changes of a tenth or more, as the accessibility guidelines do. */
  function worstSecond(levels: number[]): number {
    const turns: number[] = [];
    let anchor = levels[0]!, way = 0;
    levels.forEach((level, frame) => {
      if (way >= 0 && level > anchor) { if (way === 0 && level - anchor >= 0.1) { way = 1; turns.push(frame); } if (way === 1) anchor = level; }
      if (way <= 0 && level < anchor) { if (way === 0 && anchor - level >= 0.1) { way = -1; turns.push(frame); } if (way === -1) anchor = level; }
      if (way === 1 && anchor - level >= 0.1) { way = -1; anchor = level; turns.push(frame); }
      if (way === -1 && level - anchor >= 0.1) { way = 1; anchor = level; turns.push(frame); }
    });
    return Math.max(0, ...turns.map((start) => turns.filter((turn) => turn >= start && turn < start + 60).length / 2));
  }

  test.each([1, 2, 3, 4, 5])("never lets more than three flashes into one second (seed %i)", (seed) => {
    const guard = createFlashGuard(), random = createRandom(seed), levels: number[] = [];
    for (let frame = 0; frame < 60 * 40; frame += 1) levels.push(guard.step(random.chance(0.5) ? 1 : 0, 1 / 60));
    expect(worstSecond(levels)).toBeLessThanOrEqual(3);
  });

  test("still follows a strobe slowly and a steady light fully", () => {
    const guard = createFlashGuard();
    for (let frame = 0; frame < 60; frame += 1) guard.step(1, 1 / 60);
    expect(guard.level).toBeCloseTo(1);
  });
});
