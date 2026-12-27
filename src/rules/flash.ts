/**
 * Protects players with photosensitive epilepsy. Every light that fills the picture goes through this guard: brightness may only
 * rise and fall slowly enough that no second holds more than three flashes. There is no setting that turns it off.
 */
export interface FlashGuard {
  readonly level: number;
  step(wanted: number, dt: number): number;
}

/** Seconds between two changes of direction. At most four turns fit into a second, which is two full flashes. */
const HOLD = 0.27;
const RISE = 5, FALL = 2.4;

export function createFlashGuard(): FlashGuard {
  let level = 0, rising = false, sinceTurn = HOLD;
  return {
    get level() { return level; },
    step(wanted, dt) {
      const goal = Math.min(1, Math.max(0, wanted)), gap = goal - level, up = gap > 0;
      sinceTurn += dt;
      if (Math.abs(gap) < 1e-4) return level;
      if (up !== rising) {
        if (sinceTurn < HOLD) return level;
        rising = up;
        sinceTurn = 0;
      }
      level += Math.sign(gap) * Math.min(Math.abs(gap), (up ? RISE : FALL) * dt);
      return level;
    },
  };
}
