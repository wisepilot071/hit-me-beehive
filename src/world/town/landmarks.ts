import type { Random } from "../../core/random";
import { TEXT } from "../../data/text";
import type { Block, TownMap } from "../../rules/townMap";
import type { Yard } from "./houses";

const WHITE = "#F4F7FF", NAVY = "#24406B", GOLD = "#F2C94C", TEAL = "#2E9E98", BLUE = "#3D7DD8";
interface Site extends Yard { block: Block; random: Random }

function windowsRow({ folder, random }: Site, y: number, z: number, from: number, to: number, count: number, w = 1.2, h = 1.7): void {
  for (let index = 0; index < count; index += 1) { const x = from + ((index + 0.5) * (to - from)) / count; folder.box(x, y - 0.1, z, w + 0.24, h + 0.22, 0.1, WHITE); folder.box(x, y, z + 0.06, w, h, 0.06, "#ffffff", { stuff: 4 + random.next() * 0.6 }); folder.box(x, y, z + 0.1, 0.05, h, 0.05, WHITE); }
}

/** A curved roof in blue glazed tiles with raised corners. */
function pagodaRoof({ folder }: Site, y: number, w: number, d: number, color: string): void {
  folder.box(0, y, 0, w + 1.6, 0.22, d + 1.6, NAVY); folder.gable(0, y + 0.22, 0, w + 1.8, 1.9, d + 1.8, color, { stuff: 2 }); folder.box(0, y + 2.02, 0, w + 0.6, 0.24, 0.3, GOLD, { glow: 0.15 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (let curl = 0; curl < 3; curl += 1) folder.box(a * (w / 2 + 0.8 + curl * 0.22), y + 0.12 + curl * curl * 0.13, b * (d / 2 + 0.8), 0.32, 0.2, 0.32, curl === 2 ? GOLD : color, { roll: a * (0.2 + curl * 0.25) });
}

function temple(site: Site): void {
  const { folder, signs, lamps, block } = site;
  folder.at(block.x, 0, block.z0 + 2.4, {}, () => {
    folder.box(0, 0, 0, 18.4, 0.5, 4.4, "#C9D4EA"); folder.box(0, 0.5, -0.8, 17, 4.4, 2.4, "#E9EEF9");
    for (let column = 0; column < 7; column += 1) { folder.post(-8.1 + column * 2.7, 0.5, 1.5, 0.24, 4.4, 12, TEAL); folder.box(-8.1 + column * 2.7, 4.6, 1.5, 0.7, 0.34, 0.7, GOLD, { glow: 0.1 }); }
    folder.box(0, 0.5, 0.43, 3.2, 3.6, 0.1, "#FFE2A0", { glow: 0.55 });
    pagodaRoof(site, 4.9, 17, 4, "#3C8FB8"); folder.at(0, 1.9, -0.2, {}, () => pagodaRoof(site, 5, 10, 2.6, "#3C8FB8"));
  });
  signs.hang(TEXT.landmarks.temple, "neonGold", block.x, 4.35, block.z0 + 4.2, 0, 4.4);
  for (const x of [-7, -3.6, 3.6, 7]) lamps.push({ x: block.x + x, y: 3.6, z: block.z0 + 4.3, color: "#FFD36A", kind: "lantern", power: 1, size: 1.3 });
}

function market(site: Site): void {
  const { folder, signs, lamps, block, random } = site, stripes = [["#2FA6A0", "#FFFFFF"], ["#3D7DD8", "#FFFFFF"], ["#F2B632", "#FFF6DC"], ["#E8618C", "#FFFFFF"], ["#7A68D8", "#FFFFFF"], ["#4FAF5A", "#FFFFFF"]] as const;
  for (let stall = 0; stall < 6; stall += 1) folder.at(block.x - 10 + stall * 4, 0, block.z0 + 2.2, {}, () => {
    const [one, two] = stripes[stall]!;
    for (const a of [-1.6, 1.6]) for (const b of [-0.9, 1.1]) folder.post(a, 0, b, 0.05, 2.7, 6, WHITE);
    folder.box(0, 0, 0.5, 3.3, 0.9, 0.9, "#C98A52"); folder.box(0, 0.9, 0.5, 3.45, 0.07, 1.05, "#F0D8A8");
    for (let strip = 0; strip < 8; strip += 1) { folder.box(-1.6 + strip * 0.457, 2.72, 0.3, 0.457, 0.05, 2.5, strip % 2 ? one : two, { pitch: 0.18 }); folder.box(-1.6 + strip * 0.457, 2.25, 1.53, 0.457, 0.26, 0.03, strip % 2 ? one : two); }
    for (let good = 0; good < 15; good += 1) folder.ball(-1.45 + (good % 8) * 0.41, 1.07, 0.3 + Math.floor(good / 8) * 0.4, 0.15, random.pick(["#FF7F4A", "#FFD45A", "#6FCF6A", "#E8507A", "#B58CFF", "#5CC8F0"]));
    lamps.push({ x: block.x - 10 + stall * 4, y: 2.4, z: block.z0 + 3, color: "#FFE0A8", kind: "bulb", power: 1.4, size: 1.1 });
  });
  signs.hang(TEXT.landmarks.market, "neonPink", block.x, 5.2, block.z0 + 1.5, 0, 7); for (const side of [-1, 1]) folder.post(block.x + side * 3.4, 0, block.z0 + 1.3, 0.1, 6, 8, NAVY);
}

function park(site: Site): void {
  const { folder, block } = site;
  // An open pavilion behind the tower.
  folder.at(block.x + 11, 0, block.z0 + 9, {}, () => { folder.post(0, 0, 0, 3, 0.35, 8, "#C9D4EA"); for (let leg = 0; leg < 8; leg += 1) { const angle = (leg / 8) * 6.283 + 0.39; folder.post(Math.sin(angle) * 2.6, 0.35, Math.cos(angle) * 2.6, 0.11, 2.8, 8, TEAL); } folder.post(0, 3.15, 0, 3.4, 1.7, 8, "#3C8FB8", { taper: 0.06 }); folder.ball(0, 4.9, 0, 0.22, GOLD, { glow: 0.4 }); });
}

function facade(site: Site, w: number, high: number, wall: string, roof: string, floors: number): void {
  const { folder, block } = site;
  folder.at(block.x, 0, block.z0 + 2.2, {}, () => {
    folder.box(0, 0, 0, w, high, 3.6, wall, { stuff: 1 }); folder.box(0, 0, 0.1, w + 0.2, 0.7, 3.7, "#8E9AB8"); folder.box(0, high, 0, w + 0.5, 0.4, 4.1, roof);
    for (let floor = 0; floor < floors; floor += 1) { windowsRow(site, 1.3 + floor * 3, 1.82, -w / 2 + 0.6, -2.2, Math.floor((w / 2 - 2.6) / 2)); windowsRow(site, 1.3 + floor * 3, 1.82, 2.2, w / 2 - 0.6, Math.floor((w / 2 - 2.6) / 2)); folder.box(0, 3.9 + floor * 3, 1.84, w, 0.16, 0.14, roof); }
    folder.box(0, 0, 1.9, 3.6, 3.3, 0.24, WHITE); for (const side of [-0.75, 0.75]) folder.box(side, 0.1, 2.02, 1.3, 2.8, 0.06, "#ffffff", { stuff: 4.03 });
  });
}

function clock({ folder }: Site, x: number, y: number, z: number, r: number): void {
  folder.post(x, y, z, r + 0.18, 0.12, 24, GOLD, { pitch: Math.PI / 2, glow: 0.2 }); folder.post(x, y, z + 0.06, r, 0.12, 24, "#FFF8E4", { pitch: Math.PI / 2, glow: 0.8 });
  for (let hour = 0; hour < 12; hour += 1) folder.at(x, y, z + 0.2, { roll: (hour / 12) * 6.283 }, () => folder.box(0, r * 0.74, 0, 0.08, r * 0.18, 0.03, NAVY));
  folder.at(x, y, z + 0.22, { roll: 0.55 }, () => folder.box(0, 0, 0, 0.12, r * 0.55, 0.03, NAVY)); folder.at(x, y, z + 0.24, { roll: -1.9 }, () => folder.box(0, 0, 0, 0.08, r * 0.8, 0.03, NAVY));
}

function station(site: Site): void {
  const { folder, signs, block } = site;
  facade(site, 28, 6.6, "#F3E6C8", TEAL, 2);
  folder.at(block.x, 0, block.z0 + 2.2, {}, () => { folder.box(0, 6.6, 0, 6, 3.4, 3.8, "#F3E6C8", { stuff: 1 }); folder.gable(0, 10, 0, 6.8, 2, 4.6, TEAL, { stuff: 2 }); });
  clock(site, block.x, 8.4, block.z0 + 4.12, 1.15); signs.hang(TEXT.landmarks.station, "shopBlue", block.x, 5.9, block.z0 + 4.35, 0, 6);
}

function school(site: Site): void {
  const { folder, signs, block } = site;
  facade(site, 26, 9.6, "#9ED8E8", NAVY, 3); signs.hang(TEXT.landmarks.school, "shopCream", block.x, 3.95, block.z0 + 4.3, 0, 5.4);
  folder.post(block.x - 14.6, 0, block.z0 + 5.5, 0.07, 9, 8, WHITE); folder.box(block.x - 13.7, 7.7, block.z0 + 5.5, 1.7, 1, 0.04, BLUE);
  for (const side of [-1, 1]) { const x = block.x + side * 14.4; folder.post(x, 0, block.z + 9, 0.08, 3.1, 8, NAVY); folder.box(x - side * 0.5, 2.7, block.z + 9, 0.08, 1.1, 1.8, WHITE); folder.post(x - side * 0.85, 2.85, block.z + 9, 0.26, 0.04, 14, "#FF7F4A"); }
}

function cinema(site: Site): void {
  const { folder, signs, lamps, block } = site;
  folder.at(block.x, 0, block.z0 + 2.2, {}, () => {
    folder.box(0, 0, 0, 24, 10.5, 3.6, "#4A3F9A", { stuff: 1 }); folder.box(0, 3.5, 2.2, 15, 1.5, 2, "#2A2360"); folder.box(0, 3.62, 3.24, 14.4, 1.2, 0.05, "#FFF3D0", { glow: 0.9 });
    for (let rib = 0; rib < 9; rib += 1) { const x = -10.4 + rib * 2.6; if (Math.abs(x) > 2.4) folder.box(x, 5.4, 1.86, 0.4, 5.4, 0.3, "#8F7CF0", { glow: 0.35 }); }
    folder.box(0, 5.2, 1.9, 4, 8, 0.6, "#2A2360"); for (let bulb = 0; bulb < 15; bulb += 1) for (const side of [-1, 1]) folder.ball(side * 1.9, 5.5 + bulb * 0.53, 2.28, 0.1, bulb % 2 ? "#5CE0FF" : "#FF8AD0", { glow: 1.6 });
    for (const x of [-9, -6, 6, 9]) { folder.box(x, 0.6, 1.86, 1.9, 2.6, 0.08, GOLD); folder.box(x, 0.7, 1.92, 1.7, 2.4, 0.05, x < 0 ? "#38B8D8" : "#F0709A", { glow: 0.5 }); }
    for (const x of [-2.6, 0, 2.6]) folder.box(x, 0, 1.9, 2, 2.9, 0.08, "#ffffff", { stuff: 4.02 });
  });
  signs.hang("CINEMA", "tallCyan", block.x, 9.3, block.z0 + 4.45, 0, 1.75); signs.hang(TEXT.landmarks.cinema, "neonCyan", block.x, 4.25, block.z0 + 5.5, 0, 8);
  for (let light = -3; light <= 3; light += 1) lamps.push({ x: block.x + light * 2, y: 3.3, z: block.z0 + 4.6, color: light % 2 ? "#FFC4E8" : "#A8EEFF", kind: "bulb", power: 1.2, size: 1 });
}

function harbour(site: Site): void {
  const { folder, signs, block, random } = site;
  folder.at(block.x, 0, block.z0 + 2, {}, () => {
    for (const [x, color] of [[-7.4, "#E8806A"], [0, "#4FA6C8"], [7.4, "#F0C45A"]] as const) { folder.box(x, 0, 0, 7.1, 4.6, 3.2, color, { stuff: 2 }); folder.gable(x, 4.6, 0, 7.4, 1.9, 3.8, NAVY, { stuff: 2 }); folder.box(x, 0, 1.62, 3.2, 3.2, 0.08, WHITE, { stuff: 2 }); folder.box(x, 3.5, 1.64, 1.3, 0.8, 0.06, "#ffffff", { stuff: 4.1 }); }
  });
  signs.hang(TEXT.landmarks.harbour, "neonMint", block.x, 4.35, block.z0 + 3.75, 0, 5.4);
  // Containers and crates at the edges of the quay.
  for (const [x, z, color] of [[-14.6, 3, "#E8806A"], [-14.6, 9.5, "#3FB8A8"], [14.6, 4, "#5B8DE8"], [14.6, 10.5, "#F0C45A"]] as const) { folder.box(block.x + x, 0, block.z + z, 2.3, 2.4, 5.4, color, { stuff: 2 }); if (random.chance(0.5)) folder.box(block.x + x, 2.4, block.z + z + 0.3, 2.3, 2.4, 5.4, "#EDF1F8", { stuff: 2 }); }
}

function hall(site: Site): void {
  const { folder, signs, lamps, block } = site;
  folder.at(block.x, 0, block.z0 + 3.2, {}, () => {
    folder.box(0, 0, 0, 24.4, 0.8, 5.8, "#C9D4EA"); folder.box(0, 0.8, -0.4, 23.4, 8.2, 4.6, WHITE, { stuff: 1 }); folder.box(0, 9, 0, 24.6, 0.5, 5.9, "#B9C8E6");
    for (let floor = 0; floor < 2; floor += 1) { windowsRow(site, 1.8 + floor * 3.9, 1.96, -11.2, -4.6, 3, 1.4, 2.4); windowsRow(site, 1.8 + floor * 3.9, 1.96, 4.6, 11.2, 3, 1.4, 2.4); }
    for (let column = 0; column < 6; column += 1) { const x = -4 + column * 1.6; folder.post(x, 0.8, 2.4, 0.3, 7.2, 14, WHITE); folder.box(x, 8, 2.4, 0.85, 0.3, 0.85, GOLD, { glow: 0.1 }); }
    folder.box(0, 8.3, 1.6, 9.6, 0.7, 2.6, WHITE); folder.gable(0, 9, 1.6, 10.2, 2, 3, "#3D6FA5", { stuff: 2 }); folder.box(0, 0.8, 1.98, 2.6, 4, 0.1, "#ffffff", { stuff: 4.02 });
    folder.box(0, 9.5, -0.6, 4.4, 8, 4, WHITE, { stuff: 1 }); folder.box(0, 17.5, -0.6, 5, 0.4, 4.6, "#B9C8E6"); folder.post(0, 17.9, -0.6, 2.6, 4.6, 4, "#3D6FA5", { taper: 0.03, yaw: Math.PI / 4 }); folder.ball(0, 22.6, -0.6, 0.25, GOLD, { glow: 0.8 });
    for (const x of [-9, 9]) { folder.post(x, 9.5, 0, 1.6, 2, 12, WHITE); folder.post(x, 11.5, 0, 1.8, 1.8, 12, "#3D6FA5", { taper: 0.05 }); }
  });
  clock(site, block.x, 14.6, block.z0 + 4.65, 1.5); signs.hang(TEXT.landmarks.hall, "neonGold", block.x, 8.65, block.z0 + 6.2, 0, 5);
  for (const x of [-10, -6, 6, 10]) lamps.push({ x: block.x + x, y: 4, z: block.z0 + 7, color: "#FFE6B0", kind: "street", power: 1, size: 0.6 });
}

export function buildLandmarks(map: TownMap, yard: Yard, random: Random): void {
  for (const block of map.blocks) {
    const site: Site = { ...yard, block, random };
    ({ temple, market, park, station, school, cinema, harbour, hall, shops: () => undefined, homes: () => undefined })[block.kind](site);
    if (["shops", "homes"].includes(block.kind)) continue;
    // Tall pennants at the corners of every square, each square in its own colours.
    for (const [x, z] of [[block.x0 + 1.4, block.z1 - 6], [block.x1 - 1.4, block.z1 - 6]] as const) { yard.folder.post(x, 0, z, 0.06, 5.6, 7, NAVY); yard.signs.hang(random.pick(["BRAVE", "PEACE", "JOY", "LUCK"]), random.pick(["tallCyan", "tallGold", "tallNeon"] as const), x + (x < block.x ? 0.6 : -0.6), 3.7, z, 0, 0.9); yard.fuel.push({ x: x + (x < block.x ? 0.6 : -0.6), y: 1.9, z: z + 0.3, wide: 0.9, tall: 2.6 }); }
  }
}
