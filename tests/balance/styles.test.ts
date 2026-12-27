import { expect, test } from "vitest";
import { RUN } from "../../src/data/stages";
import { BOTS, runs } from "./bots";

test.each(BOTS)("a $name player can finish every stage on Bearer", (bot) => {
  for (const stage of RUN) for (const report of runs(bot, stage, "bearer", 3)) expect(report.finished, `${bot.name} on ${stage}`).toBe(true);
});
