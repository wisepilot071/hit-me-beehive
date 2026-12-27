/** The drum is the game's clock. Pure time, no sound. */
export interface BeatClock {
  readonly bpm: number;
  readonly time: number;
  /** Beats since the start, with a fraction. */
  readonly beat: number;
  /** Seconds to the nearest drumbeat: below 0 is early, above 0 is late. */
  readonly offset: number;
  /** Number of the nearest beat. */
  readonly nearest: number;
  /** Seconds until the next beat. */
  readonly toNext: number;
  /** Moves on and returns true on the step in which the drum is struck. */
  step(dt: number): boolean;
}

export function createBeatClock(bpm: number): BeatClock {
  const length = 60 / bpm;
  let time = 0;
  return {
    bpm,
    get time() { return time; },
    get beat() { return time / length; },
    get nearest() { return Math.round(time / length); },
    get offset() { return time - Math.round(time / length) * length; },
    get toNext() { return length - (time % length); },
    step(dt) {
      const before = Math.floor(time / length);
      time += dt;
      return Math.floor(time / length) > before;
    },
  };
}
