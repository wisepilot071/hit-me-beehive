import { GIFTS } from "../data/gifts";
import { TEXT } from "../data/text";
import type { RouteEvent, RouteState } from "../rules/state";
import type { Lesson } from "./play";

interface Plan { id: Lesson; when(state: RouteState): boolean; done(count: Counts): boolean; patience: number }
interface Counts { moved: number; hits: number; beats: number; shouts: number; turned: number; gifts: number; banks: number; windows: number; age: number }

const fire = (state: RouteState) => state.phase === "barrage";
const after = (state: RouteState) => state.phase === "walk" && state.done > 0;

/** Each control is shown when a route first needs it, and never again once the player has done it. */
const PLANS: Plan[] = [
  { id: "fever", when: (state) => state.fever !== null && fire(state), done: () => false, patience: 6 },
  { id: "watcher", when: (state) => state.watcher !== null && fire(state), done: () => false, patience: 6 },
  { id: "cough", when: (state) => state.coughs.some((cough) => cough.bearer >= 0), done: () => false, patience: 6 },
  { id: "damp", when: (state) => state.damps.length > 0 && fire(state), done: () => false, patience: 6 },
  { id: "dud", when: (state) => state.duds.length > 0, done: () => false, patience: 3 },
  { id: "board", when: (state) => state.boards.length > 0, done: () => false, patience: 3 },
  { id: "volunteer", when: (state) => state.volunteer !== null && state.phase === "walk" && state.banked, done: () => false, patience: 9 },
  { id: "still", when: (state) => state.stage.id === "temple" && ["fuse", "silence", "barrage"].includes(state.phase), done: () => false, patience: 30 },
  { id: "move", when: (state) => state.phase === "walk", done: (count) => count.moved > 3, patience: 60 },
  { id: "bank", when: (state) => after(state) && !state.banked, done: (count) => count.banks > 0, patience: 60 },
  { id: "choose", when: (state) => after(state) && state.banked && state.open.some((window) => !window.lit && window.price <= state.purse.banked), done: (count) => count.windows > 0, patience: 40 },
  { id: "walk", when: (state) => after(state) && state.woke.length > 0 && state.stage.id === "temple", done: () => false, patience: 12 },
  { id: "bounce", when: (state) => fire(state) && state.stage.id !== "temple", done: (count) => count.beats >= 5, patience: 40 },
  { id: "follow", when: (state) => fire(state) && state.stage.id !== "temple", done: (count) => count.hits > 60, patience: 12 },
  { id: "shout", when: (state) => fire(state) && state.station >= 1 && state.shoutsLeft > 0, done: (count) => count.shouts > 0, patience: 14 },
  { id: "turn", when: (state) => fire(state) && state.stage.id !== "temple" && state.stage.id !== "A", done: (count) => count.turned > 0.8, patience: 14 },
  { id: "gift", when: (state) => fire(state) && state.gifts.some((gift) => GIFTS[gift.id].use === "press" && gift.left > 0) && state.body.coats.some((coat) => coat.burning > 1 || coat.step > 1), done: (count) => count.gifts > 0, patience: 9 },
  { id: "fuse", when: (state) => state.stage.id === "D" && (state.phase === "fuse" || fire(state)) && state.station < 4, done: () => false, patience: 10 },
  { id: "queen", when: (state) => state.stage.id === "D" && fire(state) && state.station === 4, done: () => false, patience: 8 },
  { id: "water", when: (state) => state.stage.id === "E" && fire(state), done: () => false, patience: 9 },
];
const ON_TOUCH: Partial<Record<Lesson, Lesson>> = { move: "moveTouch", bounce: "bounceTouch", shout: "shoutTouch", turn: "turnTouch", gift: "giftTouch" };

export class Teacher {
  private readonly count: Counts = { moved: 0, hits: 0, beats: 0, shouts: 0, turned: 0, gifts: 0, banks: 0, windows: 0, age: 0 };
  private now: Plan | null = null;

  constructor(private readonly taught: readonly string[], private readonly learn: (lesson: Lesson) => void) {}

  hear(event: RouteEvent): void {
    const { count } = this;
    if (event.type === "hit") count.hits += 1;
    if (event.type === "bounce" && event.result === "on") count.beats += 1;
    if (event.type === "shout") count.shouts += 1;
    if (event.type === "gift" && event.useful) count.gifts += 1;
    if (event.type === "bank") count.banks += 1;
    if (event.type === "window") count.windows += 1;
  }

  update(state: RouteState, dt: number, touch: boolean): Lesson | null {
    const { count } = this;
    count.moved += Math.hypot(state.chair.vx, state.chair.vz) * dt;
    if (state.chair.turned) count.turned += dt;
    if (this.now) {
      count.age += dt;
      if (this.now.done(count) || count.age > this.now.patience) { this.learn(this.now.id); this.now = null; }
      else if (!this.now.when(state)) { if (count.age > 2.5) this.learn(this.now.id); this.now = null; }
    }
    if (!this.now) { this.now = PLANS.find((plan) => !this.taught.includes(plan.id) && plan.when(state)) ?? null; count.age = 0; }
    if (!this.now) return null;
    const id = (touch && ON_TOUCH[this.now.id]) || this.now.id;
    return id in TEXT.teach ? id : null;
  }
}
