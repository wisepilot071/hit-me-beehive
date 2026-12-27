import { describe, expect, it } from "vitest";
import { TOWERS } from "../../src/data/town";
import { distance } from "../../src/rules/geometry";
import { buildTown } from "../../src/rules/townMap";
import { playNight } from "./pilot";

describe("a whole night", () => {
  it.each([[0.35, 3], [0.6, 5], [0.85, 7]])("can be finished with skill %f", (skill, seed) => {
    let inside = 0;
    const { night, seconds, tries } = playNight(seed, skill, ({ runners, map }) => {
      for (const runner of runners) for (const house of map.houses) if (Math.abs(runner.x - house.x) < house.halfX - 0.02 && Math.abs(runner.z - house.z) < house.halfZ - 0.02) inside += 1;
    });
    console.log(skill, night.phase, `${(seconds / 60).toFixed(1)} min`, "tries", tries.join(" "), "at", night.player.hitsAt.join(" "), "need", TOWERS.map((t) => t.need).join(" "), "votes", night.ranking(true).map((r) => `${r.name} ${night.votes(r)}(${r.hits})`).join(", "), "light", Math.round(night.player.light), night.projects.length, JSON.stringify(night.player.grades));
    expect(inside).toBe(0);
    expect(night.phase).toBe("crowned");
  });
  it("every place can be reached without a wall in the way", () => {
    const map = buildTown();
    for (const joint of map.joints) { const spot = { x: joint.x, z: joint.z }; expect(map.free(spot, 0.6), `${joint.x} ${joint.z}`).toBe(false); }
    for (const plaza of map.plazas) expect(distance(map.route(map.spawn, plaza).at(-1)!, plaza)).toBeLessThan(0.1);
  });
});
