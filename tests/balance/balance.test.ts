import { describe, expect, test } from "vitest";
import { familiesOf } from "../../src/data/families";
import { ROUTES, RUN } from "../../src/data/stages";
import { BOTS, runs } from "./bots";

const mean = (list: number[]) => list.reduce((sum, value) => sum + value, 0) / list.length;
const SEEDS = 6;

describe("balance on Bearer", () => {
  const average = BOTS.find((bot) => bot.name === "average")!;
  const reports = Object.fromEntries(RUN.map((stage) => [stage, runs(average, stage, "bearer", SEEDS)]));

  test("the average bot wakes 60% to 80% of all windows", () => {
    const woke = RUN.reduce((sum, stage) => sum + mean(reports[stage]!.map((report) => report.woke.length)), 0);
    expect(woke / 35).toBeGreaterThan(0.6);
    expect(woke / 35).toBeLessThan(0.8);
  });

  test.each(ROUTES)("route %s keeps some windows out of reach", (stage) => {
    const share = mean(reports[stage]!.map((report) => report.woke.length)) / familiesOf(stage).length;
    expect(share).toBeGreaterThan(0.5);
    expect(share).toBeLessThan(0.92);
  });

  test("the first window is always affordable", () => {
    for (const report of reports["temple"]!) expect(report.woke).toEqual(["mei"]);
  });

  test("running through all streets takes 18 to 25 minutes before menus and choices", () => {
    const minutes = RUN.reduce((sum, stage) => sum + mean(reports[stage]!.map((report) => report.seconds)), 0) / 60;
    expect(minutes).toBeGreaterThan(18);
    expect(minutes).toBeLessThan(25);
  });
});
