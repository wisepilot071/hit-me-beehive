import { describe, expect, test } from "vitest";
import { bank, createPurse, earn, growChain, luckForHit, spill } from "../../src/rules/luck";

describe("luck", () => {
  test("is facing x chain x shout x difficulty", () => {
    expect(luckForHit({ front: true, chain: 1.5, shouting: true, mode: 1.25 })).toBeCloseTo(2 * 1.5 * 2 * 1.25);
    expect(luckForHit({ front: false, chain: 1, shouting: false, mode: 1 })).toBe(1);
    expect(luckForHit({ front: false, chain: 1, shouting: false, mode: 1, cape: true })).toBe(1.5);
  });

  test("the chain grows by a tenth and stops at three", () => {
    let chain = 1;
    for (let beat = 0; beat < 10; beat += 1) chain = growChain(chain);
    expect(chain).toBe(2);
    for (let beat = 0; beat < 50; beat += 1) chain = growChain(chain);
    expect(chain).toBe(3);
  });

  test("only carried luck can spill", () => {
    const purse = createPurse(100);
    earn(purse, 200);
    expect(spill(purse, 0.1)).toBeCloseTo(20);
    expect(purse).toMatchObject({ banked: 100 });
    expect(bank(purse)).toBe(180);
    expect(spill(purse, 0.5)).toBe(0);
    expect(purse.banked).toBe(280);
  });
});
