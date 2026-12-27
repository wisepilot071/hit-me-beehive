import { clutterFree, flats, washing, windowFrames, wires, word } from "./parts";
import type { StageBuilder } from "./scenery";

const CONCRETE = ["#55626E", "#4A5866", "#606C74", "#4E5A5E", "#5A6670"];

/** The Gorge: five floors of flats on both sides and only a strip of sky. */
export const gorge: StageBuilder = (scenery) => {
  const { folder, layout, random, lamps, signs } = scenery, edge = scenery.stage.width / 2 + 0.3, end = layout.end.z - 14;
  scenery.floor = "concrete";
  scenery.area = { x: 0, z: end / 2 + 8, width: 14, depth: -end + 26 };
  for (const side of [-1, 1]) for (let z = 12; z > end;) { const width = random.range(6, 9); flats(scenery, side, z - width / 2, width, edge, CONCRETE, 5 + random.int(2)); z -= width + 0.04; }
  windowFrames(scenery);
  wires(scenery, edge, 6, end, 4.5, "#CFE4F2", false);
  for (let z = -3; z > end; z -= 9) { washing(scenery, edge, random.pick([6.4, 9.2, 7.6]), z); washing(scenery, edge, random.pick([10.8, 12.4]), z - 4); }
  for (let z = -4; z > end; z -= 8) {
    const side = Math.round(z / 8) % 2 ? 1 : -1;
    folder.box(side * (edge - 0.14), 3.4, z, 0.3, 0.12, 1.3, "#2A3036"); lamps.push({ x: side * (edge - 0.3), y: 3.34, z, color: "#CFE4F2", kind: "tube", power: 1, size: 1 });
    if (clutterFree(scenery, z)) { folder.post(-side * (edge - 0.35), 0, z - 2, 0.19, 0.34, 8, random.pick(["#2F6A8A", "#A83A2A", "#4A7A4A"]), { taper: 1.25 }); }
    if (z % 24 > -9) signs.hang(word(random.pick(["rest", "radio", "water", "rice"])), "tall", side * (edge - 0.42), 5.6, z - 3.4, 0, 0.6);
  }
  for (const { arena, towers } of layout.stations) for (const side of [-1, 1]) scenery.lineUp(side * (edge - 0.28), arena.z + 7, Math.min(...towers.map((spot) => spot.z)) + 1.5, 0, 1.6, 1);
};
