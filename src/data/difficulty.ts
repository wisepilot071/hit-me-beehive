export type ModeId = "pilgrim" | "bearer" | "crazy";

export interface Mode {
  id: ModeId;
  /** Beat timing allowed, in seconds either side. */
  beatWindow: number;
  /** Hits before a coat gets one step worse. */
  coatHits: number;
  /** Seconds of silence before a barrage. */
  silence: number;
  /** Share of rockets fired. */
  rockets: number;
  /** Speed of the sickness. */
  sickness: number;
  /** Share of carried luck lost in a fall. */
  spill: number;
  bearers: number;
  luck: number;
  /** A banking fire burns after every n-th barrage. */
  bankEvery: number;
  /** Scales window prices, so that every mode can afford about 70% of them. */
  prices: number;
}

export const MODES: Record<ModeId, Mode> = {
  pilgrim: { id: "pilgrim", beatWindow: 0.18, coatHits: 40, silence: 3, rockets: 0.7, sickness: 0.7, spill: 0.05, bearers: 4, luck: 1, bankEvery: 1, prices: 0.62 },
  bearer: { id: "bearer", beatWindow: 0.12, coatHits: 28, silence: 2.2, rockets: 1, sickness: 1, spill: 0.1, bearers: 4, luck: 1.25, bankEvery: 1, prices: 1 },
  crazy: { id: "crazy", beatWindow: 0.075, coatHits: 18, silence: 1.2, rockets: 1.5, sickness: 1.35, spill: 0.15, bearers: 3, luck: 1.75, bankEvery: 2, prices: 1.1 },
};

export const MODE_ORDER: ModeId[] = ["pilgrim", "bearer", "crazy"];
