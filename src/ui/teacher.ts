import { TEXT } from "../data/text";
import { distance } from "../rules/geometry";
import type { Night, NightEvent } from "../rules/night";

type Lesson = keyof typeof TEXT.teach;
interface Rule { id: Lesson; when(night: Night): boolean; done(event: NightEvent, night: Night): boolean; patience: number }

const mine = (event: NightEvent, type: NightEvent["type"]): boolean => event.type === type && "runner" in event && event.runner.id === 0;
/** One thing at a time, only when it matters, and never again once it was done. */
const RULES: readonly Rule[] = [
  { id: "move", when: ({ time }) => time > 0.5, done: () => false, patience: 6 },
  { id: "look", when: ({ time }) => time > 7, done: () => false, patience: 5 },
  { id: "strike", when: ({ phase, charge }) => phase === "devil" && charge >= 6, done: (event) => event.type === "strike", patience: 60 },
  { id: "catch", when: ({ phase }) => phase === "fire", done: (event, { player }) => mine(event, "hit") && player.hits > 5, patience: 14 },
  { id: "run", when: ({ phase, time }) => phase === "race" && time > 13, done: (_, { player }) => player.breath < 0.8, patience: 7 },
  { id: "jump", when: ({ phase, tower, phaseTime }) => phase === "fire" && tower === 0 && phaseTime > 12, done: (event) => mine(event, "jump"), patience: 7 },
  { id: "flash", when: ({ phase, tower, phaseTime }) => phase === "fire" && (tower > 0 || phaseTime > 18), done: (event) => mine(event, "flash"), patience: 9 },
  { id: "power", when: ({ phase, player }) => (phase === "fire" || phase === "devil") && player.powers.length > 0, done: (event) => mine(event, "power"), patience: 14 },
  { id: "ride", when: ({ phase, player, bikes, tower }) => phase === "race" && tower > 0 && player.bike < 0 && bikes.some((bike) => bike.rider < 0 && distance(bike, player) < 14), done: (event) => mine(event, "ride"), patience: 10 },
  { id: "see", when: ({ player, phase }) => phase === "race" && player.wear > 0.5, done: () => false, patience: 6 },
];

/** Shows a short tip when it is needed. */
export class Teacher {
  private readonly known: Set<string>;
  private now: Rule | null = null;
  private shown = 0;

  constructor(taught: readonly string[], private readonly learned: (lesson: string) => void) { this.known = new Set(taught); }

  hear(event: NightEvent, night: Night): void { for (const rule of RULES) if (!this.known.has(rule.id) && rule.done(event, night)) this.finish(rule); }

  private finish(rule: Rule): void { this.known.add(rule.id); this.learned(rule.id); if (this.now === rule) this.now = null; }

  update(night: Night, dt: number, touch: boolean): string | null {
    if (this.now && !this.now.when(night)) this.now = null;
    if (!this.now) { this.now = RULES.find((rule) => !this.known.has(rule.id) && rule.when(night)) ?? null; this.shown = 0; }
    if (!this.now) return null;
    this.shown += dt;
    if (this.shown > this.now.patience) { this.finish(this.now); return null; }
    return TEXT.teach[this.now.id][touch ? "touch" : "keys"];
  }
}
