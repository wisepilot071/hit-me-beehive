import * as THREE from "three";
import { COLOR } from "../../data/palettes";
import { HIVE_ROOM } from "../../rules/layout";
import { ShelfStack, towerUniforms } from "../honeycomb";
import { windowFrames, word } from "./parts";
import type { StageBuilder } from "./scenery";

/** Inside the Hive: through the door of a tower into a cathedral of red honeycomb shelves. */
export const hive: StageBuilder = (scenery) => {
  const { folder, layout, random, lamps, signs, stage } = scenery, half = stage.width / 2, end = layout.end.z - 12, room = layout.stations.at(-1)!.arena;
  scenery.floor = "planks";
  scenery.area = { x: 0, z: end / 2 + 8, width: 21, depth: -end + 26 };
  const uniforms = towerUniforms();
  uniforms.uAxis.value.set(0, 1);
  const stack = new ShelfStack(), inRoom = (z: number) => Math.abs(z - room.z) < HIVE_ROOM.outer + 0.6;
  const nearSlot = (side: number, z: number) => layout.stations.some(({ slots }) => slots.some((slot) => Math.sign(slot.wallX) === side && Math.abs(slot.wallZ - z) < 1.2));
  // Both walls: shelves up to nine metres here, then painted shelves up into the dark.
  for (let z = 12; z > end; z -= 2) for (const side of [-1, 1]) {
    if (inRoom(z)) continue;
    const yaw = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    for (let row = 0; row < 17; row += 1) if (!(row < 7 && nearSlot(side, z))) stack.shelf(side * (half + 0.35 + row * 0.02), 0.3 + row * 0.55, z, 1.9, yaw, row < 9);
    folder.box(side * (half + 0.4), 0, z + 1, 0.16, 26, 0.16, "#5E1712", { crook: 0.05, parts: 2 });
    folder.box(side * (half + 1.1), 9.6, z, 0.4, 20, 2.1, "#3A0D0A", { crook: 0.12, parts: 2 });
    for (let row = 0; row < 7; row += 1) folder.box(side * (half + 0.72), 10 + row * 2.4, z, 0.5, 0.12, 2, COLOR.ash, { crook: 0.03 });
  }
  // The Queen's chamber: a round hall of shelves.
  const sides = 26;
  for (let part = 0; part < sides; part += 1) {
    const angle = (part / sides) * Math.PI * 2, radius = HIVE_ROOM.outer + 1.5, x = Math.sin(angle) * radius, z = room.z + Math.cos(angle) * radius;
    const door = Math.abs(x) < half + 0.6;
    folder.box(x * 1.07, door ? 5 : 0, room.z + Math.cos(angle) * radius * 1.07, 2.8, 24, 0.4, "#3A0D0A", { yaw: angle, crook: 0.12, parts: 2 });
    for (let row = door ? 10 : 0; row < 15; row += 1) stack.shelf(x, 0.3 + row * 0.62, z, 2.4, angle + Math.PI, row < 8);
    lamps.push({ x: x * 0.93, y: 9.8, z: room.z + Math.cos(angle) * radius * 0.93, color: "#FFC21A", kind: "bulb", power: 0.6 });
  }
  const walls = stack.build(uniforms);
  scenery.extras.push({
    object: walls,
    update: (dt, moment) => {
      // The nearest shelves glow just ahead of the burning fuse.
      const spark = uniforms.uFoci.value[0]!, arena = layout.stations[moment.station]?.arena;
      if (!arena || arena.kind !== "corridor") { spark.w *= 0.95; return; }
      spark.y = arena.z + arena.halfF * (1 - 2 * moment.progress) - 1.2;
      spark.z = 1.8;
      spark.w += ((moment.phase === "barrage" ? 1 : moment.phase === "silence" ? 0.45 : 0) - spark.w) * Math.min(1, dt * 5);
      uniforms.uUsed.value = 0.12;
    },
  });
  windowFrames(scenery);
  // Ladders, plank walkways overhead, pulleys, a wooden lift and rolling carts.
  for (let z = -4; z > end + 6; z -= 12) {
    if (inRoom(z)) continue;
    const side = Math.round(z / 12) % 2 ? 1 : -1;
    for (const rail of [-0.2, 0.2]) folder.bar([side * (half - 0.18), 0, z + rail], [side * (half + 0.24), 7.4, z + rail], 0.07, "#A8764A");
    for (let step = 0; step < 15; step += 1) folder.box(side * (half - 0.18 + step * 0.028), 0.35 + step * 0.48, z, 0.05, 0.05, 0.42, "#B8865A");
    folder.box(0, 6.8, z - 5, stage.width + 0.9, 0.1, 1.1, "#7A4A2A", { crook: 0.04 }); folder.rope([-half - 0.4, 7.7, z - 4.5], [half + 0.4, 7.7, z - 4.5], 0.2, 0.04, "#C8A468", 5);
    scenery.crowd.push({ x: random.range(-1, 1), y: 6.9, z: z - 5, yaw: random.range(-0.6, 0.6) + (random.chance(0.5) ? Math.PI : 0) });
    folder.box(-side * (half - 0.1), 9.4, z - 2, 0.3, 0.3, 0.3, "#8A5A34"); folder.rope([-side * (half - 0.1), 9.4, z - 2], [-side * (half - 0.1), 1.2, z - 2], 0, 0.035, "#C8A468", 2); folder.box(-side * (half - 0.12), 0.85, z - 2, 0.36, 0.42, 0.42, "#8A2018", { crook: 0.02 });
    lamps.push({ x: -side * (half - 0.25), y: 4.1, z: z - 7.5, color: "#FFC21A", kind: "lantern", power: 0.75, size: 0.85 });
  }
  // One long fuse on hooks beside the road.
  for (let z = 2; z > end + 4; z -= 2.5) if (!inRoom(z)) { folder.box(-half + 0.08, 1.35, z, 0.05, 0.16, 0.05, COLOR.gold); folder.rope([-half + 0.12, 1.36, z], [-half + 0.12, 1.36, z - 2.5], 0.12, 0.035, "#F0E8D8", 4); }
  for (const { arena, towers } of layout.stations) if (towers[0]!.kind === "walls") for (const [text, z] of [[word("noSmoking"), arena.z + 7], [word("handle"), arena.z - 2]] as const) signs.hang(text, "board", 0, 5.8, z, 0, 2.6);
  // The door from the street.
  folder.box(-half - 1.4, 0, 13.4, 2.6, 26, 0.6, COLOR.ash, { crook: 0.08, parts: 3 }); folder.box(half + 1.4, 0, 13.4, 2.6, 26, 0.6, COLOR.ash, { crook: 0.08, parts: 3 }); folder.box(0, 4.6, 13.4, 4, 22, 0.6, COLOR.ash, { crook: 0.08, parts: 3 });
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#0C0202" }));
  dark.position.set(0, 27, end / 2);
  dark.scale.z = 5;
  scenery.extras.push({ object: dark });
};
