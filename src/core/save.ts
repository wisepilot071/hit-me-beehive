import type { ModeId } from "../data/difficulty";
import type { GiftId, PairId } from "../data/gifts";
import type { StageId } from "../data/stages";
import type { Dress } from "../characters/cast";
import type { QualityChoice } from "./quality";

export interface Settings { music: number; effects: number; calm: boolean; quality: QualityChoice; large: boolean; left: boolean; toggle: boolean; rhythm: boolean; open: boolean }
export interface Marks { windows: number; hits: number; chain: number }

export interface Progress {
  version: 1;
  mode: ModeId;
  dress: Dress;
  windows: string[];
  gifts: GiftId[];
  lastGifts: GiftId[];
  pairs: PairId[];
  cats: StageId[];
  catHint: StageId | null;
  finished: StageId[];
  marks: Partial<Record<StageId, Marks>>;
  hits: number;
  keepsake: boolean;
  neighbour: boolean;
  night: { day: string; hits: number; waves: number };
  taught: string[];
  settings: Settings;
}

const KEY = "hit-me";

export const fresh = (): Progress => ({
  version: 1, mode: "bearer", dress: { mark: "flame", cape: 0, number: 7 }, windows: [], gifts: [], lastGifts: [], pairs: [], cats: [], catHint: null, finished: [], marks: {}, hits: 0,
  keepsake: false, neighbour: false, night: { day: "", hits: 0, waves: 0 }, taught: [],
  settings: { music: 0.7, effects: 0.9, calm: matchMedia("(prefers-reduced-motion: reduce)").matches, quality: "auto", large: false, left: false, toggle: false, rhythm: false, open: false },
});

/** Keeps progress in the browser. Where saving is blocked the game still works, it only forgets when the page closes. */
export class Save {
  data: Progress = fresh();
  blocked = false;

  constructor() {
    try {
      const text = localStorage.getItem(KEY);
      if (!text) return;
      const stored = JSON.parse(text) as Partial<Progress>;
      if (stored.version !== 1) return;
      const base = fresh();
      this.data = { ...base, ...stored, settings: { ...base.settings, ...stored.settings }, dress: { ...base.dress, ...stored.dress }, night: { ...base.night, ...stored.night } };
    } catch { this.blocked = true; }
  }

  write(): void {
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { this.blocked = true; }
  }

  reset(): void {
    const { settings } = this.data;
    this.data = { ...fresh(), settings };
    this.write();
  }

  add<K extends "windows" | "gifts" | "pairs" | "cats" | "finished" | "taught">(list: K, entry: Progress[K][number]): boolean {
    const items = this.data[list] as string[];
    if (items.includes(entry)) return false;
    items.push(entry);
    return true;
  }
}
