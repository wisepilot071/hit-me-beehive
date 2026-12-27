import { BLOCKS, EDGE, ROAD, TOWERS, XS, ZS, type BlockKind } from "../data/town";
import { createRandom, type Random } from "../core/random";
import { distance, type Spot } from "./geometry";

/** Something nobody can walk through. `high` is only for drawing and for rockets. */
export interface Solid { x: number; z: number; halfX: number; halfZ: number; high: number }
export type HouseStyle = "shop" | "flats" | "glass" | "villa" | "corner";
export interface House extends Solid { style: HouseStyle; seed: number; /** The side with the door: 0 south, 1 east, 2 north, 3 west. */ face: number; floors: number }
export interface Block { kind: BlockKind; row: number; column: number; x0: number; x1: number; z0: number; z1: number; x: number; z: number }
export interface Plaza extends Spot { index: number; block: Block; tower: Spot; reach: number }
interface Joint extends Spot { ways: { to: number; far: number }[] }

export interface TownMap {
  blocks: Block[];
  houses: House[];
  solids: Solid[];
  plazas: Plaza[];
  joints: Joint[];
  trees: (Spot & { size: number; kind: number })[];
  lamps: (Spot & { yaw: number })[];
  cars: (Spot & { yaw: number; kind: number })[];
  bikes: (Spot & { yaw: number })[];
  signals: (Spot & { yaw: number; way: number })[];
  benches: (Spot & { yaw: number })[];
  spawn: Spot;
  /** Moves a round body out of every wall. */
  free(spot: Spot, radius: number): boolean;
  /** Corner points from one place to another. `taste` makes everybody choose a different way. */
  route(from: Spot, to: Spot, taste?: (joint: number, next: number) => number): Spot[];
  nearest(spot: Spot): number;
}

const OPEN: ReadonlySet<BlockKind> = new Set<BlockKind>(["temple", "market", "park", "station", "school", "cinema", "harbour", "hall"]);
const CELL = 12;
const keyOf = (x: number, z: number): number => (Math.floor(x / CELL) + 50) * 200 + Math.floor(z / CELL) + 50;

function buildBlocks(): Block[] {
  return BLOCKS.flatMap((line, row) => line.map((kind, column) => {
    const x0 = XS[column]! + ROAD.half, x1 = XS[column + 1]! - ROAD.half, z0 = ZS[row]! + ROAD.half, z1 = ZS[row + 1]! - ROAD.half;
    return { kind, row, column, x0, x1, z0, z1, x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
  }));
}

/** Houses stand in a ring around the block and leave an alley through its middle. */
function fillBlock(block: Block, random: Random): House[] {
  const houses: House[] = [], inset = ROAD.pavement, left = block.x0 + inset, right = block.x1 - inset, deep = (block.z1 - block.z0) / 2 - inset - ROAD.alley;
  for (const south of [true, false]) {
    let x = left;
    while (x < right - 3) {
      let wide = random.range(6.2, 10.5);
      if (right - x - wide < 5) wide = right - x;
      const end = x === left || x + wide >= right - 0.1, style: HouseStyle = block.kind === "homes" ? random.pick(["villa", "flats", "shop"] as const) : end ? "corner" : random.pick(["shop", "shop", "glass", "flats"] as const);
      const floors = { shop: 2 + random.int(3), flats: 4 + random.int(3), glass: 5 + random.int(4), villa: 1 + random.int(2), corner: 3 + random.int(2) }[style];
      houses.push({ x: x + wide / 2, z: south ? block.z1 - inset - deep / 2 : block.z0 + inset + deep / 2, halfX: wide / 2 - 0.02, halfZ: deep / 2, high: 3.6 + (floors - 1) * 3.1, style, floors, seed: random.int(1e6), face: south ? 0 : 2 });
      x += wide;
    }
  }
  return houses;
}

export function buildTown(seed = 1885): TownMap {
  const random = createRandom(seed), blocks = buildBlocks(), houses = blocks.filter(({ kind }) => !OPEN.has(kind)).flatMap((block) => fillBlock(block, random)), solids: Solid[] = [...houses];
  const plazas = TOWERS.map((tower, index) => {
    const block = blocks.find(({ kind }) => kind === tower.block)!, round = tower.shape === "queen", at = { x: block.x, z: round ? block.z - 2.5 : block.z - (block.z1 - block.z0) / 2 + 8.2 };
    return { index, block, x: block.x, z: block.z + (round ? 5.5 : 3.2), tower: at, reach: Math.min(block.x1 - block.x0, block.z1 - block.z0) / 2 - 1.5 };
  });
  TOWERS.forEach((tower, index) => {
    const { tower: at } = plazas[index]!;
    if (tower.shape === "twins") for (const side of [-1, 1]) solids.push({ x: at.x + side * 7, z: at.z - 1.7, halfX: 2, halfZ: 2.1, high: tower.height });
    else solids.push({ x: at.x, z: at.z - (tower.shape === "queen" ? 0 : 0.7), halfX: tower.width / 2 + 0.2, halfZ: tower.shape === "queen" ? 2.3 : tower.shape === "mirror" ? 3.4 : 1.2, high: tower.height });
  });
  // The landmark of each open block stands behind its tower.
  const landmark = (kind: BlockKind, halfX: number, halfZ: number, high: number) => { const block = blocks.find((entry) => entry.kind === kind)!; solids.push({ x: block.x, z: block.z0 + halfZ + 0.4, halfX, halfZ, high }); };
  landmark("temple", 9, 2, 8); landmark("market", 12, 1.6, 6); landmark("station", 14, 1.8, 9); landmark("school", 13, 1.8, 10); landmark("cinema", 12, 1.8, 11); landmark("harbour", 11, 1.6, 7);
  // Containers, pavilion, fountain, statue and the resting chair can be seen, so nobody may walk through them.
  const put = (kind: BlockKind, x: number, z: number, halfX: number, halfZ: number, high: number) => { const block = blocks.find((entry) => entry.kind === kind)!; solids.push({ x: block.x + x, z: block.z + z, halfX, halfZ, high }); };
  for (const [x, z] of [[-14.6, 3], [-14.6, 9.5], [14.6, 4], [14.6, 10.5]] as const) put("harbour", x, z, 1.2, 2.75, 2.4);
  put("park", 11, blocks.find(({ kind }) => kind === "park")!.z0 + 9 - blocks.find(({ kind }) => kind === "park")!.z, 2.9, 2.9, 5); put("park", -10.5, 11, 2.5, 2.5, 3); put("hall", 13.4, 11.5, 1.2, 1.2, 5); put("temple", 12.4, blocks.find(({ kind }) => kind === "temple")!.z0 + 7 - blocks.find(({ kind }) => kind === "temple")!.z, 0.9, 2.6, 4);
  // The town hall fills the back corners of its square and leaves the middle free for the last tower.
  const hall = blocks.find(({ kind }) => kind === "hall")!;
  solids.push({ x: hall.x, z: hall.z0 + 3.2, halfX: 12, halfZ: 2.8, high: 16 });

  const joints: Joint[] = [], join = (a: number, b: number) => { const far = distance(joints[a]!, joints[b]!); joints[a]!.ways.push({ to: b, far }); joints[b]!.ways.push({ to: a, far }); };
  const add = (x: number, z: number) => { joints.push({ x, z, ways: [] }); return joints.length - 1; };
  const cross = ZS.map((z) => XS.map((x) => add(x, z)));
  ZS.forEach((_, row) => XS.forEach((_x, column) => { if (column < XS.length - 1) join(cross[row]![column]!, cross[row]![column + 1]!); }));
  // Alleys end in the middle of a street, so the streets that run north and south get extra corners.
  const mouths = new Map<string, number>(), mouth = (column: number, row: number, z: number) => { const key = `${column}:${row}`; let found = mouths.get(key); if (found === undefined) { found = add(XS[column]!, z); mouths.set(key, found); } return found; };
  for (const block of blocks) if (!OPEN.has(block.kind)) join(mouth(block.column, block.row, block.z), mouth(block.column + 1, block.row, block.z));
  for (let column = 0; column < XS.length; column += 1) for (let row = 0; row < ZS.length - 1; row += 1) {
    const middle = mouths.get(`${column}:${row}`), from = cross[row]![column]!, to = cross[row + 1]![column]!;
    if (middle === undefined) join(from, to); else { join(from, middle); join(middle, to); }
  }
  for (const plaza of plazas) {
    const centre = add(plaza.x, plaza.z), { row, column } = plaza.block;
    for (const [r, c] of [[row, column], [row, column + 1], [row + 1, column], [row + 1, column + 1]] as const) join(centre, cross[r]![c]!);
  }

  const lamps: TownMap["lamps"] = [], trees: TownMap["trees"] = [], cars: TownMap["cars"] = [], bikes: TownMap["bikes"] = [], signals: TownMap["signals"] = [], benches: TownMap["benches"] = [];
  for (const block of blocks) {
    const open = OPEN.has(block.kind);
    for (const z of [block.z0 + 0.7, block.z1 - 0.7]) for (let x = block.x0 + 5; x < block.x1 - 3; x += 14) lamps.push({ x, z, yaw: z < block.z ? 0 : Math.PI });
    for (const x of [block.x0 + 0.7, block.x1 - 0.7]) for (let z = block.z0 + 9; z < block.z1 - 6; z += 16) lamps.push({ x, z, yaw: x < block.x ? Math.PI / 2 : -Math.PI / 2 });
    for (const z of [block.z0 + 0.9, block.z1 - 0.9]) for (let x = block.x0 + 9.5; x < block.x1 - 5; x += 14) trees.push({ x: x + random.range(-1, 1), z, size: random.range(0.8, 1.15), kind: random.int(3) });
    if (open) for (const x of [block.x0 + 2.6, block.x1 - 2.6]) for (let z = block.z0 + 8; z < block.z1 - 7; z += 6.4) trees.push({ x, z, size: random.range(0.9, block.kind === "park" ? 1.6 : 1.25), kind: random.int(3) });
    signals.push({ x: block.x0 + 2.6, z: block.z0 + 0.5, yaw: Math.PI, way: 0 }, { x: block.x1 - 2.6, z: block.z1 - 0.5, yaw: 0, way: 0 }, { x: block.x0 + 0.5, z: block.z1 - 2.6, yaw: Math.PI / 2, way: 1 }, { x: block.x1 - 0.5, z: block.z0 + 2.6, yaw: -Math.PI / 2, way: 1 });
    // A bench with a bin and a post box fits between a tree and the next lamp.
    for (const [z, yaw] of [[block.z0 + 0.9, Math.PI], [block.z1 - 0.9, 0]] as const) if (block.x0 + 18 < block.x1 - 4) benches.push({ x: block.x0 + 13.4, z, yaw });
    // Cars are parked along the kerb, never on a corner and never in front of an alley.
    if (!open) for (const [z, side] of [[block.z0 - 1.3, 1], [block.z1 + 1.3, -1]] as const) for (let x = block.x0 + 6; x < block.x1 - 6; x += 7.5) if (random.chance(0.42)) cars.push({ x, z, yaw: Math.PI / 2 + (side > 0 ? 0 : Math.PI), kind: random.int(5) });
  }
  for (const tree of trees) solids.push({ x: tree.x, z: tree.z, halfX: 0.24, halfZ: 0.24, high: 3 });
  for (const lamp of lamps) solids.push({ x: lamp.x, z: lamp.z, halfX: 0.12, halfZ: 0.12, high: 5 });
  for (const signal of signals) solids.push({ x: signal.x, z: signal.z, halfX: 0.12, halfZ: 0.12, high: 4 });
  for (const bench of benches) solids.push({ x: bench.x + 1, z: bench.z, halfX: 2.1, halfZ: 0.32, high: 1.2 });
  for (const car of cars) solids.push({ x: car.x, z: car.z, halfX: 2.1, halfZ: 0.95, high: 1.5 });
  // A bike waits at every second corner.
  XS.forEach((x, column) => ZS.forEach((z, row) => { if ((row + column) % 2 === 0) bikes.push({ x: x + (column === XS.length - 1 ? -3.6 : 3.6), z: z + (row === ZS.length - 1 ? -3.6 : 3.6), yaw: 0.6 + row }); }));

  const grid = new Map<number, Solid[]>();
  for (const solid of solids) {
    for (let x = Math.floor((solid.x - solid.halfX - 1) / CELL); x <= Math.floor((solid.x + solid.halfX + 1) / CELL); x += 1) for (let z = Math.floor((solid.z - solid.halfZ - 1) / CELL); z <= Math.floor((solid.z + solid.halfZ + 1) / CELL); z += 1) {
      const key = keyOf(x * CELL, z * CELL), list = grid.get(key);
      if (list) list.push(solid); else grid.set(key, [solid]);
    }
  }

  const nearest = (spot: Spot) => { let best = 0, least = Infinity; joints.forEach((joint, index) => { const far = distance(joint, spot); if (far < least) { least = far; best = index; } }); return best; };
  return {
    blocks, houses, solids, plazas, joints, trees, lamps, cars, bikes, signals, benches, spawn: { x: plazas[0]!.x + 2.6, z: plazas[0]!.block.z1 + 4.4 }, nearest,
    free(spot, radius) {
      let touched = false;
      spot.x = Math.min(EDGE.east - radius, Math.max(EDGE.west + radius, spot.x));
      spot.z = Math.min(EDGE.south - radius, Math.max(EDGE.north + radius, spot.z));
      for (const { x, z, halfX, halfZ } of grid.get(keyOf(spot.x, spot.z)) ?? []) {
        const dx = spot.x - x, dz = spot.z - z, overX = halfX + radius - Math.abs(dx), overZ = halfZ + radius - Math.abs(dz);
        if (overX <= 0 || overZ <= 0) continue;
        touched = true;
        // The shortest way out. At corners this slides a runner around instead of stopping them.
        if (overX < overZ) spot.x += overX * (dx < 0 ? -1 : 1); else spot.z += overZ * (dz < 0 ? -1 : 1);
      }
      return touched;
    },
    route(from, to, taste = () => 1) {
      const start = nearest(from), goal = nearest(to), cost = joints.map(() => Infinity), before = joints.map(() => -1), done = joints.map(() => false);
      cost[start] = 0;
      for (;;) {
        let now = -1;
        cost.forEach((value, index) => { if (!done[index] && value < Infinity && (now < 0 || value < cost[now]!)) now = index; });
        if (now < 0 || now === goal) break;
        done[now] = true;
        for (const { to: next, far } of joints[now]!.ways) { const total = cost[now]! + far * taste(now, next); if (total < cost[next]!) { cost[next] = total; before[next] = now; } }
      }
      const way: Spot[] = [];
      for (let at = goal; at >= 0; at = before[at]!) way.unshift({ x: joints[at]!.x, z: joints[at]!.z });
      way.push({ x: to.x, z: to.z });
      return way;
    },
  };
}
