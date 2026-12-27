import type { TowerKind } from "../data/stages";
import { COLOR } from "../data/palettes";
import { ShelfStack } from "./honeycomb";

/** A tower is a fixed body, a middle that falls away afterwards, and rings that turn. */
export interface TowerShape {
  body: ShelfStack;
  middle?: ShelfStack;
  rings?: ShelfStack[];
  /** Where the gold word hangs: height, distance to the front, width. */
  board: { y: number; z: number; width: number; x?: number };
  /** Upper end of the fuse. */
  top: { x: number; y: number; z: number };
}

const RED = COLOR.ash, DARK = COLOR.lacquer, GOLD = COLOR.gold, WOOD = "#5E1712", ROW = 0.5;

function eaves(stack: ShelfStack, y: number, width: number, depth: number, z = -0.5): void {
  stack.frame.box(0, y, z, width + 0.5, 0.12, depth + 0.5, DARK, { crook: 0.03 });
  stack.frame.box(0, y + 0.12, z, width + 0.1, 0.3, depth, RED, { taper: 0.86, crook: 0.03, parts: 2 });
  for (const side of [-1, 1]) stack.frame.box(side * (width / 2 + 0.2), y + 0.06, z + depth / 2 + 0.1, 0.16, 0.42, 0.16, GOLD, { roll: -side * 0.5, taper: 0.3, glow: 0.12 });
}

/** A wall of shelves across the street. Its middle burns away and leaves a gate to walk through. */
function gate(width: number, height: number): TowerShape {
  const body = new ShelfStack(), middle = new ShelfStack(), door = 2.7, side = (width - door) / 2, rows = Math.floor((height - 0.4) / ROW), doorRows = 8;
  for (let row = 0; row < rows; row += 1) {
    const y = 0.35 + row * ROW;
    if (row < doorRows) {
      middle.shelf(0, y, 0, door - 0.08);
      if (side > 0.35) for (const s of [-1, 1]) body.shelf(s * (door / 2 + side / 2), y, 0, side - 0.1);
    } else body.shelf(0, y, 0, width - 0.1);
  }
  for (const x of [-width / 2, -door / 2 - 0.03, door / 2 + 0.03, width / 2]) for (const z of [0, -0.95]) body.frame.box(x, 0, z, 0.11, height, 0.11, WOOD, { crook: 0.02 });
  body.frame.box(0, 0.35 + doorRows * ROW - 0.12, -0.5, width, 0.1, 1.1, WOOD);
  // The back wall has a door as well: it goes with the middle.
  const lintel = 0.35 + doorRows * ROW - 0.1;
  body.frame.box(0, lintel, -1.02, width, height - lintel, 0.05, "#3A0D0A", { crook: 0.03, parts: 2 });
  if (side > 0.1) for (const s of [-1, 1]) body.frame.box(s * (door / 2 + side / 2), 0, -1.02, side, lintel, 0.05, "#3A0D0A", { crook: 0.03, parts: 2 });
  middle.frame.box(0, 0, -1.02, door, lintel, 0.05, "#3A0D0A", { crook: 0.03, parts: 2 });
  body.frame.box(0, height - 0.05, -0.5, width + 0.1, 0.1, 1.15, WOOD);
  eaves(body, height + 0.05, width, 1.1);
  middle.wrap(0, 0.15, 0.24, door + 0.1, 4.1);
  if (side > 0.35) for (const s of [-1, 1]) body.wrap(s * (door / 2 + side / 2), 0.15, 0.24, side, 4.1);
  body.wrap(0, 4.25, 0.24, width, height - 4.2);
  return { body, middle, board: { y: height + 0.95, z: 0.1, width: Math.min(4.6, width * 0.8) }, top: { x: width / 2 - 0.2, y: height, z: 0.1 } };
}

/** The Long Shelf: eighteen metres of rockets behind a small square. */
function longShelf(width: number, height: number): TowerShape {
  const body = new ShelfStack(), bays = 9, bay = width / bays;
  for (let column = 0; column < bays; column += 1) {
    const x = -width / 2 + bay * (column + 0.5);
    for (let row = 0; row < 9; row += 1) body.shelf(x, 0.32 + row * 0.51, 0, bay - 0.14);
    body.wrap(x, 0.15, 0.24, bay - 0.02, 4.7);
  }
  for (let column = 0; column <= bays; column += 1) for (const z of [0, -0.95]) body.frame.box(-width / 2 + bay * column, 0, z, 0.12, height + 0.2, 0.12, WOOD, { crook: 0.03 });
  body.frame.box(0, 0, -1.05, width, height, 0.06, "#3A0D0A", { crook: 0.05, parts: 6 });
  eaves(body, height + 0.12, width, 1.2);
  return { body, board: { y: height + 1.05, z: 0.15, width: 6 }, top: { x: -width / 2 + 0.2, y: height, z: 0.1 } };
}

/** The Cat crouches over the street. Eyes fire spirals, whiskers fire rows, the tail is the fuse. */
function cat(): TowerShape {
  const body = new ShelfStack(), { frame } = body, black = "#241210";
  // Haunches and back: rows that follow a round outline.
  for (let row = 0; row < 11; row += 1) {
    const y = 0.35 + row * ROW, share = row / 10, wide = 7.2 * Math.sqrt(Math.max(0.05, 1 - Math.pow(share * 0.98, 2.4)));
    body.shelf(0, y, -1.5, wide);
    frame.box(0, y - 0.1, -2.1, wide + 0.3, 0.5, 1.1, black, { crook: 0.07 });
  }
  for (const side of [-1, 1]) {
    for (let row = 0; row < 3; row += 1) body.shelf(side * 1.55, 0.3 + row * 0.42, 1.05 - row * 0.1, 1.25);
    frame.box(side * 1.55, 0, 0.55, 1.4, 1.5, 0.9, black, { crook: 0.06, taper: 0.85 });
    for (const toe of [-0.35, 0, 0.35]) frame.box(side * 1.55 + toe, 0, 1.25, 0.26, 0.26, 0.4, "#E6D9BC", { crook: 0.03 });
  }
  // The head: wide in the middle, with two folded ears.
  const head = [2.5, 3.3, 3.7, 3.8, 3.6, 3, 2.1];
  head.forEach((wide, row) => { body.shelf(0, 2.35 + row * 0.46, 0.62, wide); frame.box(0, 2.2 + row * 0.46, 0.1, wide + 0.12, 0.47, 0.95, black, { crook: 0.05 }); });
  for (const side of [-1, 1]) {
    frame.at(side * 1.3, 5.3, 0.2, { roll: -side * 0.22 }, () => { frame.box(0, 0, 0, 1.05, 1.55, 0.5, black, { taper: 0.08, crook: 0.04 }); frame.box(0, 0.12, 0.24, 0.62, 1.05, 0.1, RED, { taper: 0.1, glow: 0.12 }); });
    // Eyes: gold rims around a black slit.
    frame.at(side * 0.92, 4.05, 0.78, { pitch: 0.02 }, () => {
      frame.post(0, 0, 0, 0.6, 0.12, 10, GOLD, { pitch: Math.PI / 2, glow: 1.5 });
      frame.post(0, 0, 0.05, 0.47, 0.12, 10, "#FFD257", { pitch: Math.PI / 2, glow: 2.4 });
      frame.box(0, -0.4, 0.2, 0.12, 0.8, 0.05, "#0C0706");
    });
    [-0.2, 0, 0.2].forEach((tilt, index) => frame.at(side * 1.55, 3.05 + index * 0.24, 0.85, { roll: side * tilt, yaw: -side * 0.35 }, () => body.frame.box(side * 1.3, 0, 0, 2.5, 0.09, 0.09, "#E6D9BC", { glow: 0.12 })));
  }
  frame.box(0, 3.1, 0.95, 0.36, 0.24, 0.22, "#C44A5A", { taper: 1.6, crook: 0.02, glow: 0.2 });
  // The tail curls up beside the body.
  let last: [number, number, number] = [3.4, 0.6, -2.2];
  for (let piece = 1; piece <= 9; piece += 1) {
    const t = piece / 9, next: [number, number, number] = [3.4 + Math.sin(t * 2.6) * 1.5, 0.6 + t * 6.2, -2.2 + Math.sin(t * 3) * 0.4];
    frame.bar(last, next, 0.42 - t * 0.14, piece % 2 ? black : RED);
    last = next;
  }
  for (let row = 0; row < 3; row += 1) body.wrap(0, 0.2 + row * 1.7, -1.2, 7 - row * 1.3, 1.7);
  body.wrap(0, 2.3, 0.88, 3.7, 3.2);
  return { body, board: { y: 1.62, z: 1.35, width: 2.4 }, top: { x: last[0], y: last[1], z: last[2] } };
}

function twin(width: number, height: number): TowerShape {
  const body = new ShelfStack(), rows = Math.floor((height - 0.5) / ROW);
  for (let row = 0; row < rows; row += 1) {
    const y = 0.35 + row * ROW;
    body.shelf(0, y, 0, width - 0.1);
    for (const side of [-1, 1]) body.shelf((side * width) / 2, y, -width / 2, width - 0.3, (side * Math.PI) / 2);
  }
  body.frame.box(0, 0, -width / 2, width * 0.55, height, width * 0.55, "#3A0D0A", { crook: 0.05, parts: 4 });
  for (const x of [-1, 1]) for (const z of [0.02, -width]) body.frame.box((x * width) / 2, 0, z, 0.1, height, 0.1, WOOD, { crook: 0.02 });
  eaves(body, height, width, width, -width / 2);
  body.frame.post(0, height + 0.4, -width / 2, 0.5, 1.5, 4, RED, { taper: 0.05 });
  body.wrap(0, 0.15, 0.24, width, height - 0.2);
  return { body, board: { y: height - 1.1, z: 0.42, width: 1.7 }, top: { x: 0, y: height, z: 0.1 } };
}

/** The Queen: a round tower with rings that turn against each other and fire every way. */
function queen(height: number): TowerShape {
  const body = new ShelfStack(), rings: ShelfStack[] = [], sides = 10;
  body.frame.post(0, 0, 0, 1.25, height, 10, "#3A0D0A", { crook: 0.05 });
  for (let ring = 0; ring < 4; ring += 1) {
    const stack = new ShelfStack(), radius = 1.95 - ring * 0.13, foot = 0.4 + ring * 2.55;
    for (let side = 0; side < sides; side += 1) {
      const angle = (side / sides) * Math.PI * 2, wide = 2 * radius * Math.tan(Math.PI / sides);
      for (let row = 0; row < 4; row += 1) stack.shelf(Math.sin(angle) * radius, foot + 0.1 + row * 0.52, Math.cos(angle) * radius, wide - 0.05, angle);
      stack.wrap(Math.sin(angle) * (radius + 0.2), foot, Math.cos(angle) * (radius + 0.2), wide * 1.1, 2.2, angle);
    }
    stack.frame.post(0, foot + 2.18, 0, radius + 0.35, 0.16, 10, GOLD, { crook: 0.03, glow: 0.12 });
    rings.push(stack);
  }
  for (let point = 0; point < 8; point += 1) { const angle = (point / 8) * Math.PI * 2; body.frame.box(Math.sin(angle) * 1.2, height - 0.7, Math.cos(angle) * 1.2, 0.3, 1.7, 0.2, GOLD, { yaw: angle, taper: 0.1, glow: 0.4 }); }
  return { body, rings, board: { y: 2.95, z: 2.2, width: 2.6 }, top: { x: 0, y: height, z: 0 } };
}

function mirror(width: number, height: number): TowerShape {
  const body = new ShelfStack(), tiers = 4, tall = height / tiers;
  for (let tier = 0; tier < tiers; tier += 1) {
    const wide = width * (1 - tier * 0.17), foot = tier * tall, back = -width / 2 + (wide - width) / 2;
    const rows = Math.floor((tall - 0.5) / ROW);
    for (let row = 0; row < rows; row += 1) {
      body.shelf(0, foot + 0.28 + row * ROW, (wide - width) / 2, wide - 0.2);
      for (const side of [-1, 1]) body.shelf((side * wide) / 2, foot + 0.28 + row * ROW, back + 0.2, wide * 0.6, (side * Math.PI) / 2);
    }
    body.frame.box(0, foot, back, wide * 0.82, tall, wide * 0.7, "#3A0D0A", { crook: 0.05, parts: 2 });
    body.frame.box(0, foot + tall - 0.24, back, wide + 0.8, 0.12, wide + 0.4, DARK, { crook: 0.03 });
    body.frame.box(0, foot + tall - 0.12, back, wide + 0.3, 0.2, wide, RED, { taper: 0.84, crook: 0.03 });
    body.wrap(0, foot + 0.1, (wide - width) / 2 + 0.26, wide, tall - 0.4);
  }
  body.frame.post(0, height, -width / 2, 0.3, 1.6, 5, GOLD, { taper: 0.05, glow: 0.3 });
  return { body, board: { y: tall - 0.05, z: 0.45, width: 3 }, top: { x: 0, y: height, z: -0.6 } };
}

/** A sun on a tall stand: rays of shelves around a gold disc. */
function sun(width: number, height: number): TowerShape {
  const body = new ShelfStack(), rows = 17, wide = width * 0.62;
  for (let row = 0; row < rows; row += 1) body.shelf(0, 0.4 + row * ROW, 0, wide - row * 0.04);
  for (const x of [-1, 1]) for (const z of [0, -1.4]) body.frame.box((x * wide) / 2, 0, z, 0.16, 9.2, 0.16, WOOD, { crook: 0.03 });
  body.frame.box(0, 0, -0.9, wide * 0.9, 9, 0.7, "#3A0D0A", { crook: 0.05, parts: 4 });
  const middle = height - 3.3;
  body.frame.post(0, middle, 0.1, 1.15, 0.3, 14, GOLD, { pitch: Math.PI / 2, glow: 0.8 });
  body.frame.post(0, middle, 0.02, 1.5, 0.25, 14, RED, { pitch: Math.PI / 2 });
  for (let ray = 0; ray < 12; ray += 1) {
    const angle = (ray / 12) * Math.PI * 2;
    body.frame.at(0, middle, 0, { roll: angle }, () => { body.frame.box(0, 1.65, 0, 0.62, 1.35, 0.35, ray % 2 ? RED : DARK, { taper: 0.35, crook: 0.03 }); body.frame.box(0, 1.8, 0.19, 0.3, 0.9, 0.05, GOLD, { taper: 0.3, glow: 0.5 }); });
  }
  body.wrap(0, 0.2, 0.26, wide, 8.6);
  return { body, board: { y: 1.4, z: 0.45, width: 3 }, top: { x: 0, y: 8.8, z: 0.1 } };
}

export function towerShape(kind: TowerKind, width: number, height: number): TowerShape {
  switch (kind) {
    case "shelf": return longShelf(width, height);
    case "cat": return cat();
    case "twins": return twin(width, height);
    case "queen": return queen(height);
    case "mirror": return mirror(width, height);
    case "sun": case "suns": return sun(width, height);
    default: return gate(width, height);
  }
}
