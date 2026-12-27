import type { Random } from "../../core/random";
import { createRandom } from "../../core/random";
import { TEXT } from "../../data/text";
import type { House } from "../../rules/townMap";
import type { Folder } from "../folder";
import type { Lamp } from "../lights";
import type { SignPainter, SignStyle } from "../signs";

export interface Yard { folder: Folder; signs: SignPainter; lamps: Lamp[]; fuel: { x: number; y: number; z: number; wide: number; tall: number }[] }

const WALLS = ["#9ED8C4", "#8FBCEB", "#F3E6C8", "#F2A488", "#BBA8EC", "#EDF1F8", "#5FB1B4", "#F4D47C", "#D98A78", "#A7C98B"] as const;
const TRIMS = ["#FFFFFF", "#2F4A6E", "#3C6E71", "#5A4A7A", "#F7F3E8"] as const;
const ROOFS = ["#3D6FA5", "#2E8B87", "#5B5FA8", "#B5564A", "#48617A"] as const;
const AWNINGS = [["#2FA6A0", "#F5F7FA"], ["#3D7DD8", "#F5F7FA"], ["#F2B632", "#FFF6DC"], ["#E8618C", "#FFF0F4"], ["#6B5BD0", "#EFEBFF"], ["#4FAF5A", "#F2FBEF"]] as const;
const NEON: SignStyle[] = ["neonCyan", "neonPink", "neonGold", "neonMint", "neonViolet"];

interface Plan { house: House; yard: Yard; random: Random; wall: string; trim: string; w: number; d: number }

/** One window: frame, lit pane, cross bar and sill. `z` is the face of the wall. */
function pane({ yard: { folder }, random, trim }: Plan, x: number, y: number, z: number, w: number, h: number, look = 1): void {
  const out = look * 0.05;
  folder.box(x, y - 0.08, z + out * 0.4, w + 0.22, h + 0.18, 0.1, trim);
  folder.box(x, y, z + out, w, h, 0.08, "#ffffff", { stuff: 4 + random.next() * 0.98 });
  folder.box(x, y, z + out * 2, 0.05, h, 0.06, trim); folder.box(x, y + h * 0.6, z + out * 2, w, 0.05, 0.06, trim);
  folder.box(x, y - 0.16, z + out * 2.6, w + 0.36, 0.09, 0.26, trim);
}

function flowers(folder: Folder, random: Random, x: number, y: number, z: number, wide: number): void {
  folder.box(x, y, z, wide, 0.2, 0.26, "#8A5A3A");
  for (let at = -wide / 2 + 0.14; at < wide / 2; at += 0.24) { folder.ball(x + at, y + 0.27, z, 0.15, "#4FA05A"); folder.ball(x + at + 0.05, y + 0.38, z + 0.07, 0.07, random.pick(["#FF7FB0", "#FFD84A", "#FFFFFF", "#B48CFF"])); }
}

function balcony({ yard: { folder }, random, trim }: Plan, x: number, y: number, z: number, wide: number): void {
  folder.box(x, y, z + 0.5, wide, 0.12, 1, trim);
  for (let bar = -wide / 2 + 0.06; bar <= wide / 2; bar += 0.22) folder.box(x + bar, y + 0.12, z + 0.95, 0.03, 0.82, 0.03, "#33435E");
  for (const side of [-1, 1]) folder.box(x + (side * wide) / 2, y + 0.12, z + 0.5, 0.03, 0.82, 0.95, "#33435E");
  folder.box(x, y + 0.92, z + 0.95, wide + 0.05, 0.06, 0.07, "#33435E");
  if (random.chance(0.5)) flowers(folder, random, x, y + 0.12, z + 0.75, wide * 0.7);
}

/** Glass front, door, striped awning, name board and what stands on the pavement. */
function shopfront(plan: Plan, x: number, wide: number): void {
  const { yard, random, trim } = plan, { folder, signs, lamps } = yard, z = plan.d / 2, [one, two] = random.pick(AWNINGS), shop = random.pick(TEXT.shops);
  folder.box(x, 0, z + 0.03, wide, 0.5, 0.16, trim);
  folder.box(x - 0.5, 0.5, z + 0.03, wide - 1.5, 1.95, 0.08, "#ffffff", { stuff: 4.02 });
  for (let bar = x - wide / 2 + 0.25; bar < x + wide / 2 - 1; bar += 1.1) folder.box(bar, 0.5, z + 0.08, 0.07, 1.95, 0.07, trim);
  folder.box(x + wide / 2 - 0.62, 0, z + 0.06, 0.95, 2.4, 0.1, trim); folder.box(x + wide / 2 - 0.62, 0.55, z + 0.12, 0.66, 1.6, 0.06, "#ffffff", { stuff: 4.05 }); folder.ball(x + wide / 2 - 0.98, 1.1, z + 0.2, 0.05, "#F2C94C");
  // Goods behind the glass.
  for (let item = 0; item < 7; item += 1) folder.box(x - wide / 2 + 0.5 + (item * (wide - 2)) / 7, 0.55, z + 0.1, 0.32, random.range(0.2, 0.75), 0.04, random.pick(["#FF7F6A", "#4FA6E8", "#FFD45A", "#5CC48A", "#B78CF0"]));
  const stripes = Math.max(4, Math.round(wide / 0.55));
  for (let stripe = 0; stripe < stripes; stripe += 1) { const at = x - wide / 2 + ((stripe + 0.5) * wide) / stripes, color = stripe % 2 ? one : two; folder.box(at, 2.72, z + 0.62, wide / stripes, 0.05, 1.3, color, { pitch: 0.3 }); folder.box(at, 2.32, z + 1.23, wide / stripes, 0.22, 0.03, color); }
  const style = random.pick(NEON), out = place(plan, x, z + 0.17);
  signs.hang(shop, random.chance(0.55) ? style : random.pick(["shopBlue", "shopCream", "shopGreen"] as const), out.x, 3.42, out.z, out.yaw, Math.min(wide * 0.92, 4.6));
  const light = place(plan, x, z + 1); lamps.push({ x: light.x, y: 2.5, z: light.z, color: "#FFD9A0", kind: "bulb", power: 1.3, size: 0.9 });
  const fire = place(plan, x, z + 1.2); yard.fuel.push({ x: fire.x, y: 2.3, z: fire.z, wide: Math.min(3, wide), tall: 1.2 });
  if (random.chance(0.6)) for (const at of [x - wide / 2 + 0.35, x + 0.1]) { folder.post(at, 0, z + 0.55, 0.24, 0.42, 9, "#C9785A", { taper: 1.25 }); folder.ball(at, 0.72, z + 0.55, 0.36, "#3E9A5C", { tall: 1.2 }); }
}

/** From the frame of the house to the town, for things that are not part of the folded mesh. */
function place({ house }: Plan, x: number, z: number): { x: number; z: number; yaw: number } {
  return house.face === 0 ? { x: house.x + x, z: house.z + z, yaw: 0 } : { x: house.x - x, z: house.z - z, yaw: Math.PI };
}

function roofStuff({ yard: { folder }, random, w, d, house }: Plan): void {
  const top = house.high;
  if (random.chance(0.45)) { const x = random.range(-w / 4, w / 4); for (const a of [-0.45, 0.45]) for (const b of [-0.45, 0.45]) folder.box(x + a, top, -d / 5 + b, 0.08, 1, 0.08, "#5E6E86"); folder.post(x, top + 1, -d / 5, 0.72, 1.35, 12, "#B8C8DA", { stuff: 2 }); folder.post(x, top + 2.35, -d / 5, 0.76, 0.35, 12, "#7F93AC", { taper: 0.2 }); }
  if (random.chance(0.5)) { folder.box(w / 4, top, d / 6, 1.3, 0.85, 0.9, "#D5DEE8", { stuff: 2 }); folder.post(w / 4, top + 0.86, d / 6, 0.34, 0.06, 12, "#4B5A70"); }
  if (random.chance(0.4)) { folder.post(-w / 3, top, 0, 0.035, 3.2, 5, "#3A4660"); for (const y of [2.2, 2.6, 3]) folder.box(-w / 3, top + y, 0, 0.9 - (y - 2.2) * 0.5, 0.03, 0.03, "#3A4660"); }
  if (random.chance(0.45)) for (let plant = 0; plant < 4; plant += 1) { const x = -w / 2 + 0.7 + plant * 0.8; folder.box(x, top, d / 2 - 0.6, 0.6, 0.35, 0.5, "#A86A48"); folder.ball(x, top + 0.62, d / 2 - 0.6, 0.38, plant % 2 ? "#3E9A5C" : "#62B56A"); }
}

function shop(plan: Plan): void {
  const { yard: { folder }, random, wall, trim, w, d, house } = plan, z = d / 2;
  folder.box(0, 0, 0, w, house.high, d, wall, { stuff: 1 });
  shopfront(plan, 0, w - 0.7);
  folder.box(0, 3.02, z + 0.06, w + 0.08, 0.16, 0.3, trim);
  for (let floor = 1; floor < house.floors; floor += 1) {
    const y = 4.35 + (floor - 1) * 3.1, count = Math.max(2, Math.round(w / 2.6));
    for (const face of [1, -1]) for (let index = 0; index < count; index += 1) {
      const x = ((index + 0.5) / count - 0.5) * w * 0.94;
      pane(plan, x, y, face * z, 1.15, 1.5, face);
      if (face > 0 && random.chance(0.28)) balcony(plan, x, y - 0.32, z, 1.8);
      else if (face > 0 && random.chance(0.4)) flowers(folder, random, x, y - 0.3, z + 0.2, 1.1);
      if (random.chance(0.22)) { folder.box(x + 0.95, y - 0.1, face * (z + 0.28), 0.72, 0.5, 0.45, "#E3E9F0", { stuff: 2 }); folder.post(x + 0.95, y + 0.15, face * (z + 0.51), 0.17, 0.02, 10, "#3A4660", { pitch: Math.PI / 2 }); }
    }
    folder.box(0, y + 1.95, z + 0.03, w + 0.06, 0.1, 0.16, trim);
  }
  folder.box(0, house.high, 0, w + 0.24, 0.16, d + 0.24, trim);
  for (const face of [1, -1]) folder.box(0, house.high + 0.16, face * (z + 0.02), w + 0.2, 0.55, 0.16, wall);
  roofStuff(plan);
}

function glass(plan: Plan): void {
  const { yard: { folder, signs }, random, w, d, house } = plan, z = d / 2, dark = random.pick(["#2C4A6E", "#2F5E6B", "#41407A"]), line = random.pick(["#DDE8F4", "#B9D3EA"]);
  folder.box(0, 0, 0, w - 0.1, house.high, d - 0.1, dark);
  shopfront(plan, 0, w - 0.8);
  const columns = Math.max(3, Math.round(w / 1.5));
  for (let floor = 1; floor < house.floors; floor += 1) for (const face of [1, -1]) {
    const y = 3.75 + (floor - 1) * 3.1;
    for (let column = 0; column < columns; column += 1) folder.box(((column + 0.5) / columns - 0.5) * (w - 0.3), y, face * z, (w - 0.3) / columns - 0.12, 2.55, 0.08, "#ffffff", { stuff: 4 + random.next() * 0.98 });
    folder.box(0, y - 0.42, face * (z + 0.02), w, 0.34, 0.2, line, { stuff: 2 });
  }
  for (const side of [-1, 1]) folder.box((side * w) / 2, 0, 0, 0.18, house.high, d + 0.1, line, { stuff: 2 });
  folder.box(0, house.high, 0, w + 0.1, 0.5, d + 0.1, line, { stuff: 2 });
  if (random.chance(0.6)) { const at = place(plan, 0, z - 0.4); for (const side of [-1.6, 1.6]) folder.box(side, house.high + 0.5, z - 0.5, 0.1, 1.5, 0.1, "#3A4660"); signs.hang(random.pick(TEXT.offices), random.pick(NEON), at.x, house.high + 1.45, at.z, at.yaw, Math.min(5, w * 0.8)); }
  roofStuff({ ...plan, house: { ...house, high: house.high + 0.5 } });
}

function flats(plan: Plan): void {
  const { yard, random, wall, trim, w, d, house } = plan, { folder } = yard, z = d / 2, count = Math.max(2, Math.round(w / 3.2));
  folder.box(0, 0, 0, w, house.high, d, wall, { stuff: 1 });
  folder.box(0, 0, z + 0.05, 1.7, 2.7, 0.14, trim); folder.box(0, 0, z + 0.13, 1.3, 2.4, 0.06, "#ffffff", { stuff: 4.04 }); folder.box(0, 2.8, z + 0.6, 2.4, 0.14, 1.3, trim);
  for (const side of [-1, 1]) pane(plan, side * w * 0.33, 0.95, z, 1.5, 1.35);
  for (let floor = 1; floor < house.floors; floor += 1) for (const face of [1, -1]) for (let index = 0; index < count; index += 1) {
    const x = ((index + 0.5) / count - 0.5) * w * 0.96, y = 3.95 + (floor - 1) * 3.1;
    pane(plan, x - 0.45, y, face * z, 1.2, 1.6, face); pane(plan, x + 0.75, y, face * z, 0.75, 1.6, face);
    if (face < 0) continue;
    balcony(plan, x, y - 0.4, z, w / count - 0.5);
    if (random.chance(0.3)) { const line = place(plan, x, z + 0.8); for (let cloth = 0; cloth < 3; cloth += 1) folder.box(x - 0.7 + cloth * 0.65, y + 0.75, z + 0.85, 0.5, random.range(0.55, 0.85), 0.03, random.pick(["#FFFFFF", "#8FD0F0", "#FFC46A", "#F28BB0"])); yard.fuel.push({ x: line.x, y: y + 0.6, z: line.z, wide: 1.8, tall: 0.9 }); }
  }
  folder.box(0, house.high, 0, w + 0.3, 0.3, d + 0.3, trim);
  roofStuff({ ...plan, house: { ...house, high: house.high + 0.3 } });
}

function villa(plan: Plan): void {
  const { yard: { folder }, random, wall, trim, w, d, house } = plan, back = d * 0.72, z = back / 2, roof = random.pick(ROOFS), high = 0.4 + house.floors * 3;
  folder.at(0, 0, -(d - back) / 2, {}, () => {
    folder.box(0, 0, 0, w - 0.5, 0.4, back, "#8E9AAE"); folder.box(0, 0.4, 0, w - 0.7, high - 0.4, back - 0.2, wall, { stuff: 1 });
    folder.gable(0, high, 0, w + 0.3, 1.9, back + 0.9, roof, { stuff: 2 });
    folder.box(w * 0.25, high + 0.5, -back * 0.2, 0.6, 1.7, 0.6, "#B0604E");
    folder.box(-w * 0.2, 0.4, z, 1.15, 2.2, 0.14, trim); folder.box(-w * 0.2, 0.5, z + 0.06, 0.9, 2, 0.08, random.pick(["#2F6E8F", "#C4574A", "#3D8A5C"])); folder.box(-w * 0.2, 2.8, z + 0.5, 1.9, 0.12, 1.2, roof, { pitch: 0.18 });
    for (let floor = 0; floor < house.floors; floor += 1) for (const face of [1, -1]) for (const x of face > 0 && floor === 0 ? [w * 0.12, w * 0.32] : [-w * 0.25, w * 0.05, w * 0.32]) pane(plan, x, 1.3 + floor * 3, face * (z - 0.1), 1.05, 1.25, face);
  });
  // A small garden with a fence towards the street.
  const front = d / 2 - 0.15;
  for (let x = -w / 2 + 0.2; x < w / 2; x += 0.42) if (Math.abs(x + w * 0.2) > 0.7) folder.box(x, 0, front, 0.1, 0.85, 0.05, "#F7F9FC");
  for (const y of [0.25, 0.6]) for (const [from, to] of [[-w / 2 + 0.1, -w * 0.2 - 0.7], [-w * 0.2 + 0.7, w / 2 - 0.1]] as const) folder.box((from + to) / 2, y, front, to - from, 0.06, 0.04, "#F7F9FC");
  for (let bush = 0; bush < 5; bush += 1) { const x = random.range(-w / 2 + 0.6, w / 2 - 0.6); if (Math.abs(x + w * 0.2) > 0.9) { folder.ball(x, 0.4, front - 0.75, random.range(0.35, 0.6), random.pick(["#3E9A5C", "#5DB56B", "#2F8A6A"])); if (bush % 2) folder.ball(x + 0.2, 0.72, front - 0.55, 0.14, random.pick(["#FF8FB8", "#FFE06A", "#FFFFFF"])); } }
}

/** A house at a street corner also has a face to the side, and a tall neon sign on its edge. */
function sides(plan: Plan, end: number): void {
  const { yard: { folder, signs }, random, w, d, house } = plan;
  folder.at((end * w) / 2, 0, 0, { yaw: (end * Math.PI) / 2 }, () => {
    for (let floor = house.style === "villa" ? 9 : 1; floor < house.floors; floor += 1) for (let index = 0; index < Math.max(2, Math.round(d / 3.4)); index += 1) { const count = Math.max(2, Math.round(d / 3.4)); pane(plan, ((index + 0.5) / count - 0.5) * d * 0.9, 4.25 + (floor - 1) * 3.1, 0, 1.15, 1.5); }
  });
  if (house.style === "villa" || house.floors < 3) return;
  const at = place(plan, (end * w) / 2 - end * 0.3, d / 2 + 0.55);
  signs.hang(random.pick(TEXT.tall), random.pick(["tallNeon", "tallCyan", "tallGold"] as const), at.x, 6.3, at.z, Math.PI / 2, 0.85);
  folder.box((end * w) / 2 - end * 0.3, 8.05, d / 2 + 0.35, 0.05, 0.06, 0.9, "#33435E");
}

export function buildHouse(house: House, yard: Yard, ends: readonly number[]): void {
  const random = createRandom(house.seed), plan: Plan = { house, yard, random, wall: random.pick(WALLS), trim: random.pick(TRIMS), w: house.halfX * 2, d: house.halfZ * 2 };
  yard.folder.at(house.x, 0, house.z, { yaw: house.face === 0 ? 0 : Math.PI }, () => {
    if (house.style === "glass") glass(plan); else if (house.style === "flats") flats(plan); else if (house.style === "villa") villa(plan); else shop(plan);
    for (const end of ends) sides(plan, house.face === 0 ? end : -end);
  });
}
