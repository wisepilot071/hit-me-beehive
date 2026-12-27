import type { SignStyle } from "../signs";
import { clutterFree, rows, stall, windowFrames, wires, word, type HouseLook, type Word } from "./parts";
import type { StageBuilder } from "./scenery";

const LOOK: HouseLook = {
  walls: ["#6A6478", "#5C5870", "#767084", "#544E66"], trim: "#4A4658", roof: "#2A2634", arcade: false, floors: [2, 3], lamp: "#FF3D9A",
  shops: ["openLate", "juice", "songs", "lanterns", "tea", "rings", "sugar"], signs: ["neonPink", "neonCyan", "neonGold"],
};

const TRADES: [Word, SignStyle, [string, string], string[]][] = [
  ["sausage", "neonPink", ["#C4281C", "#E6D9BC"], ["#A83A24", "#C85A30", "#8A2A1C"]],
  ["sugar", "neonGold", ["#D98A2B", "#E6D9BC"], ["#E8A317", "#F0C04A", "#C87A1A"]],
  ["fish", "neonCyan", ["#2F7DA8", "#E6D9BC"], ["#E0581E", "#F08A3A", "#8AD8F0"]],
  ["dye", "neonCyan", ["#3E8A66", "#E6D9BC"], ["#3E8A66", "#2F5DA8", "#8A3A8E"]],
  ["rings", "neonPink", ["#7A3AA8", "#E6D9BC"], ["#FF7CC0", "#8AF0FF", "#FFE08A"]],
  ["lanterns", "neonGold", ["#C4281C", "#E8A317"], ["#FFC21A", "#E03A2A", "#FFC21A"]],
  ["juice", "neonPink", ["#4AA83A", "#E6D9BC"], ["#7AD04A", "#F0A03A", "#E04A6A"]],
];

/** Night Market: striped awnings, bare bulbs and steam over a wet street. */
export const market: StageBuilder = (scenery) => {
  const { folder, layout, random, lamps, signs } = scenery, edge = scenery.stage.width / 2 + 2.4, end = layout.end.z - 14;
  scenery.floor = "asphalt";
  scenery.area = { x: 0, z: end / 2 + 8, width: 26, depth: -end + 26 };
  rows(scenery, LOOK, edge, 14, end, [4.5, 6.5]);
  windowFrames(scenery);
  wires(scenery, edge, 2, end, 10, "#FFC21A", true);
  let trade = 0;
  const nearWindow = (z: number) => layout.stations.some(({ slots }) => slots.some((slot) => Math.abs(slot.wallZ - z) < 3));
  for (let z = -3; z > end + 8; z -= 3.7) for (const side of [-1, 1]) {
    if (!clutterFree(scenery, z) || nearWindow(z)) continue;
    const [sign, style, stripes, goods] = TRADES[trade++ % TRADES.length]!;
    stall(scenery, side * (scenery.stage.width / 2 + 0.85), z, sign, style, stripes, goods);
    if (random.chance(0.5)) scenery.crowd.push({ x: side * (scenery.stage.width / 2 - 0.4), y: 0, z: z + 1.7, yaw: side < 0 ? Math.PI / 2 : -Math.PI / 2 });
  }
  // Dye vats and a small singing stage.
  for (let vat = 0; vat < 3; vat += 1) { folder.post(-5.7, 0, -106 - vat * 1.5, 0.62, 0.9, 11, "#6A4A34", { crook: 0.03 }); folder.post(-5.7, 0.86, -106 - vat * 1.5, 0.55, 0.05, 11, ["#3E8A66", "#2F5DA8", "#8A2A6A"][vat]!, { glow: 0.5 }); }
  folder.box(6.3, 0, -170, 2.4, 0.7, 4.4, "#4A2A6A", { crook: 0.04 }); folder.box(7.5, 0.7, -170, 0.2, 3, 4.4, "#8A2A5A", { crook: 0.05, parts: 3 });
  folder.post(5.7, 0.7, -170, 0.03, 1.3, 5, "#C8CCD0"); folder.ball(5.7, 2.05, -170, 0.08, "#E0E4E8");
  signs.hang(word("songs"), "neonPink", 7.36, 3.1, -170, -Math.PI / 2, 3);
  for (let bulb = 0; bulb < 8; bulb += 1) lamps.push({ x: 5.2, y: 0.75, z: -172 + bulb * 0.56, color: bulb % 2 ? "#FF3D9A" : "#29D3E8", kind: "bulb", power: 0.7, size: 0.6 });
  for (const { arena } of layout.stations) for (const side of [-1, 1]) {
    scenery.lineUp(side * (scenery.stage.width / 2 + 0.3), arena.z + 9, arena.z - 7, 0, 1.7, 3);
    for (let z = arena.z + 6; z > arena.z - 8; z -= 6) lamps.push({ x: side * (edge - 0.4), y: 4.2, z, color: z % 12 > -6 ? "#FF3D9A" : "#29D3E8", kind: "tube", power: 1.1 });
  }
};
