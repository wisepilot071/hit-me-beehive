import { PATTERNS, type PatternId } from "../data/patterns";
import { forward, right, sweep } from "./geometry";
import { HIVE_ROOM, type Arena, type TowerSpot } from "./layout";

/** A place in the arena that rockets are aimed at right now. */
export interface Focus {
  pattern: PatternId;
  x: number;
  z: number;
  /** Which tower fires, and from where on its front: -1 is the left end, 1 the right end. */
  tower: number;
  across: number;
  spread: number;
}

/** Turns "how far right, how far forward" (-1 to 1) into a place on the ground. */
export function arenaPoint(arena: Arena, a: number, f: number): { x: number; z: number } {
  if (arena.kind === "ring") {
    const angle = a * Math.PI, radius = (HIVE_ROOM.inner + HIVE_ROOM.outer) / 2 + 0.6 + f * arena.halfF * 0.6;
    return { x: arena.x + Math.sin(angle) * radius, z: arena.z + Math.cos(angle) * radius };
  }
  const r = right(arena.yaw), d = forward(arena.yaw);
  return { x: arena.x + r.x * a * arena.halfA + d.x * f * arena.halfF, z: arena.z + r.z * a * arena.halfA + d.z * f * arena.halfF };
}

/** Repeatable scatter for hopping patterns. */
const hop = (step: number, salt: number): number => {
  const value = Math.sin(step * 127.1 + salt * 311.7) * 43758.5453;
  return (value - Math.floor(value)) * 2 - 1;
};

/**
 * Where a pattern aims at a moment. A pure function of time, so the same call one second ahead gives the warning glow,
 * and the water of the harbour can show the attack before it happens.
 */
export function patternFoci(pattern: PatternId, time: number, progress: number, seed: number, beat: number, arena: Arena, towers: readonly TowerSpot[], side = 0): Focus[] {
  const { period, spread } = PATTERNS[pattern], salt = (seed % 97) + side * 13, flip = seed % 2 === 0 ? 1 : -1;
  const calm = arena.kind === "corridor" ? 0.4 : 0.8;
  const points: [number, number][] = [];
  switch (pattern) {
    case "belt": points.push([0, 0]); break;
    case "row": points.push([sweep(time + period / 4, period) * flip * 0.9, 0.1]); break;
    case "fan": { const open = Math.abs(sweep(time + period / 4, period)) * 0.92; points.push([open, 0], [-open, 0]); break; }
    case "spiral": { const turn = (time / period) * Math.PI * 2 * flip; points.push([Math.cos(turn) * 0.72, Math.sin(turn) * 0.72]); break; }
    case "cross": points.push([sweep(time + period / 4, period) * flip * 0.9, 0], [0, sweep(time * 1.1, period) * 0.85]); break;
    case "rain": { const step = Math.floor(time / period); points.push([hop(step, salt) * calm, hop(step, salt + 5) * calm], [hop(step, salt + 9) * calm, hop(step, salt + 14) * calm]); break; }
    case "heartbeat": { const step = Math.floor(time / (beat * 4)); points.push([hop(step, salt) * calm, hop(step, salt + 7) * calm]); break; }
    case "swarm": { const step = Math.floor(time / period); points.push([hop(step, salt + 2) * calm, hop(step, salt + 3) * calm]); break; }
    case "fuse": points.push([sweep(time, period) * 0.45, -1 + 2 * Math.min(1, progress)]); break;
    case "storm": points.push([Math.sin(time * 0.95 + salt) * 0.62, Math.cos(time * 0.7 + salt) * 0.5]); break;
  }
  if (arena.kind === "corridor" && pattern !== "fuse") for (const point of points) point[1] = point[1] * 0.6 + (progress - 0.5) * 0.9;
  return points.map(([a, f], index) => {
    let across = a, place = arenaPoint(arena, a, f);
    if (arena.kind === "ring") {
      // The Queen turns slowly enough to walk around with her.
      const turn = (time / 14) * 2 * flip + index * 0.18;
      across = Math.sin(time * 1.6) * 0.5;
      place = arenaPoint(arena, turn + a * 0.09, f * 0.7);
    }
    const tower = towers.length < 2 ? 0 : pattern === "cross" ? index % towers.length : (Math.floor(time / 3.2) + side) % towers.length;
    return { pattern, x: place.x, z: place.z, tower, across, spread };
  });
}
