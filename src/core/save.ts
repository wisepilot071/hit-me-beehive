import type { Dress } from "../characters/marks";
import type { Progress as Kept } from "../rules/night";
import type { QualityChoice } from "./quality";

export interface Settings { music: number; effects: number; calm: boolean; quality: QualityChoice; large: boolean; left: boolean; open: boolean }

export interface Progress {
  version: 2;
  dress: Dress;
  /** The night that is still running, to go on after a break. */
  night: Kept | null;
  /** Hits of the best finished night, and how often this player became mayor. */
  best: number;
  mayor: number;
  /** The highest tower that was ever reached. */
  reached: number;
  taught: string[];
  seen: boolean;
  settings: Settings;
}

const KEY = "hit-me";

export const fresh = (): Progress => ({
  version: 2, dress: { mark: "flame", cape: 0 }, night: null, best: 0, mayor: 0, reached: 0, taught: [], seen: false,
  settings: { music: 0.7, effects: 0.9, calm: matchMedia("(prefers-reduced-motion: reduce)").matches, quality: "auto", large: false, left: false, open: false },
});

/** Keeps progress in the browser. Where saving is blocked the game still works, it only forgets when the page closes. */
export class Save {
  data: Progress = fresh();
  blocked = false;

  constructor() {
    try {
      const text = localStorage.getItem(KEY);
      if (!text) return;
      const stored = JSON.parse(text) as Partial<Progress>, base = fresh();
      if (stored.version !== 2) return;
      this.data = { ...base, ...stored, settings: { ...base.settings, ...stored.settings }, dress: { ...base.dress, ...stored.dress } };
    } catch { this.blocked = true; }
  }

  write(): void { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { this.blocked = true; } }

  reset(): void {
    const { settings } = this.data;
    this.data = { ...fresh(), settings };
    this.write();
  }
}
