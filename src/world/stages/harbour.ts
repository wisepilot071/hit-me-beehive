import { word, streetLamp, windowFrames } from "./parts";
import type { StageBuilder } from "./scenery";
import * as THREE from "three";
import { Folder } from "../folder";
import { paperMaterial } from "../materials";
import { Water, WATER_LEVEL } from "../water";
import { WindowPanes } from "../windows";

/** The Old Harbour: a wooden pier, black water on both sides, hundreds of floating lanterns. */
export const harbour: StageBuilder = (scenery) => {
  const { folder, layout, random, lamps, signs, stage } = scenery, half = stage.width / 2, end = layout.end.z - 10, wood = ["#4A3A2E", "#54422F", "#3E3228"];
  scenery.floor = "planks";
  scenery.area = { x: 0, z: end / 2 + 6, width: stage.width + 0.5, depth: -end + 22 };
  for (let z = 14; z > end; z -= 3) for (const side of [-1, 1]) {
    folder.post(side * (half + 0.1), -2.6, z, 0.16, 3.4, 7, "#2E251E", { crook: 0.03 });
    if (Math.round(z / 3) % 2) folder.rope([side * (half + 0.1), 0.75, z], [side * (half + 0.1), 0.75, z - 3], 0.22, 0.05, "#8A7450", 4);
  }
  for (const side of [-1, 1]) folder.box(side * (half + 0.18), -0.45, end / 2 + 6, 0.16, 0.46, -end + 22, "#2E251E", { crook: 0.03, parts: 4 });
  windowFrames(scenery);
  // Houses on stilts carry the windows, moored boats fill the rest.
  for (const { slots } of layout.stations) for (const slot of slots) folder.at(slot.wallX, 0, slot.wallZ, { yaw: slot.yaw, roll: random.range(-0.03, 0.03) }, () => {
    folder.box(0, -0.3, -1.9, 3.1, 3.5, 3, random.pick(["#3A4A44", "#44504A", "#4A4238"]), { crook: 0.06, parts: 2 }); folder.gable(0, 3.2, -1.9, 3.7, 1.2, 3.6, "#2A2A26", { crook: 0.06 });
    for (const x of [-1.3, 1.3]) for (const z of [-0.6, -3.2]) folder.post(x, -2.6, z, 0.12, 2.5, 6, "#2E251E");
  });
  const nearHouse = (side: number, z: number) => layout.stations.some(({ slots, towers }) => slots.some((slot) => Math.sign(slot.wallX) === side && Math.abs(slot.wallZ - z) < 4.5) || towers.some((spot) => spot.kind === "mirror" && side < 0 && Math.abs(spot.z - z) < 11));
  for (let z = -4; z > end; z -= 9.5) for (const side of [-1, 1]) {
    if (nearHouse(side, z)) continue;
    folder.at(side * (half + random.range(2.4, 3.6)), -1.25, z, { yaw: random.range(-0.18, 0.18), roll: random.range(-0.05, 0.05) }, () => {
      const hull = random.pick(["#2F5A6A", "#7A2A20", "#3E5A3A", "#5A4A34"]);
      folder.box(0, 0, 0, 1.9, 0.9, 5.4, hull, { crook: 0.05, taper: 1.14, parts: 2 }); folder.box(0, 0.6, -2.9, 1.2, 0.75, 1.3, hull, { crook: 0.05, taper: 1.2 }); folder.box(0, 0.86, 0.2, 1.6, 0.06, 4.6, "#6A5236");
      folder.box(0, 0.9, 1.1, 1.3, 1.35, 1.5, "#B8AC92", { crook: 0.04 }); folder.box(0, 2.25, 1.1, 1.6, 0.1, 1.9, hull); folder.post(0, 0.9, -1, 0.05, 3.2, 5, "#4A3A2A"); folder.rope([0, 4, -1], [0, 1, -3.2], 0.1, 0.03, "#8A7450", 3);
    });
    lamps.push({ x: side * (half + 3), y: 1.5, z: z + 1.1, color: "#FFC21A", kind: "lantern", power: 0.8, size: 0.8 });
  }
  // Cranes, salt sacks, nets and a ticket hut.
  for (const [side, z] of [[1, -24], [-1, -101], [1, -141]] as const) folder.at(side * (half + 0.7), 0, z, { yaw: side > 0 ? -0.6 : 0.6 }, () => { folder.box(0, -2.5, 0, 0.5, 8, 0.5, "#4A3626", { crook: 0.04, taper: 0.7 }); folder.bar([0, 5.2, 0], [-side * 2.6, 6.8, 0], 0.26, "#5A4230"); folder.bar([0, 3.4, 0], [-side * 1.4, 6, 0], 0.14, "#5A4230"); folder.bar([-side * 2.5, 6.7, 0], [-side * 2.5, 4.2, 0], 0.05, "#8A7450"); folder.box(-side * 2.5, 3.6, 0, 0.7, 0.6, 0.7, "#B8AC92", { crook: 0.05, taper: 0.8 }); });
  for (const [x, z] of [[2.7, -8], [-2.7, -44], [2.7, -84], [-2.7, -124]] as const) for (let sack = 0; sack < 5; sack += 1) folder.box(x + (sack % 3) * 0.1 - 0.1, Math.floor(sack / 3) * 0.33, z - (sack % 3) * 0.62, 0.56, 0.34, 0.6, random.pick(["#C8BFA8", "#B8AC92"]), { crook: 0.06, taper: 0.85 });
  folder.box(-2.6, 0, 1.2, 1.5, 2.5, 1.5, "#7A2A20", { crook: 0.04 }); folder.gable(-2.6, 2.5, 1.2, 2, 0.7, 2, "#3A2A22", { crook: 0.04 }); signs.hang(word("tickets"), "paper", -1.82, 1.95, 1.2, Math.PI / 2, 1.3);
  for (let z = -10; z > end; z -= 20) streetLamp(scenery, (Math.round(z / 20) % 2 ? 1 : -1) * (half - 0.15), z, "#FFD98A", 4.6);
  for (let index = 0; index < 190; index += 1) { const side = random.chance(0.5) ? 1 : -1; lamps.push({ x: side * (half + 4 + Math.pow(random.next(), 1.6) * 46), y: -1.02, z: random.range(end - 14, 12), color: "#FFC21A", kind: "bulb", power: 0.62, size: 1.7 }); }
  for (const { arena, towers } of layout.stations) {
    const jetty = towers[0]!.kind === "mirror";
    if (jetty) { scenery.lineUp(half - 0.28, arena.z + 13, arena.z + 8.5, 0, 1.9, 2); scenery.lineUp(-(half - 0.28), arena.z + 13, arena.z + 8.5, 0, 1.9, 2); }
    else for (const side of [-1, 1]) scenery.lineUp(side * (half - 0.28), arena.z + 6, arena.z - 6.5, 0, 1.7, 1);
  }
  for (const plank of wood) folder.box(half - 0.9, 0, -58 - wood.indexOf(plank), 1.2, 0.14, 0.4, plank, { yaw: 0.3 });
  // When the Mirror is empty the water goes flat and shows the whole town lit, then dark again.
  const place = layout.stations.at(-1)!.arena, town = new WindowPanes(Array.from({ length: 70 }, (_, index) => ({ x: -26 - (index % 5) * 9, y: WATER_LEVEL - 2.2 - ((index * 7) % 9) * 1.5, z: place.z + 34 - index * 1, yaw: Math.PI / 2, size: 2 })), false), blocks = new Folder();
  for (let index = 0; index < 26; index += 1) blocks.box(-29 - (index % 4) * 9, WATER_LEVEL - 0.4 - 13 - (index % 3) * 4, place.z + 38 - index * 3, 7, 13 + (index % 3) * 4, 5.4, "#1C2A2E", { crook: 0.2, parts: 2 });
  const reflected = new THREE.Group();
  town.places.forEach((_, index) => town.light(index, true));
  town.group.children[1]!.visible = false;
  reflected.add(town.group, blocks.mesh(paperMaterial(), false));
  reflected.visible = false;
  let glow = 0;
  scenery.extras.push({ object: reflected, update: (dt, moment) => {
    glow = moment.phase === "cheer" && moment.station === 4 ? Math.min(1, glow + dt * 0.9) : Math.max(0, glow - dt * 0.6);
    reflected.visible = glow > 0.01;
    reflected.position.y = (glow - 1) * 9;
  } });
  const water = new Water(scenery.palette, end);
  scenery.extras.push({ object: water.mesh, update: (_, moment) => water.update(moment) });
};
