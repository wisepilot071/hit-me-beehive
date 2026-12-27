import { FAMILIES } from "../../data/families";
import { COLOR } from "../../data/palettes";
import { TRACK } from "../../rules/layout";
import { windowFrames, word } from "./parts";
import { WindowPanes } from "../windows";
import type { StageBuilder } from "./scenery";

const HOUSES = 41;

/** The School Field: a red oval track, floodlights and a ring of six hundred people. */
export const field: StageBuilder = (scenery) => {
  const { folder, layout, random, lamps, signs, crowd } = scenery;
  scenery.floor = "track";
  scenery.area = { x: 0, z: 0, width: 72, depth: 56 };
  const nearTower = (x: number, z: number) => layout.stations.at(-1)!.towers.some((spot) => Math.hypot(x - spot.x, z - spot.z) < 5.5);
  // A ring of people, five deep, behind low barriers.
  for (let row = 0; row < 5; row += 1) {
    const count = 112 + row * 7;
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2, x = Math.sin(angle) * (TRACK.halfX + 2.2 + row * 0.85), z = Math.cos(angle) * (TRACK.halfZ + 1.6 + row * 0.85);
      if (nearTower(x, z) || (Math.abs(x - 1.4) < 4.6 && z > 0)) continue;
      crowd.push({ x: x + random.range(-0.2, 0.2), y: row * 0.13, z: z + random.range(-0.2, 0.2), yaw: angle });
    }
  }
  for (let index = 0; index < 60; index += 1) {
    const angle = (index / 60) * Math.PI * 2, x = Math.sin(angle) * (TRACK.halfX + 1.1), z = Math.cos(angle) * (TRACK.halfZ + 0.6);
    if (nearTower(x, z) || (Math.abs(x - 1.4) < 4.2 && z > 0)) continue;
    folder.box(x, 0.45, z, 2.2, 0.14, 0.08, index % 2 ? COLOR.ash : COLOR.canvas, { yaw: angle, crook: 0.02 }); folder.box(x, 0, z, 0.08, 0.6, 0.5, "#4A4648", { yaw: angle });
  }
  // Floodlights on tall poles.
  for (const [x, z] of [[-34, -12], [34, -12], [-31, 22], [31, 22]] as const) {
    folder.post(x, 0, z, 0.28, 15, 7, "#5A5C64", { taper: 0.6 }); folder.box(x, 14.6, z, 3.4, 1.9, 0.4, "#3A3C44", { yaw: Math.atan2(-x, -z), crook: 0.02 });
    for (const a of [-1.1, 0, 1.1]) for (const b of [15.1, 16]) lamps.push({ x: x + a * Math.sign(z) * 0.8 - Math.sign(x) * 0.25, y: b, z: z - Math.sign(z) * 0.35, color: "#E8F0FF", kind: "bulb", power: 1.5, size: 2.2 });
  }
  // Loudspeakers, a stage, water barrels and the resting chairs of other temples.
  for (const [x, z] of [[-13, -22.5], [13, -22.5], [22, 21], [-20, 21]] as const) { folder.post(x, 0, z, 0.09, 4.4, 5, "#4A4C54"); for (const side of [-1, 1]) folder.box(x + side * 0.35, 4.1, z, 0.55, 0.42, 0.7, "#8E9296", { yaw: side * 0.7, taper: 1.3, crook: 0.02 }); }
  folder.box(12, 0, 24.5, 7.5, 1, 3.6, "#5A2A4A", { crook: 0.05, parts: 2 }); folder.box(12, 1, 26, 7.5, 3.6, 0.3, "#8A2018", { crook: 0.06, parts: 3 }); signs.hang(word("school"), "board", 12, 3.7, 25.8, Math.PI, 4.6);
  for (let chair = 0; chair < 5; chair += 1) folder.at(-17 + chair * 2.6, 0, 22.8, { yaw: Math.PI + random.range(-0.2, 0.2) }, () => {
    for (const side of [-0.5, 0.5]) folder.box(side, 0.62, 0, 0.09, 0.09, 3.6, COLOR.ash);
    for (const x of [-0.45, 0.45]) for (const z of [-0.45, 0.45]) folder.box(x, 0, z, 0.08, 1.9, 0.08, "#6A6258");
    folder.box(0, 0.66, 0, 1.1, 0.1, 1.1, COLOR.lacquer); folder.box(0, 1.86, 0, 1.4, 0.14, 1.4, [COLOR.ash, "#2F5DA8", "#3E8A66", "#7A5230", "#4B3A78"][chair]!, { taper: 0.9 }); folder.box(0, 2, 0, 1, 0.34, 1, COLOR.lacquer, { taper: 0.35 }); folder.ball(0, 0.95, 0.35, 0.09, "#FFC97A", { glow: 2.5 });
  });
  // The town around the field, and your own house at the south gate.
  for (let index = 0; index < HOUSES; index += 1) { const angle = (index / HOUSES) * Math.PI * 2, far = 58 + (index % 3) * 7; folder.box(Math.sin(angle) * far, 0, Math.cos(angle) * far * 0.86, random.range(7, 11), random.range(7, 15), 6, random.pick(["#3A3448", "#443A4C", "#342E40"]), { yaw: angle, crook: 0.25, parts: 2 }); }
  folder.at(2.7, 0, 22, { yaw: Math.PI, roll: 0.02 }, () => { folder.box(0, 0, 0, 5.4, 3.5, 2.6, "#7A5A4E", { crook: 0.07, parts: 2 }); folder.gable(0, 3.5, 0, 6.2, 1.5, 3.6, "#4A2A26", { crook: 0.07 }); folder.box(-1.9, 0, 1.32, 0.95, 2.1, 0.12, "#4A2418"); });
  windowFrames(scenery);
  signs.hang(word("home"), "paper", 2.7, 3.05, 20.55, Math.PI, 1.5);
  // Every window lit on the way here shines from the houses around the field.
  const homes = FAMILIES.map((_, index) => { const house = (index * 6 + 3) % HOUSES, angle = (house / HOUSES) * Math.PI * 2, far = 58 + (house % 3) * 7; return { x: Math.sin(angle) * (far - 3.6), y: 6 + (index % 3) * 0.7, z: Math.cos(angle) * (far * 0.86 - 3.6), yaw: angle + Math.PI, size: 1.9 }; });
  const panes = new WindowPanes(homes, false);
  panes.group.name = "horizon";
  panes.group.children[1]!.visible = false;
  panes.group.userData["panes"] = panes;
  scenery.extras.push({ object: panes.group, update: (dt) => panes.update(dt) });
};
