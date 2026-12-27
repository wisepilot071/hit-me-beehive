import type { PowerId, ProjectId } from "../data/town";
import type { Spot } from "./geometry";
import type { Runner } from "./runner";

/** Race to the tower, stand in its fire, wake its devil, beat it, take its power, build, and run on. */
export type Phase = "race" | "fire" | "tally" | "reload" | "wake" | "devil" | "gift" | "build" | "crowned";

export type NightEvent =
  | { type: "hit"; runner: Runner; worth: number; kind: number; color: string; x: number; y: number; z: number }
  | { type: "boom"; kind: number; color: string; x: number; y: number; z: number }
  | { type: "phase"; phase: Phase; tower: number }
  | { type: "jump" | "land" | "flash"; runner: Runner }
  | { type: "power"; runner: Runner; power: PowerId }
  | { type: "ride"; runner: Runner; on: boolean }
  | { type: "strike"; blow: number; x: number; z: number }
  | { type: "fallen"; x: number; z: number }
  | { type: "gift"; power: PowerId; grade: number }
  | { type: "built"; project: ProjectId };

export interface Bike extends Spot { yaw: number; rider: number }

/** What is kept when the page closes. */
export interface Progress { tower: number; hits: number[]; hitsAt: number[]; light: number; powers: PowerId[]; grades: Partial<Record<PowerId, number>>; projects: ProjectId[] }
