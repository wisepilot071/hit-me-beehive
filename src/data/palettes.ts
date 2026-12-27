/** Colours that several parts of the town share. The red ones on towers are replaced by the colour of the tower. */
export const COLOR = {
  ash: "#C4281C",
  lacquer: "#7A120E",
  lantern: "#FFD24A",
  gold: "#F2B632",
  canvas: "#F4F1E8",
  tracer: "#FFB347",
} as const;

/** The player's own blue. */
export const CAPE = "#2E74F5";
export const CROWD_HELMETS = ["#24406B", "#F4F7FF", "#3D7DD8", "#E8618C", "#FFD25A", "#3FB8A8"] as const;
export const CROWD_COATS = ["#5AA9E6", "#8E7CE0", "#3FB8A8", "#E8618C", "#F2B632", "#7BC47F"] as const;

/** What the player wears: a plain coat at first, and new colours with every power. */
export const OUTFITS = [
  { coat: "#4A6AA8", helmet: "#F6F9FF", cape: "#2E74F5" }, { coat: "#22357E", helmet: "#F6F9FF", cape: "#3FA9FF" }, { coat: "#0F4A5E", helmet: "#EFFFFC", cape: "#22E0D0" },
  { coat: "#1C5A40", helmet: "#F2FFF0", cape: "#5BE06A" }, { coat: "#4A1428", helmet: "#FFF2EE", cape: "#FF4050" }, { coat: "#1B1430", helmet: "#33245C", cape: "#FF3D9E" },
  { coat: "#5A2A0C", helmet: "#FFE9C8", cape: "#FF9A2E" }, { coat: "#2A1E66", helmet: "#E9E0FF", cape: "#A77BFF" }, { coat: "#F7F2E2", helmet: "#FFD65A", cape: "#FFE27A" },
] as const;
