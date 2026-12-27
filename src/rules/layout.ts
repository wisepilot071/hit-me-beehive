import type { StageDef, TowerKind } from "../data/stages";
import { forward, right, yawTo, type Spot } from "./geometry";

export interface Arena extends Spot {
  /** Half size to the sides and to the front, seen by a chair that faces the tower. */
  halfA: number;
  halfF: number;
  yaw: number;
  kind: "box" | "ring" | "corridor";
}

export interface TowerSpot extends Spot {
  kind: TowerKind;
  /** The way a chair looks when it faces this tower. */
  yaw: number;
  width: number;
  height: number;
}

export interface WindowSlot extends Spot {
  /** Where the glass is, and which way it looks. */
  wallX: number;
  wallZ: number;
  y: number;
  yaw: number;
}

export interface Station {
  index: number;
  arena: Arena;
  towers: TowerSpot[];
  fire: Spot;
  slots: WindowSlot[];
  volunteer: Spot;
}

export interface Layout {
  spawn: Spot & { yaw: number };
  end: Spot;
  stations: Station[];
  halfWidth: number;
  /** Towers in the way. They push the chair aside instead of stopping it. `until` is the last barrage they stand for. */
  posts: (Spot & { reach: number; until: number })[];
  /** Can the middle of the chair stand here, once `done` stations are finished? */
  inside(x: number, z: number, done: number): boolean;
}

const MARGIN = 0.95;
/** Metres from the start of a station, per street. */
const PLAN: Record<string, { arena: number; halfF: number; gap: number; fire: number; first: number; step: number }> = {
  A: { arena: 32, halfF: 6, gap: 6.5, fire: 5, first: 5, step: 4.6 },
  B: { arena: 25, halfF: 6, gap: 6.5, fire: 5, first: 5, step: 4.3 },
  C: { arena: 16, halfF: 4.5, gap: 6, fire: 4, first: 4, step: 3.6 },
  D: { arena: 14.5, halfF: 9, gap: 1, fire: 2.5, first: 4, step: 3.2 },
  E: { arena: 13.5, halfF: 4.6, gap: 6, fire: 3.6, first: 3.4, step: 3.4 },
};
/** The Queen's hall: where the chair may walk around her, and how far away the walls stand. */
export const HIVE_ROOM = { inner: 2.9, outer: 9.4, wall: 14.6 };
export const TRACK = { straight: 13, radius: 13, halfX: 27, halfZ: 19 };

/** A point on the running track, by distance from the start line. */
export function trackPoint(along: number): Spot & { yaw: number } {
  const { straight, radius } = TRACK, bend = Math.PI * radius, lap = straight * 4 + bend * 2;
  let s = ((along % lap) + lap) % lap;
  if (s < straight) return { x: s, z: radius, yaw: -Math.PI / 2 };
  s -= straight;
  if (s < bend) return { x: straight + Math.sin(s / radius) * radius, z: Math.cos(s / radius) * radius, yaw: -Math.PI / 2 + s / radius };
  s -= bend;
  if (s < straight * 2) return { x: straight - s, z: -radius, yaw: Math.PI / 2 };
  s -= straight * 2;
  if (s < bend) return { x: -straight - Math.sin(s / radius) * radius, z: -Math.cos(s / radius) * radius, yaw: Math.PI / 2 + s / radius };
  return { x: -straight + s - bend, z: radius, yaw: -Math.PI / 2 };
}

function tower(kind: TowerKind, arena: Arena, reach: number, width: number, height: number, side = 0): TowerSpot {
  const f = forward(arena.yaw), r = right(arena.yaw);
  return { kind, x: arena.x + f.x * reach + r.x * side, z: arena.z + f.z * reach + r.z * side, yaw: arena.yaw, width, height };
}

function streetStation(stage: StageDef, index: number): Station {
  const plan = PLAN[stage.id]!, half = stage.width / 2, start = -(stage.length / stage.barrages.length) * index, kind = stage.barrages[index]!.tower;
  let arena: Arena = { x: 0, z: start - plan.arena, halfA: half - MARGIN, halfF: plan.halfF, yaw: 0, kind: "box" };
  let towers: TowerSpot[], past = arena.z - plan.halfF - plan.gap;
  if (kind === "shelf") {
    arena = { ...arena, x: -1.3, halfA: 8, halfF: 4.2, yaw: Math.PI / 2 };
    towers = [tower(kind, arena, half + 3.4, 18, 5)];
    past = arena.z - 10;
  } else if (kind === "mirror") {
    arena = { ...arena, halfA: 6.5, halfF: 2.6, yaw: Math.PI / 2 };
    towers = [tower(kind, arena, half + 9, 4.4, 10)];
    past = arena.z - 8.5;
  } else if (kind === "queen") {
    arena = { x: 0, z: start - 23, halfA: Math.PI, halfF: (HIVE_ROOM.outer - HIVE_ROOM.inner) / 2, yaw: 0, kind: "ring" };
    towers = [{ kind, x: 0, z: arena.z, yaw: 0, width: 4, height: 12 }];
    past = arena.z - HIVE_ROOM.outer - 1;
  } else if (kind === "walls") {
    arena.kind = "corridor";
    towers = [{ kind, x: 0, z: arena.z, yaw: 0, width: stage.width, height: 7 }];
  } else if (kind === "twins") {
    const reach = plan.halfF + plan.gap - 1.5;
    towers = [tower(kind, arena, reach, 1.5, 9, 1.45), { ...tower(kind, arena, -reach, 1.5, 9, -1.45), yaw: Math.PI }];
  } else {
    towers = [kind === "cat" ? tower(kind, arena, plan.halfF + plan.gap - 1, 7.5, 7) : tower(kind, arena, plan.halfF + plan.gap, Math.max(3.6, stage.width - 0.6), 7.4)];
  }
  const fire = { x: 0, z: past - plan.fire };
  const slots = [-1, 1, -1].map((side, slot): WindowSlot => {
    const z = fire.z - plan.first - slot * plan.step;
    return { x: side * (half - 1.5), z, wallX: side * (half + 0.12), wallZ: z, y: 1.55, yaw: side < 0 ? Math.PI / 2 : -Math.PI / 2 };
  });
  return { index, arena, towers, fire, slots, volunteer: { x: half - 1.1, z: start - Math.min(9, plan.arena * 0.4) } };
}

function fieldStation(stage: StageDef, index: number, suns: TowerSpot[]): Station {
  const last = stage.barrages[index]!.tower === "suns";
  const at = last ? { x: 0, z: 0, yaw: 0 } : trackPoint(16 + index * 24);
  const nearest = [...suns].sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z))[index % 2]!;
  const yaw = last ? 0 : yawTo(at, nearest);
  const arena: Arena = { x: at.x, z: at.z, halfA: last ? 7 : 4.4, halfF: last ? 5.5 : 4.4, yaw, kind: "box" };
  const fire = last ? { x: 0, z: 9 } : trackPoint(16 + index * 24 + 10);
  const slots: WindowSlot[] = last ? [{ x: 0, z: 16, wallX: 2.7, wallZ: 20.4, y: 1.6, yaw: Math.PI }] : [];
  const towers = last ? suns : [{ ...nearest, yaw, kind: "sun" as const }];
  return { index, arena, towers, fire, slots, volunteer: last ? { x: 5, z: 3 } : trackPoint(16 + index * 24 - 8) };
}

export function createLayout(stage: StageDef): Layout {
  if (stage.kind === "yard") {
    const arena: Arena = { x: 0, z: -4, halfA: 6, halfF: 4.5, yaw: 0, kind: "box" };
    const station: Station = {
      index: 0, arena, towers: [{ kind: "gate", x: 0, z: -20, yaw: 0, width: 7, height: 7.4 }], fire: { x: 0, z: -13.5 },
      slots: [{ x: -7.2, z: -18.5, wallX: -9.4, wallZ: -18.5, y: 1.55, yaw: Math.PI / 2 }], volunteer: { x: 5, z: -2 },
    };
    return { spawn: { x: 0, z: 14, yaw: 0 }, end: { x: 0, z: -25 }, stations: [station], halfWidth: 13, posts: [], inside: (x, z) => Math.abs(x) < 12 && z < 16 && z > -27 };
  }
  if (stage.kind === "field") {
    const suns = [{ x: 0, z: -28 }, { x: -25, z: -25 }, { x: 25, z: -25 }].map((at): TowerSpot => ({ ...at, kind: "sun", yaw: yawTo({ x: 0, z: 0 }, at), width: 5.4, height: 15 }));
    const stations = stage.barrages.map((_, index) => fieldStation(stage, index, suns));
    return {
      spawn: trackPoint(0), end: { x: 0, z: 17 }, stations, halfWidth: TRACK.halfZ, posts: [],
      inside: (x, z) => Math.abs(x) < TRACK.halfX && Math.abs(z) < TRACK.halfZ,
    };
  }
  const stations = stage.barrages.map((_, index) => streetStation(stage, index));
  const posts = stations.flatMap(({ towers, index }) => towers.filter((spot) => spot.kind === "twins" || spot.kind === "queen").map((spot) => ({ x: spot.x, z: spot.z, reach: spot.width / 2 + 0.85, until: spot.kind === "queen" ? index : Infinity })));
  const half = stage.width / 2 - MARGIN, end = { x: 0, z: stations.at(-1)!.slots[2]!.z - 4.5 };
  return {
    spawn: { x: 0, z: 0, yaw: 0 }, end, stations, halfWidth: stage.width / 2, posts,
    inside(x, z, done) {
      if (z > 2.5 || z < end.z - 1.5) return false;
      const next = stations[done];
      if (next && z < next.arena.z - (next.arena.kind === "box" && next.arena.yaw === 0 ? next.arena.halfF : 8.8)) return false;
      if (Math.abs(x) <= half) return true;
      return stations.some(({ arena, towers }) => {
        const kind = towers[0]!.kind;
        if (kind === "shelf") return Math.abs(z - arena.z) < 8 && x < half && x > arena.x - arena.halfF;
        if (kind === "queen") return Math.hypot(x - arena.x, z - arena.z) < HIVE_ROOM.outer;
        return false;
      });
    },
  };
}
