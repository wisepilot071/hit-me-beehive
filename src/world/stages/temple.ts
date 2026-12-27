import { FAMILIES } from "../../data/families";
import { COLOR } from "../../data/palettes";
import { WindowPanes, type PanePlace } from "../windows";
import { windowFrames, word } from "./parts";
import type { StageBuilder } from "./scenery";

/** Where the 35 dark windows stand on the horizon behind the temple. */
export function horizon(): PanePlace[] {
  return FAMILIES.map((_, index) => {
    const angle = -1.15 + (index / (FAMILIES.length - 1)) * 2.3, far = 74 + (index % 3) * 6;
    return { x: Math.sin(angle) * far, y: 9 + ((index * 5) % 7) * 1.75, z: -8 - Math.cos(angle) * far, yaw: -angle, size: 2.1 };
  });
}

/** Temple Yard: a brick courtyard at dusk. The night starts and ends here. */
export const temple: StageBuilder = (scenery) => {
  const { folder, signs, lamps, random } = scenery;
  scenery.floor = "brick";
  scenery.area = { x: 0, z: -4, width: 44, depth: 84 };
  const red = COLOR.ash, dark = COLOR.lacquer, gold = COLOR.gold, stone = "#8A7F78";
  // The hall: steps, six columns, a roof with curled ends.
  for (let step = 0; step < 4; step += 1) folder.box(0, step * 0.18, -31.5 - step * 0.45, 17 - step * 0.5, 0.18, 7, stone, { crook: 0.03 });
  folder.box(0, 0.7, -36, 16, 5.4, 4.6, "#6A2018", { crook: 0.08, parts: 4 });
  for (let index = 0; index < 6; index += 1) {
    const x = -7 + index * 2.8;
    folder.post(x, 0.7, -32.4, 0.32, 5, 9, red, { crook: 0.02 });
    folder.post(x, 0.7, -32.4, 0.46, 0.35, 9, stone);
    folder.box(x, 5.3, -32.4, 0.9, 0.4, 0.9, gold, { crook: 0.03, glow: 0.08 });
    lamps.push({ x: x + (index < 5 ? 1.4 : -12.6 + 11.2), y: 4.3, z: -31.7, color: "#FFC21A", kind: "lantern", power: 1, size: 1.5 });
  }
  folder.box(0, 0.7, -33.75, 3, 3.6, 0.2, "#2A0D0A"); folder.box(0, 0.7, -33.6, 2.6, 3.2, 0.1, "#FFB35A", { glow: 0.55 });
  folder.box(0, 5.7, -33.6, 17.5, 0.6, 4, dark, { crook: 0.04, parts: 3 });
  signs.hang(word("peace"), "board", 0, 5.2, -31.45, 0, 4.4);
  for (const [y, w, h] of [[6.3, 19.5, 1.9], [8.6, 13, 1.9]] as const) {
    folder.gable(0, y, -34, w, h, 7.6 * (w / 19.5) + 1, "#7A3A1E", { crook: 0.09 });
    folder.box(0, y + h - 0.12, -34, w * 0.98, 0.3, 0.35, gold, { crook: 0.05, glow: 0.05 });
    for (const side of [-1, 1]) for (let curl = 0; curl < 4; curl += 1) folder.box(side * (w / 2 + curl * 0.26), y + h * 0.9 + curl * curl * 0.16, -34, 0.42, 0.34, 0.3, curl === 3 ? gold : red, { roll: side * (0.3 + curl * 0.24), crook: 0.02 });
    for (const side of [-1, 1]) for (let curl = 0; curl < 3; curl += 1) folder.box(side * (w / 2 - 0.1 + curl * 0.3), y + 0.05 + curl * curl * 0.17, -30.1 - (19.5 - w) * 0.2, 0.44, 0.22, 0.5, red, { roll: side * (0.25 + curl * 0.28), crook: 0.02 });
  }
  // Two stone lions on blocks.
  for (const side of [-1, 1]) folder.at(side * 5.4, 0, -28, { yaw: 0 }, () => {
    folder.box(0, 0, 0, 1.5, 1, 1.9, stone, { crook: 0.05 }); folder.box(0, 1, -0.25, 0.95, 1.05, 1.15, "#9A8F86", { crook: 0.07, taper: 0.8 });
    folder.ball(0, 2.3, 0.28, 0.6, "#A89C92", { crook: 0.07 }); folder.ball(0, 2.15, 0.62, 0.36, "#9A8F86", { crook: 0.04 });
    for (const x of [-0.32, 0.32]) { folder.box(x, 1, 0.55, 0.3, 0.85, 0.32, "#A89C92", { crook: 0.04 }); folder.ball(x * 1.2, 2.72, 0.1, 0.2, "#8A7F78"); }
    folder.box(0, 2.02, 0.9, 0.36, 0.08, 0.12, "#3A2A24");
  });
  // Bronze incense bowl with three glowing sticks.
  folder.post(0, 0.55, -26.6, 0.95, 0.75, 10, "#6A5030", { taper: 1.18, crook: 0.02 });
  for (const angle of [0, 2.1, 4.2]) folder.box(Math.sin(angle) * 0.7, 0, -26.6 + Math.cos(angle) * 0.7, 0.2, 0.62, 0.2, "#54401F");
  for (const x of [-0.2, 0, 0.2]) { folder.box(x, 1.25, -26.6, 0.03, 0.9, 0.03, "#8A2A1E"); folder.ball(x, 2.16, -26.6, 0.045, "#FFB060", { glow: 3 }); }
  // Rack of cream coats and a big drum.
  folder.box(8.4, 0, -6, 0.1, 2, 0.1, "#5A3A24"); folder.box(8.4, 0, -2, 0.1, 2, 0.1, "#5A3A24"); folder.box(8.4, 1.95, -4, 0.09, 0.09, 4.2, "#5A3A24");
  for (let index = 0; index < 7; index += 1) folder.box(8.4, 0.62, -5.7 + index * 0.56, 0.72, 1.3, 0.2, random.pick(["#E6D9BC", "#D8C9A6", "#EFE6D0"]), { crook: 0.05, taper: 0.6, parts: 2 });
  for (const z of [-5.2, -4, -2.8]) scenery.fuel.push({ x: 8.3, y: 0.8, z, wide: 1, tall: 1.4 });
  // Walls and town houses around the court, one gate at the back.
  for (const side of [-1, 1]) {
    folder.box(side * 14.5, 0, 1, 0.6, 3.1, 60, "#8A4A3A", { crook: 0.09, parts: 6 });
    folder.box(side * 14.5, 3.1, 1, 1.1, 0.3, 60.4, "#5E2A1E", { crook: 0.06, parts: 4 });
    for (let index = 0; index < 4; index += 1) { const z = 2 - index * 8; folder.post(side * 11.8, 0, z, 0.08, 3.6, 6, "#4A2A1C"); folder.box(side * 11.5, 3.5, z, 0.8, 0.08, 0.08, "#4A2A1C"); lamps.push({ x: side * 11.2, y: 3, z, color: "#FFC21A", kind: "lantern", power: 1, size: 1.35 }); }
    for (let index = 0; index < 6; index += 1) folder.box(side * random.range(18, 24), 0, 6 - index * 8, random.range(6, 9), random.range(5, 9), 7, random.pick(["#6E6660", "#7A6A5C", "#5E5A5C"]), { crook: 0.15, stuff: 1 });
    for (let index = 0; index < 3; index += 1) scenery.fuel.push({ x: side * 13.9, y: 0.4, z: -2 - index * 7, wide: 1.6, tall: 1.5 });
    scenery.lineUp(side * 8.8, side > 0 ? -10 : 1, side > 0 ? -22 : -16, 0, 1.3, 3);
  }
  // Auntie Mei's own house stands inside the wall.
  folder.at(-11.4, 0, -18.5, { yaw: Math.PI / 2, roll: 0.02 }, () => { folder.box(0, 0, 0, 5, 3.4, 3.2, "#8A5A48", { crook: 0.07, parts: 2 }); folder.gable(0, 3.4, 0, 5.8, 1.4, 4, "#5E2A1E", { crook: 0.07 }); folder.box(1.7, 0, 1.6, 0.95, 2.1, 0.12, "#4A2418"); });
  windowFrames(scenery);
  // The dark town on the horizon.
  for (let index = 0; index < 46; index += 1) { const angle = -1.45 + (index / 45) * 2.9, far = 84 + (index % 4) * 7; folder.box(Math.sin(angle) * far, 0, -8 - Math.cos(angle) * far, random.range(8, 13), random.range(12, 23), 6, random.pick(["#2A2A34", "#34303A", "#24242E"]), { yaw: -angle, stuff: 1 }); }
  const panes = new WindowPanes(horizon(), false);
  panes.group.name = "horizon";
  panes.group.visible = false;
  panes.group.children[1]!.visible = false;
  panes.group.userData["panes"] = panes;
  scenery.extras.push({ object: panes.group, update: (dt) => panes.update(dt) });
};
