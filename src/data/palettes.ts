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
  /** The floodlight that shines through the smoke. */
  flood: string;
  accent: string;
  /** Colours of the small market or lamp lights. */
  lamps: string[];
  /** 0 is dry, 1 mirrors lights. */
  wet: number;
}

export const PALETTES: Record<StageId, Palette> = {
  temple: { skyTop: "#04060F", skyLow: "#2A2026", ground: "#6A5046", above: "#4A5C86", below: "#1C1412", ambient: 0.62, key: "#A8BCE8", keyPower: 0.95, keyFrom: [-14, 16, -10], fog: "#0E0D14", fogNear: 24, fogFar: 135, haze: "#7A4A26", flood: "#C8DCFF", accent: "#FFC21A", lamps: ["#FFC21A"], wet: 0.25 },
  A: { skyTop: "#04050C", skyLow: "#1C1620", ground: "#3C3B3D", above: "#46527A", below: "#17110F", ambient: 0.62, key: "#8EA0D8", keyPower: 0.55, keyFrom: [8, 16, 6], fog: "#0C0B12", fogNear: 18, fogFar: 96, haze: "#7A4624", flood: "#B4B8FF", accent: "#7A120E", lamps: ["#FFB057"], wet: 0.45 },
  B: { skyTop: "#06050F", skyLow: "#241430", ground: "#2A2830", above: "#4E4A80", below: "#1C1220", ambient: 0.62, key: "#8A80D8", keyPower: 0.5, keyFrom: [-6, 16, 8], fog: "#0F0B18", fogNear: 18, fogFar: 88, haze: "#80422C", flood: "#E08CFF", accent: "#6A3FD1", lamps: ["#FF3D9A", "#29D3E8", "#FFC21A"], wet: 0.95 },
  C: { skyTop: "#04070C", skyLow: "#141C28", ground: "#43474A", above: "#4E6484", below: "#10141A", ambient: 0.6, key: "#9FB6C9", keyPower: 0.5, keyFrom: [2, 18, 3], fog: "#0A0F16", fogNear: 14, fogFar: 74, haze: "#74482C", flood: "#A4D0FF", accent: "#9FB6C9", lamps: ["#CFE4F2"], wet: 0.5 },
  D: { skyTop: "#0C0302", skyLow: "#1C0604", ground: "#4A2A1E", above: "#7A3A26", below: "#220A06", ambient: 0.85, key: "#FF9A5A", keyPower: 0.4, keyFrom: [1, 18, 4], fog: "#180604", fogNear: 12, fogFar: 72, haze: "#96481E", flood: "#FFC890", accent: "#E8A317", lamps: ["#FFF3D6"], wet: 0.15 },
  E: { skyTop: "#03070A", skyLow: "#10201F", ground: "#3A3630", above: "#44686C", below: "#0A1618", ambient: 0.62, key: "#8FC4C0", keyPower: 0.65, keyFrom: [10, 14, -8], fog: "#081214", fogNear: 20, fogFar: 120, haze: "#74502C", flood: "#8CEFD0", accent: "#5FA38A", lamps: ["#FFC21A"], wet: 0.6 },
  finale: { skyTop: "#04050A", skyLow: "#1A1822", ground: "#8A4030", above: "#56607A", below: "#16100E", ambient: 0.7, key: "#E8EEFF", keyPower: 1.1, keyFrom: [16, 22, 12], fog: "#0D0C14", fogNear: 34, fogFar: 150, haze: "#80502E", flood: "#C4B8FF", accent: "#E6D9BC", lamps: ["#F2F6FF"], wet: 0.1 },
  night: { skyTop: "#04050A", skyLow: "#1A1822", ground: "#8A4030", above: "#56607A", below: "#16100E", ambient: 0.7, key: "#C8D4FF", keyPower: 0.9, keyFrom: [16, 22, 12], fog: "#0D0C14", fogNear: 34, fogFar: 150, haze: "#80502E", flood: "#C4B8FF", accent: "#E6D9BC", lamps: ["#F2F6FF"], wet: 0.1 },
};

/** Dawn after the last tower: sky top, sky low, light. */
export const DAWN = { skyTop: "#8A6A8E", skyLow: "#F7B98B", light: "#FFD2A0", day: "#FFF3D6" } as const;

export const CAPES = ["#E6D9BC", "#2F5DA8", "#3E8A66", "#7A5230", "#B02A2A", "#4B3A78", "#D98A2B"] as const;
export const CROWD_HELMETS = ["#0C0D10", "#14161B", "#E8E4DA", "#0F1013", "#7E1717", "#1A1D24", "#C9C6BE", "#101A33", "#0E0F12", "#9A7A1E"] as const;
export const CROWD_COATS = ["#B9AE95", "#A2977C", "#8C8166", "#C8BEA6", "#5E5A50", "#3C4048", "#776E58"] as const;
