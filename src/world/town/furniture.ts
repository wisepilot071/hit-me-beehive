import type { Random } from "../../core/random";
import type { TownMap } from "../../rules/townMap";
import type { Yard } from "./houses";

const PAINT = ["#3D7DD8", "#F2B632", "#E8EEF5", "#3FB8A8", "#E8618C", "#7A68D8", "#F0803C"] as const;

function car({ folder }: Yard, x: number, z: number, yaw: number, paint: string, van: boolean): void {
  folder.at(x, 0, z, { yaw }, () => {
    for (const a of [-0.82, 0.82]) for (const b of [-1.25, 1.25]) { folder.post(a - Math.sign(a) * 0.1, 0.34, b, 0.34, 0.2, 14, "#1B2030", { roll: Math.PI / 2 }); folder.post(a + Math.sign(a) * 0.02 - (a > 0 ? 0 : 0), 0.34, b, 0.17, 0.02, 10, "#C9D4E2", { roll: Math.PI / 2 }); }
    folder.box(0, 0.32, 0, 1.72, 0.55, 4, paint, { stuff: 2 }); folder.box(0, 0.24, 0, 1.6, 0.16, 4.1, "#222A3C");
    if (van) { folder.box(0, 0.87, 0.35, 1.7, 1.05, 3.2, paint, { stuff: 2 }); folder.box(0, 1.1, -1.28, 1.5, 0.62, 0.08, "#ffffff", { stuff: 3, pitch: -0.2 }); }
    else { folder.box(0, 0.87, 0.15, 1.52, 0.58, 2.1, "#20304A", { taper: 0.82, stuff: 3 }); folder.box(0, 1.43, 0.15, 1.2, 0.06, 1.6, paint); for (const b of [-0.85, 0.15, 1.12]) folder.box(0, 0.9, b, 1.5, 0.54, 0.07, paint, { taper: 0.82 }); }
    for (const a of [-0.6, 0.6]) { folder.box(a, 0.6, -2.02, 0.34, 0.16, 0.06, "#FFF6D8", { glow: 0.9 }); folder.box(a, 0.62, 2.02, 0.34, 0.13, 0.06, "#FF5A5A", { glow: 0.7 }); }
    folder.box(0, 0.42, -2.03, 0.6, 0.14, 0.05, "#E8EEF5"); folder.box(0, 0.42, 2.03, 0.5, 0.14, 0.05, "#FFE27A");
    for (const a of [-0.95, 0.95]) folder.box(a, 0.95, -0.75, 0.16, 0.13, 0.1, paint);
  });
}

/** A tall lamp with a curved arm and two flower baskets. */
function lamp({ folder, lamps }: Yard, x: number, z: number, yaw: number, index: number): void {
  folder.at(x, 0, z, { yaw }, () => {
    folder.post(0, 0, 0, 0.16, 0.5, 10, "#24406B"); folder.post(0, 0.5, 0, 0.07, 4.3, 8, "#2F527F"); folder.post(0, 2.7, 0, 0.11, 0.08, 10, "#F2C94C");
    folder.bar([0, 4.75, 0], [0, 5.15, -0.6], 0.09, "#2F527F"); folder.bar([0, 5.15, -0.6], [0, 5.1, -1.35], 0.09, "#2F527F");
    folder.box(0, 4.95, -1.45, 0.34, 0.16, 0.7, "#24406B"); folder.box(0, 4.91, -1.45, 0.26, 0.05, 0.58, "#FFF1CC", { glow: 1.8 });
    if (index % 2) for (const side of [-1, 1]) { folder.bar([0, 3.1, 0], [side * 0.42, 3.1, 0], 0.04, "#2F527F"); folder.ball(side * 0.45, 2.86, 0, 0.26, "#4FA05A"); for (let petal = 0; petal < 5; petal += 1) folder.ball(side * 0.45 + Math.sin(petal * 1.3) * 0.2, 2.9 + (petal % 2) * 0.1, Math.cos(petal * 1.3) * 0.2, 0.07, ["#FF7FB0", "#FFE06A", "#B48CFF"][petal % 3]!); }
  });
  lamps.push({ x: x + Math.sin(yaw) * -1.45, y: 4.85, z: z + Math.cos(yaw) * -1.45, color: "#FFE2AE", kind: "street", power: 1.25, size: 0.9 });
}

function bench({ folder }: Yard, x: number, z: number, yaw: number): void {
  folder.at(x, 0, z, { yaw }, () => {
    for (let slat = 0; slat < 4; slat += 1) folder.box(0, 0.44, -0.2 + slat * 0.14, 1.7, 0.05, 0.11, "#C98A52");
    for (let slat = 0; slat < 3; slat += 1) folder.box(0, 0.62 + slat * 0.15, 0.3 + slat * 0.03, 1.7, 0.11, 0.05, "#C98A52");
    for (const side of [-0.7, 0.7]) { folder.box(side, 0, 0, 0.07, 0.44, 0.5, "#2F527F"); folder.box(side, 0.44, 0.3, 0.07, 0.55, 0.07, "#2F527F"); }
  });
}

function trafficLight({ folder }: Yard, x: number, z: number, yaw: number, way: number): void {
  folder.at(x, 0, z, { yaw }, () => {
    folder.post(0, 0, 0, 0.09, 3.9, 8, "#33435E"); folder.box(0, 3, -0.16, 0.36, 1, 0.26, "#1B2438");
    [["#FF5A5A", 0.72], ["#FFC94A", 0.42], ["#4DF0A0", 0.12]].forEach(([color, y], index) => folder.post(0, 3 + (y as number), -0.33, 0.1, 0.06, 12, color as string, { pitch: Math.PI / 2, glow: index === way * 2 ? 1.6 : 0.05 }));
    folder.box(0, 2.1, -0.12, 0.3, 0.36, 0.16, "#1B2438"); folder.box(0, 2.16, -0.21, 0.16, 0.22, 0.03, way ? "#4DF0A0" : "#FF5A5A", { glow: 1.2 });
  });
}

/** Everything that stands in the streets. Its places come from the rules, so that nobody walks through it. */
export function furnish(map: TownMap, yard: Yard, random: Random): void {
  const { folder } = yard;
  map.lamps.forEach(({ x, z, yaw }, index) => lamp(yard, x, z, yaw, index));
  for (const { x, z, yaw, kind } of map.cars) car(yard, x, z, yaw, PAINT[(kind * 3 + Math.floor(Math.abs(x))) % PAINT.length]!, kind === 4);
  for (const block of map.blocks) {
    [[block.x0 + 0.5, block.z0 + 0.5, Math.PI, 0], [block.x1 - 0.5, block.z1 - 0.5, 0, 0], [block.x0 + 0.5, block.z1 - 0.5, Math.PI / 2, 1], [block.x1 - 0.5, block.z0 + 0.5, -Math.PI / 2, 1]].forEach(([x, z, yaw, way]) => trafficLight(yard, x!, z!, yaw!, way!));
    // Small things on the pavement: bins, post boxes, hydrants, benches.
    for (const [z, face] of [[block.z0 + 1.7, 0], [block.z1 - 1.7, Math.PI]] as const) {
      const x = random.range(block.x0 + 6, block.x1 - 6);
      if (!map.houses.some((house) => Math.abs(house.x - x) < house.halfX + 0.8 && Math.abs(house.z - z) < house.halfZ + 0.5)) bench(yard, x, z, face);
      const at = x + 2.4; folder.post(at, 0, z - (face ? -0.6 : 0.6), 0.2, 0.75, 12, "#3FB8A8", { taper: 1.12 }); folder.post(at, 0.75, z - (face ? -0.6 : 0.6), 0.25, 0.08, 12, "#24406B");
      const post = x - 2.6; folder.box(post, 0, z - (face ? -0.6 : 0.6), 0.42, 1, 0.36, "#F2B632"); folder.box(post, 1, z - (face ? -0.6 : 0.6), 0.48, 0.12, 0.42, "#24406B");
    }
  }
  // Cables from roof to roof across the avenues, with small coloured lamps like a string of pearls.
  const pearls = ["#5CE0FF", "#FFD45A", "#FF8AC0", "#8AF0A8", "#B79CFF"];
  for (const [x, half] of [[-47, 5], [-3, 5], [43, 5]] as const) for (let z = -80; z < 80; z += 11) {
    if (Math.abs(((z + 92) % 46) - 23) > 15) continue;
    const from: [number, number, number] = [x - half - 1, 6.6, z], to: [number, number, number] = [x + half + 1, 6.6, z + 1.5];
    folder.rope(from, to, 1, 0.03, "#22304A", 9);
    for (let pearl = 1; pearl < 9; pearl += 1) { const t = pearl / 9; yard.lamps.push({ x: from[0] + (to[0] - from[0]) * t, y: 6.52 - Math.sin(t * Math.PI), z: from[2] + 1.5 * t, color: pearls[(pearl + Math.abs(Math.round(z))) % pearls.length]!, kind: "bulb", power: 0.55, size: 0.8 }); }
  }
}
