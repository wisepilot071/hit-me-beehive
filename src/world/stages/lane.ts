import { clutterFree, rows, streetLamp, washing, windowFrames, wires, type HouseLook } from "./parts";
import type { StageBuilder } from "./scenery";

const LOOK: HouseLook = {
  walls: ["#9A8E7C", "#857E72", "#A89880", "#767270", "#94806C"], trim: "#7C7266", roof: "#3C3634", arcade: true, floors: [1, 2], lamp: "#FFC21A",
  shops: ["noodles", "clocks", "tailor", "barber", "tea", "rice", "shoes"], signs: ["shop", "paper", "shop"],
};

/** Red Snow Lane: old shops behind arcades, and red paper that falls like snow. */
export const lane: StageBuilder = (scenery) => {
  const { folder, layout, random, lamps } = scenery, edge = scenery.stage.width / 2 + 0.4, end = layout.end.z - 14;
  scenery.floor = "asphalt";
  scenery.area = { x: 0, z: end / 2 + 8, width: 26, depth: -end + 26 };
  rows(scenery, LOOK, edge, 14, end, [4, 5.6]);
  windowFrames(scenery);
  wires(scenery, edge, 4, end, 9, "#FFC21A", true);
  for (let z = -6; z > end; z -= 18) if (clutterFree(scenery, z)) streetLamp(scenery, (Math.round(z / 18) % 2 ? 1 : -1) * (edge - 0.5), z, "#FFB057");
  for (const z of [-12, -61, -84, -142]) washing(scenery, edge, 7.9, z);
  // A noodle counter with steam pots, a barber pole and a row of stopped clocks.
  for (const [x, z] of [[-1, -20], [1, -92]] as const) folder.at(x * (edge - 0.55), 0, z, { yaw: x < 0 ? Math.PI / 2 : -Math.PI / 2 }, () => {
    folder.box(0, 0, 0, 3, 0.95, 0.7, "#6A3A24", { crook: 0.03 }); folder.box(0, 0.95, 0.05, 3.2, 0.08, 0.9, "#A87A4A", { crook: 0.02 });
    for (const pot of [-0.9, 0, 0.9]) { folder.post(pot, 1.03, -0.05, 0.24, 0.3, 9, "#8E9296"); folder.post(pot, 1.33, -0.05, 0.25, 0.05, 9, "#5E6266"); }
    folder.box(0, 2.5, 0.35, 3.4, 0.05, 1.3, "#A8281C", { pitch: 0.28, crook: 0.04, parts: 3 });
  });
  for (const z of [-34, -112, -167]) folder.at(edge - 0.32, 1.2, z, {}, () => { for (let band = 0; band < 7; band += 1) folder.post(0, band * 0.17, 0, 0.13, 0.17, 9, band % 3 === 0 ? "#C4281C" : band % 3 === 1 ? "#E6D9BC" : "#2F5DA8", { glow: 0.35 }); });
  for (let index = 0; index < 5; index += 1) folder.at(-(edge - 0.12), 1.7 + (index % 2) * 0.55, -50 - index * 0.75, { yaw: Math.PI / 2 }, () => { folder.post(0, 0, 0, 0.24, 0.08, 12, "#5A3420", { pitch: Math.PI / 2 }); folder.post(0, 0, 0.03, 0.2, 0.07, 12, "#E6D9BC", { pitch: Math.PI / 2, glow: 0.12 }); folder.box(0.03, 0, 0.12, 0.02, 0.13, 0.01, "#1A1512", { roll: index }); });
  for (const { arena, towers } of layout.stations) {
    if (towers[0]!.kind === "shelf") {
      for (let along = -8; along <= 8; along += 4) lamps.push({ x: towers[0]!.x + 0.7, y: 6.6, z: arena.z + along, color: "#FFC21A", kind: "lantern", power: 1.2, size: 1.3 });
      for (const z of [arena.z + 9.4, arena.z - 9.4]) scenery.lineUp(-(edge + 0.6), z, z - 1.2, 0, 1.6, 5);
      scenery.lineUp(edge + 1.2, arena.z + 9, arena.z - 9, 0, 1.9, 4); continue; }
    for (const side of [-1, 1]) scenery.lineUp(side * (edge - 0.15), arena.z + 10, arena.z - 7, 0, 1.7, 2);
  }
  for (let index = 0; index < 40; index += 1) { const side = random.chance(0.5) ? 1 : -1, z = random.range(end + 16, 0); if (scenery.free(side, z, 3)) scenery.crowd.push({ x: side * (edge - 0.1), y: 0, z, yaw: side < 0 ? Math.PI / 2 : -Math.PI / 2 }); }
};
