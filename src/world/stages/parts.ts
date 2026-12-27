import { TEXT } from "../../data/text";
import type { Clutter } from "../../rules/state";
import type { SignStyle } from "../signs";
import type { Folder } from "../folder";
import type { Scenery } from "./scenery";

export type Word = keyof typeof TEXT.signs;
export const word = (key: string): string => TEXT.signs[key as Word] ?? key;

export interface HouseLook { walls: string[]; trim: string; roof: string; shops: Word[]; signs: SignStyle[]; arcade: boolean; floors: [number, number]; lamp: string }

/** A narrow shop house that leans a little. The ground floor is an open arcade or a shutter. */
export function house(scenery: Scenery, side: number, z: number, width: number, look: HouseLook, edge: number): void {
  const { folder, signs, random, lamps } = scenery, depth = 7, floors = look.floors[0] + random.int(look.floors[1] - look.floors[0] + 1), wall = random.pick(look.walls), high = 3.1 + floors * 2.7;
  const yaw = side < 0 ? Math.PI / 2 : -Math.PI / 2, lean = random.range(-0.025, 0.025);
  // Inside this frame the street is at +z and the house goes back along -z.
  folder.at(side * edge, 0, z, { yaw, roll: lean, pitch: random.range(-0.012, 0.02) }, () => {
    const set = look.arcade ? 2 : 0;
    folder.box(0, 0, -depth / 2 - set, width, 3, depth - set, "#241A1A", { crook: 0.04 });
    folder.box(0, 3, -depth / 2, width, high - 3, depth, wall, { crook: 0.09, stuff: 1 });
    folder.box(0, 2.95, 0.05, width + 0.06, 0.24, 0.3, look.trim, { crook: 0.03 });
    if (look.arcade) for (const x of [-width / 2 + 0.2, width / 2 - 0.2]) { folder.box(x, 0, -0.2, 0.42, 3, 0.42, look.trim, { crook: 0.035 }); folder.box(x, 0, -0.2, 0.52, 0.4, 0.52, "#3A2E2A", { crook: 0.02 }); }
    // Shutter, door and a little light under it.
    folder.box(-width * 0.12, 0.1, -set - 0.02, width * 0.56, 2.4, 0.12, random.pick(["#7A8286", "#8A7A68", "#5E6E66", "#8E9296"]), { stuff: 2 });
    folder.box(-width * 0.12, 2.5, -set + 0.04, width * 0.6, 0.34, 0.3, "#6E7476", { stuff: 2 });
    // Meters, a drain pipe and a loose cable: every old wall has them.
    folder.post(width * 0.47, 0, 0.12, 0.05, high, 6, "#8A8478"); folder.box(width * 0.4, 1.5, 0.08 - set, 0.3, 0.42, 0.14, "#A8A498", { stuff: 2 }); folder.rope([-width / 2, 3.35, 0.2], [width / 2, 3.28, 0.2], 0.16, 0.022, "#0E0C0C", 5);
    folder.box(width * 0.33, 0, -set, 0.92, 2.1, 0.12, "#4A2418", { crook: 0.02 });
    for (let floor = 0; floor < floors; floor += 1) {
      const y = 3.65 + floor * 2.7, count = Math.max(1, Math.round(width / 1.9));
      for (let index = 0; index < count; index += 1) {
        const x = ((index + 0.5) / count - 0.5) * width * 0.86;
        folder.box(x, y, 0.02, 1.02, 1.3, 0.12, look.trim, { crook: 0.03 });
        folder.box(x, y + 0.1, 0.07, 0.8, 1.08, 0.08, random.chance(0.16) ? "#3A4A42" : "#12181A", { stuff: 3 });
        folder.box(x, y + 0.1, 0.115, 0.05, 1.08, 0.03, look.trim); folder.box(x, y + 0.7, 0.115, 0.8, 0.05, 0.03, look.trim);
        // An iron cage in front of the window, as on every second house here.
        if (random.chance(0.5)) { for (let bar = 0; bar < 6; bar += 1) folder.box(x - 0.5 + bar * 0.2, y - 0.02, 0.36, 0.022, 1.34, 0.022, "#8E8A80"); for (const rail of [0, 0.62, 1.3]) { folder.box(x, y + rail, 0.36, 1.02, 0.025, 0.025, "#8E8A80"); for (const end of [-0.5, 0.5]) folder.box(x + end, y + rail, 0.2, 0.022, 0.022, 0.32, "#8E8A80"); } }
        if (floor > 0 && random.chance(0.45)) { folder.box(x, y - 0.32, 0.34, 0.78, 0.5, 0.52, "#B8B6AC", { stuff: 2 }); folder.post(x, y - 0.07, 0.59, 0.19, 0.03, 12, "#1A1A1A", { pitch: Math.PI / 2 }); }
        if (random.chance(0.3)) { folder.box(x, y - 0.1, 0.42, 1.1, 0.06, 0.6, "#5A3A28"); for (const pot of [-0.35, 0, 0.35]) folder.box(x + pot, y - 0.04, 0.42, 0.2, 0.36, 0.2, random.pick(["#3E5A34", "#4A6A3A", "#8A3A2A"]), { crook: 0.05, taper: 0.6 }); }
      }
      if (floor > 0) folder.box(0, y - 0.62, 0.04, width + 0.04, 0.14, 0.2, look.trim, { crook: 0.03 });
    }
    folder.box(0, high, -depth / 2 + 0.1, width + 0.5, 0.2, depth + 0.5, look.roof, { crook: 0.05 });
    folder.gable(0, high + 0.2, -depth / 2, width + 0.4, 1.3, depth + 0.3, look.roof, { crook: 0.08 });
    if (random.chance(0.35)) { folder.post(width * 0.2, high + 0.4, -depth * 0.5, 0.6, 1.5, 9, "#8E9A9E", { crook: 0.03 }); folder.post(width * 0.2, high + 1.9, -depth * 0.5, 0.62, 0.35, 9, "#6E7A7E", { taper: 0.2 }); }
  });
  const shop = random.pick(look.shops), style = random.pick(look.signs), out = side * (edge - 0.16);
  signs.hang(word(shop), style, out, 3.42, z, yaw, Math.min(3.1, width * 0.78), lean);
  scenery.fuel.push({ x: out - side * 0.55, y: 2.95, z, wide: 2.2, tall: 1.1 });
  if (random.chance(0.55)) {
    const at = z + width * 0.42;
    signs.hang(word(random.pick(look.shops)), style.startsWith("neon") ? "tallNeon" : "tall", side * (edge - 0.72), 5.4, at, 0, 0.62);
    folder.box(side * (edge - 0.36), 6.62, at, 0.75, 0.06, 0.06, "#2A2422");
    scenery.fuel.push({ x: side * (edge - 0.72), y: 4.3, z: at + 0.35, wide: 0.7, tall: 2.2 });
  }
  if (random.chance(0.75)) lamps.push({ x: side * (edge - 0.55), y: 2.55, z: z + random.range(-0.6, 0.6), color: look.lamp, kind: "lantern", power: 0.9 });
}

/** Both sides of a street, house by house, with gaps where towers and squares need room. */
export function rows(scenery: Scenery, look: HouseLook, edge: number, from: number, to: number, widths: [number, number]): void {
  for (const side of [-1, 1]) {
    let z = from;
    while (z > to) {
      const width = scenery.random.range(...widths);
      if (scenery.free(side, z - width / 2, width / 2)) house(scenery, side, z - width / 2, width, look, edge);
      z -= width + 0.05;
    }
  }
}

/** The wooden frame, sill and small roof around a window that can be woken. */
export function windowFrames(scenery: Scenery): void {
  const { folder, lamps } = scenery;
  // Two lanterns hang on every gate, so that it is seen from the far end of the street.
  for (const { towers } of scenery.layout.stations) for (const spot of towers) if (spot.kind === "gate") for (const side of [-1, 1]) lamps.push({ x: spot.x + side * (spot.width / 2 - 0.35), y: spot.height - 0.9, z: spot.z + 0.8, color: "#FFC21A", kind: "lantern", power: 1.1, size: 1.3 });
  for (const { slots } of scenery.layout.stations) for (const slot of slots) {
    folder.at(slot.wallX, slot.y, slot.wallZ, { yaw: slot.yaw }, () => {
      const wood = "#6A3A22";
      folder.box(0, -1.55, -0.32, 2.3, 3.5, 0.5, "#4A3A34", { crook: 0.04, parts: 2 });
      for (const side of [-0.67, 0.67]) folder.box(side, -0.8, 0.02, 0.15, 1.6, 0.17, wood, { crook: 0.02 });
      folder.box(0, 0.72, 0.02, 1.5, 0.15, 0.2, wood, { crook: 0.02 });
      folder.box(0, -0.86, 0.1, 1.6, 0.12, 0.36, wood, { crook: 0.02 });
      folder.box(0, 1.06, 0.26, 1.95, 0.08, 0.72, "#7A2A1E", { pitch: 0.3, crook: 0.03 });
      folder.box(-0.5, -0.74, 0.16, 0.22, 0.26, 0.2, "#8A4A30", { taper: 1.2 });
    });
    lamps.push({ x: slot.wallX - Math.sign(slot.wallX) * 0.5 * (Math.abs(slot.yaw) > 0.1 ? 1 : 0), y: 2.95, z: slot.wallZ - (Math.abs(slot.yaw) > 0.1 ? 0.95 : 0.6), color: "#FFC21A", kind: "lantern", power: 0.35, size: 0.8 });
  }
}

/** Everyday things that slow the chair, exactly where the rules put them. */
export function clutter(folder: Folder, things: readonly Clutter[]): void {
  for (const thing of things) folder.at(thing.x, 0, thing.z, { yaw: thing.yaw }, () => {
    if (thing.what === "cone") {
      folder.box(0, 0, 0, 0.42, 0.05, 0.42, "#B5401A"); folder.post(0, 0.05, 0, 0.16, 0.66, 8, "#E0581E", { taper: 0.15 }); folder.post(0, 0.27, 0, 0.125, 0.13, 8, "#E6D9BC", { taper: 0.8, glow: 0.1 });
    } else if (thing.what === "stools") {
      for (const [x, z, h] of [[0, 0, 0.46], [0.5, 0.2, 0.46], [-0.25, 0.5, 0.9]] as const) { folder.box(x, 0, z, 0.34, h, 0.34, "#C0281E", { taper: 0.8, crook: 0.012 }); folder.box(x, h, z, 0.32, 0.05, 0.32, "#E03A2A"); }
    } else if (thing.what === "crates") {
      folder.box(0, 0, 0, 0.75, 0.42, 0.55, "#7A5230", { crook: 0.02 }); folder.box(0.1, 0.42, 0.03, 0.7, 0.4, 0.5, "#8A6238", { yaw: 0.3, crook: 0.02 }); folder.box(-0.7, 0, 0.2, 0.55, 0.36, 0.5, "#6A4628", { yaw: 0.5, crook: 0.02 });
    } else if (thing.what === "barrel") {
      folder.post(0, 0, 0, 0.36, 0.95, 9, "#2E5A7A", { crook: 0.02 }); folder.post(0, 0.26, 0, 0.38, 0.06, 9, "#1C3A50"); folder.post(0, 0.64, 0, 0.38, 0.06, 9, "#1C3A50"); folder.post(0, 0.9, 0, 0.31, 0.03, 9, "#6FA6BC", { glow: 0.2 });
    } else {
      const paint = "#3E6A74", dark = "#1A1716";
      for (const z of [-0.6, 0.6]) folder.post(-0.06, 0.25, z, 0.25, 0.12, 10, dark, { roll: -Math.PI / 2 });
      folder.box(0, 0.24, 0, 0.3, 0.12, 0.72, paint, { crook: 0.02 }); folder.box(0, 0.34, 0.38, 0.32, 0.4, 0.68, paint, { taper: 0.8, crook: 0.03 }); folder.box(0, 0.74, 0.34, 0.26, 0.1, 0.62, dark, { crook: 0.02 });
      folder.box(0, 0.3, -0.5, 0.34, 0.68, 0.12, paint, { pitch: -0.2, crook: 0.02 }); folder.box(0, 0.98, -0.6, 0.62, 0.05, 0.05, dark); folder.box(0, 0.86, -0.67, 0.16, 0.14, 0.08, "#FFE9B0", { glow: 0.5 });
    }
  });
}

/** Wires from house to house, with lanterns on some of them. */
export function wires(scenery: Scenery, edge: number, from: number, to: number, step: number, color: string, lanterns: boolean): void {
  const { folder, random, lamps } = scenery;
  for (let z = from; z > to; z -= step * random.range(0.8, 1.2)) {
    if (!scenery.free(-1, z) || !scenery.free(1, z)) continue;
    const high = random.range(6.6, 7.8), drift = random.range(-1.5, 1.5), sag = random.range(0.4, 0.9);
    folder.rope([-edge, high, z], [edge, high + random.range(-0.5, 0.5), z + drift], sag, 0.035, "#191314");
    if (!lanterns) continue;
    for (const share of [0.16, 0.5, 0.84]) lamps.push({ x: -edge + edge * 2 * share, y: high - Math.sin(share * Math.PI) * sag - 0.42, z: z + drift * share, color, kind: "lantern", power: 0.85 });
  }
}

export function washing(scenery: Scenery, edge: number, y: number, z: number): void {
  const { folder, random } = scenery, sag = 0.35;
  folder.rope([-edge, y, z], [edge, y, z], sag, 0.03, "#B8AE9A", 6);
  for (let share = 0.12; share < 0.9; share += 0.15) {
    const x = -edge + edge * 2 * share, top = y - Math.sin(share * Math.PI) * sag, wide = random.range(0.4, 0.75), long = random.range(0.6, 1.1);
    if (random.chance(0.2)) continue;
    scenery.fuel.push({ x, y: top - long, z, wide, tall: long });
    folder.box(x, top - long, z, wide, long, 0.02, random.pick(["#C8BFA8", "#5A7A94", "#8E3A34", "#D8CDB4", "#4E6A54"]), { crook: 0.05, yaw: random.range(-0.1, 0.1), parts: 2 });
  }
}

/** Street lamps, five metres high. */
export function streetLamp(scenery: Scenery, x: number, z: number, color: string, height = 5): void {
  const { folder, lamps } = scenery, side = Math.sign(x) || 1;
  folder.post(x, 0, z, 0.07, height, 6, "#2C2826", { taper: 0.7 });
  folder.bar([x, height - 0.1, z], [x - side * 1.05, height + 0.12, z], 0.07, "#2C2826");
  folder.box(x - side * 1.1, height - 0.02, z, 0.5, 0.12, 0.24, "#3A3430");
  lamps.push({ x: x - side * 1.1, y: height - 0.08, z, color, kind: "street", power: 1.1, size: 1.2 });
}

/** True where no arena or tower needs the pavement. */
export const clutterFree = (scenery: Scenery, z: number): boolean =>
  scenery.layout.stations.every(({ arena, towers }) => Math.abs(z - arena.z) > arena.halfF + 3 && towers.every((spot) => Math.abs(z - spot.z) > 4));

/** A market stall with a striped awning, bulbs and goods on the table. */
export function stall(scenery: Scenery, x: number, z: number, sign: Word, style: SignStyle, stripes: [string, string], goods: string[]): void {
  const { folder, signs, lamps, random } = scenery, side = Math.sign(x), yaw = side < 0 ? Math.PI / 2 : -Math.PI / 2, bulb = style === "neonCyan" ? "#29D3E8" : style === "neonPink" ? "#FF3D9A" : "#FFC21A";
  folder.at(x, 0, z, { yaw, roll: random.range(-0.02, 0.02) }, () => {
    for (const a of [-1.35, 1.35]) for (const b of [-0.6, 0.75]) folder.post(a, 0, b, 0.04, b > 0 ? 2.3 : 2.7, 5, "#8A8E92");
    folder.box(0, 0, 0.3, 2.7, 0.82, 0.8, "#3A3048", { crook: 0.03 }); folder.box(0, 0.82, 0.3, 2.85, 0.07, 0.95, "#8E8A94", { crook: 0.02 });
    for (let stripe = 0; stripe < 8; stripe += 1) { const a = -1.4 + stripe * 0.4; folder.box(a, 2.36, 0.15, 0.4, 0.05, 1.85, stripes[stripe % 2]!, { pitch: 0.24, crook: 0.012, glow: 0.12 }); folder.box(a, 1.96, 1.07, 0.38, 0.24, 0.03, stripes[stripe % 2]!, { crook: 0.02, glow: 0.12 }); }
    for (let item = 0; item < 9; item += 1) folder.box(-1.15 + item * 0.29, 0.89, 0.3 + random.range(-0.2, 0.25), 0.2, random.range(0.12, 0.34), 0.2, random.pick(goods), { crook: 0.03, glow: 0.18 });
    folder.box(0, 0, -0.75, 2.8, 2.5, 0.08, "#2A2038", { crook: 0.04 });
  });
  signs.hang(word(sign), style, x - side * 1.16, 2.86, z, yaw, 2.6);
  scenery.fuel.push({ x: x - side * 0.8, y: 2.1, z, wide: 2.7, tall: 1.3 });
  for (const at of [-0.9, 0, 0.9]) lamps.push({ x: x - side * 0.75, y: 2.02, z: z + at, color: at === 0 ? "#FFE2B0" : bulb, kind: "bulb", power: 0.75, size: 0.75 });
}

/** A five-storey block of flats: balconies, air conditioners, water tanks. */
export function flats(scenery: Scenery, side: number, z: number, width: number, edge: number, colors: string[], floors: number): void {
  const { folder, random, crowd } = scenery, wall = random.pick(colors), high = floors * 3, yaw = side < 0 ? Math.PI / 2 : -Math.PI / 2;
  folder.at(side * edge, 0, z, { yaw, roll: random.range(-0.018, 0.018) }, () => {
    folder.box(0, 0, -3, width, high, 6, wall, { crook: 0.08, stuff: 1 });
    for (let floor = 0; floor < floors; floor += 1) {
      const y = floor * 3, count = Math.max(1, Math.round(width / 2.4));
      if (floor === 0) { folder.box(0, 0.1, 0.02, width * 0.62, 2.3, 0.1, "#7A848A", { stuff: 2 }); folder.box(width * 0.4, 0, 0.03, 0.9, 2.1, 0.1, "#2A3036"); continue; }
      for (let index = 0; index < count; index += 1) {
        const x = ((index + 0.5) / count - 0.5) * width * 0.9;
        folder.box(x, y + 0.7, 0, 1.42, 1.45, 0.1, "#8A8C8A"); folder.box(x, y + 0.75, 0.02, 1.3, 1.35, 0.1, "#0E1418", { stuff: 3 }); for (const post of [-0.33, 0, 0.33]) folder.box(x + post, y + 0.75, 0.08, 0.04, 1.35, 0.03, "#8A8C8A");
        if ((floor + index) % 2 === 0) { folder.box(x, y, 0.36, 1.9, 0.12, 0.72, "#55606A", { crook: 0.02 }); for (let bar = 0; bar < 7; bar += 1) folder.box(x - 0.9 + bar * 0.3, y + 0.12, 0.7, 0.035, 0.8, 0.035, "#7E8A92"); folder.box(x, y + 0.9, 0.7, 1.9, 0.05, 0.06, "#7E8A92"); }
        else if (floor > 1) folder.box(x, y + 0.2, 0.3, 0.8, 0.52, 0.45, "#A8AEB0", { crook: 0.02 });
      }
    }
    folder.box(0, high, -3, width + 0.2, 0.7, 6.2, wall, { crook: 0.05 });
    if (random.chance(0.6)) { folder.post(0, high + 0.7, -2, 0.8, 1.7, 9, "#8E9A9E", { crook: 0.03 }); folder.post(0, high + 2.4, -2, 0.82, 0.3, 9, "#6E7A7E", { taper: 0.3 }); }
  });
  for (let floor = 1; floor < Math.min(4, floors); floor += 1) if (random.chance(0.75)) crowd.push({ x: side * (edge - 0.3), y: floor * 3 + 0.12, z: z + random.range(-0.3, 0.3) * width, yaw: side < 0 ? Math.PI / 2 : -Math.PI / 2, size: 0.95 });
}
