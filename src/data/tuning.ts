/** Every number that shapes how the chair feels. Balance changes happen here, never in the rules. */
export const CHAIR = {
  /** The bearers run. Under fire they are a little slower. */
  speed: 6.4,
  backSpeed: 4.4,
  underFire: 0.86,
  /** Speed left with 0 to 4 bearers standing. */
  strength: [0, 0.5, 0.74, 0.88, 1, 1],
  grip: 7,
  /** Sideways pull in metres per second for each empty pole. */
  pull: 0.34,
  hitRadius: 1.35,
  hitHeight: 3.3,
  hopTime: 0.4,
  hopHeight: 0.42,
  stumbleTime: 0.7,
} as const;

/** Light and sound reach the player a little after the rules' clock, so a perfect tap arrives this late. In seconds. */
export const BEAT_LAG = 0.028;

export const LUCK = { facing: 2, turned: 1, turnedWithCape: 1.5, chainStart: 1, chainStep: 0.1, chainTop: 3, shout: 2 } as const;

export const SHOUT = { seconds: 4, perBarrage: 3, reach: 9, bend: 26, damage: 2 } as const;

export const DAMAGE = {
  /** Where a hit lands. The rest goes to a coat. */
  cageShare: 0.42,
  visorShare: 0.17,
  /** Share of cage hits that stay in the mesh. */
  stick: 0.3,
  /** Chance that a coat hit leaves a burning rocket, how many can burn, and what each does per second. */
  burnChance: 0.3,
  burnTop: 5,
  burnRate: 0.42,
  /** Wear that one on-beat bounce takes off every coat. */
  shake: 0.55,
  visorHits: 21,
  dudVisor: 12,
  dudReach: 1.7,
  boardHits: 9,
  boardReach: 1.45,
  /** Hearing lost per hit and won back per second. */
  deafen: 0.0065,
  recover: 0.075,
  falls: 3,
  liftTime: 2.4,
} as const;

export const STREET = {
  scrapLuck: 2,
  scrapReach: 1.5,
  bankReach: 2.6,
  bankTime: 0.25,
  windowReach: 2,
  windowTime: 0.35,
  volunteerReach: 3,
  volunteerBeats: 4,
  clutterSlow: 0.38,
  catReach: 3.4,
} as const;

export const SICKNESS = {
  dampRadius: 1.9,
  dampSlow: 0.45,
  dampSteal: 0.035,
  dampSpeed: 0.42,
  dampHits: 3,
  coughSteal: 0.008,
  coughSpeed: 1.5,
  coughBeats: 3,
  coughTiming: 0.6,
  watcherEvery: 6.5,
  watcherStare: 14,
  feverRadius: 6.5,
  feverSpeed: 0.35,
} as const;

export const GOLDEN = { speed: 8.5, reach: 1.9, hits: 20 } as const;
