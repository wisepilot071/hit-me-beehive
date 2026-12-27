export type QualityChoice = "auto" | "high" | "low";

export interface Quality {
  /** Most pixels per point. */
  ratio: number;
  shadows: number;
  bloom: boolean;
  /** Real shine and bumps on every surface. */
  fine: boolean;
  /** Rockets drawn, including those that only fill the sky. */
  rockets: number;
  sparks: number;
  smoke: number;
  crowd: number;
  scraps: number;
  /** Lights that a wet street mirrors. */
  mirrors: number;
}

export const LEVELS: Quality[] = [
  { ratio: 1.75, shadows: 2048, bloom: true, fine: true, rockets: 6000, sparks: 9000, smoke: 260, crowd: 600, scraps: 5200, mirrors: 10 },
  { ratio: 1.25, shadows: 1024, bloom: true, fine: true, rockets: 4200, sparks: 6000, smoke: 170, crowd: 420, scraps: 3600, mirrors: 7 },
  { ratio: 1, shadows: 0, bloom: true, fine: false, rockets: 2600, sparks: 3500, smoke: 100, crowd: 240, scraps: 2200, mirrors: 4 },
  { ratio: 0.85, shadows: 0, bloom: false, fine: false, rockets: 1500, sparks: 1800, smoke: 55, crowd: 120, scraps: 1200, mirrors: 3 },
];

export const isTouch = (): boolean => matchMedia("(pointer: coarse)").matches;

export function firstLevel(choice: QualityChoice): number {
  if (choice === "high") return 0;
  if (choice === "low") return 3;
  if (isTouch()) return (navigator.hardwareConcurrency ?? 4) >= 8 ? 2 : 3;
  return (navigator.hardwareConcurrency ?? 4) >= 8 ? 0 : 1;
}

const SLOW = 0.024, PATIENCE = 2, TRIAL = 2.5;

/**
 * Watches the frame time and says when to change the detail: 1 is one step coarser, -1 one step finer again.
 * Some screens and power-saving modes show only 30 pictures a second whatever is drawn. If a step down brought nothing,
 * it is taken back and the detail stays.
 */
export function createJudge(): (dt: number) => -1 | 0 | 1 {
  let slow = 0, average = 0, before = 0, trial = 0, capped = false, steps = 0;
  return (dt) => {
    // One long gap is a hiccup of the browser, not a slow device.
    if (dt > 0.09 || capped) return 0;
    average = average === 0 ? dt : average + (dt - average) * 0.03;
    if (trial > 0) {
      trial -= dt;
      if (trial > 0) return 0;
      if (average > before * 0.9 && average < 0.036) { capped = true; return -1; }
      slow = 0;
      return 0;
    }
    slow = dt > SLOW ? slow + dt : Math.max(0, slow - dt * 0.5);
    if (slow < PATIENCE || steps >= LEVELS.length - 1) return 0;
    slow = 0;
    steps += 1;
    before = average;
    trial = TRIAL;
    return 1;
  };
}
