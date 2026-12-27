import type { StageId } from "./stages";

/** Colours shared by every stage. */
export const COLOR = {
  ash: "#C4281C",
  lacquer: "#7A120E",
  lantern: "#FFC21A",
  gold: "#E8A317",
  canvas: "#E6D9BC",
  soot: "#2A2420",
  tracer: "#FF7A1A",
  flash: "#FFF3D6",
  sick: "#5FA38A",
} as const;

export interface Palette {
  skyTop: string;
  skyLow: string;
  ground: string;
  /** Hemisphere light from above and below. */
  above: string;
  below: string;
  ambient: number;
  /** One directional light: sun, moon or floodlight. */
  key: string;
  keyPower: number;
  keyFrom: [number, number, number];
  fog: string;
  fogNear: number;
  fogFar: number;
  /** Colour the air takes when rockets burn. */
  haze: string;
  accent: string;
  /** Colours of the small market or lamp lights. */
  lamps: string[];
  /** 0 is dry, 1 mirrors lights. */
  wet: number;
}

export const PALETTES: Record<StageId, Palette> = {
  temple: { skyTop: "#5B2A4A", skyLow: "#F2A65A", ground: "#A65A43", above: "#B9908C", below: "#5B2A30", ambient: 1.25, key: "#FFC79A", keyPower: 2.1, keyFrom: [-14, 9, -10], fog: "#C9745A", fogNear: 40, fogFar: 170, haze: "#D9772E", accent: "#FFC21A", lamps: ["#FFC21A"], wet: 0 },
  A: { skyTop: "#1A1024", skyLow: "#4A2030", ground: "#3A3436", above: "#5A4668", below: "#2A1614", ambient: 1.15, key: "#8E7CC0", keyPower: 0.75, keyFrom: [8, 16, 6], fog: "#2B1522", fogNear: 16, fogFar: 92, haze: "#B4471A", accent: "#7A120E", lamps: ["#FFB057"], wet: 0 },
  B: { skyTop: "#150B2E", skyLow: "#4A1C5A", ground: "#241C33", above: "#6A4FA8", below: "#2A1430", ambient: 1.1, key: "#7A6AD8", keyPower: 0.7, keyFrom: [-6, 16, 8], fog: "#24123C", fogNear: 18, fogFar: 88, haze: "#C04A3A", accent: "#6A3FD1", lamps: ["#FF3D9A", "#29D3E8", "#FFC21A"], wet: 0.85 },
  C: { skyTop: "#0C1626", skyLow: "#22344A", ground: "#39434F", above: "#6A86A8", below: "#161E28", ambient: 0.95, key: "#9FB6C9", keyPower: 0.65, keyFrom: [2, 18, 3], fog: "#121E2E", fogNear: 14, fogFar: 74, haze: "#A8542A", accent: "#9FB6C9", lamps: ["#CFE4F2"], wet: 0.35 },
  D: { skyTop: "#2B0706", skyLow: "#4A0E0A", ground: "#4A1410", above: "#8A2A1C", below: "#3A0A08", ambient: 1.35, key: "#FF9A5A", keyPower: 0.55, keyFrom: [1, 18, 4], fog: "#3A0B08", fogNear: 12, fogFar: 72, haze: "#C8501A", accent: "#E8A317", lamps: ["#FFF3D6"], wet: 0 },
  E: { skyTop: "#07131A", skyLow: "#1C3A3C", ground: "#2A2F2C", above: "#4E7A7C", below: "#0B1F24", ambient: 1.05, key: "#8FC4C0", keyPower: 0.8, keyFrom: [10, 14, -8], fog: "#0E2428", fogNear: 20, fogFar: 120, haze: "#B2612A", accent: "#5FA38A", lamps: ["#FFC21A"], wet: 0.5 },
  finale: { skyTop: "#0B0A14", skyLow: "#2C2238", ground: "#B5432E", above: "#6A6480", below: "#2A1612", ambient: 1.05, key: "#E8EEFF", keyPower: 1.25, keyFrom: [16, 22, 12], fog: "#1C1624", fogNear: 34, fogFar: 150, haze: "#C4602A", accent: "#E6D9BC", lamps: ["#F2F6FF"], wet: 0 },
  night: { skyTop: "#0B0A14", skyLow: "#2C2238", ground: "#B5432E", above: "#6A6480", below: "#2A1612", ambient: 1.05, key: "#C8D4FF", keyPower: 1, keyFrom: [16, 22, 12], fog: "#1C1624", fogNear: 34, fogFar: 150, haze: "#C4602A", accent: "#E6D9BC", lamps: ["#F2F6FF"], wet: 0 },
};

/** Dawn after the last tower: sky top, sky low, light. */
export const DAWN = { skyTop: "#8A6A8E", skyLow: "#F7B98B", light: "#FFD2A0", day: "#FFF3D6" } as const;

export const CAPES = ["#E6D9BC", "#2F5DA8", "#3E8A66", "#7A5230", "#B02A2A", "#4B3A78", "#D98A2B"] as const;
export const CROWD_HELMETS = ["#F2EEE4", "#F2EEE4", "#D8D2C4", "#B02A2A", "#20242C", "#D9A92B", "#2F5DA8", "#8C8F96"] as const;
export const CROWD_COATS = ["#E6D9BC", "#D8C9A6", "#C9B892", "#EFE6D0", "#B8A884"] as const;
