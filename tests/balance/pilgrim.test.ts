import { expect, test } from "vitest";
import { RUN } from "../../src/data/stages";
import { BOTS, runs } from "./bots";

const mean = (list: number[]) => list.reduce((sum, value) => sum + value, 0) / list.length;

test("first-time players on Pilgrim do not fall behind", () => {
  const average = BOTS.find((bot) => bot.name === "average")!;
  const woke = RUN.reduce((sum, stage) => sum + mean(runs(average, stage, "pilgrim", 3).map((report) => report.woke.length)), 0);
  expect(woke / 35).toBeGreaterThan(0.58);
  expect(woke / 35).toBeLessThan(0.85);
});
