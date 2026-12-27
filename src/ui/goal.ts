import { STREET } from "../data/tuning";
import { FAMILY_TEXT, say, TEXT } from "../data/text";
import { distance } from "../rules/geometry";
import type { Route } from "../rules/route";
import type { RouteState } from "../rules/state";
import { el } from "./dom";

type Goal = keyof typeof TEXT.goal;

/** What the player should do right now, in a few words. */
export function goalOf(state: RouteState): Goal {
  const { phase, done, layout, banked, open, purse } = state;
  if (phase === "fuse") return "fuse";
  if (phase === "silence") return "silence";
  if (phase === "barrage" || phase === "lifted") return "catch";
  if (phase === "cheer") return "cheer";
  const last = layout.stations[done - 1];
  if (last && !banked) return "burn";
  const near = last && distance(state.chair, last.slots[0] ?? last.fire) < STREET.windowReach + 22;
  if (last && near && open.some((window) => !window.lit && (window.price <= purse.banked || state.stage.kind !== "street"))) return "wake";
  if (layout.stations[done]) return done === 0 ? "first" : "next";
  return "home";
}

interface Pane { root: HTMLElement; light: HTMLElement; name: HTMLElement }

/**
 * The goal line and, below it, the windows of the next families. Every hit pours light into them from left to right,
 * so that nobody has to wonder what the fire is good for.
 */
export class GoalPanel {
  readonly root = el("div", { class: "goal" });
  private readonly line = el("div", { class: "goal-line", role: "status" });
  private readonly row = el("div", { class: "goal-windows" });
  private readonly panes: Pane[] = [];
  private shown: Goal | null = null;
  private full = 0;

  constructor() {
    this.root.append(this.line, this.row);
    for (let index = 0; index < 3; index += 1) {
      const light = el("div", { class: "pane-light" }), name = el("span"), root = el("div", { class: "pane", hidden: true }, el("div", { class: "pane-glass" }, light, el("i"), el("b")), name);
      this.panes.push({ root, light, name });
      this.row.append(root);
    }
  }

  /** Returns true in the moment one more window is full. */
  update(route: Route): boolean {
    const { state } = route, goal = goalOf(state);
    if (goal !== this.shown) {
      this.shown = goal;
      this.line.textContent = TEXT.goal[goal];
      this.line.classList.remove("fresh");
      void this.line.offsetWidth;
      this.line.classList.add("fresh");
    }
    // Free windows, such as your own home, need no luck and no glass to fill.
    const families = route.waiting.filter((family) => family.price > 0);
    let luck = state.purse.banked + state.purse.carried, full = 0;
    this.panes.forEach((pane, index) => {
      const family = families[index];
      pane.root.hidden = !family;
      if (!family) return;
      const share = Math.min(1, Math.max(0, luck / family.price));
      luck = Math.max(0, luck - family.price);
      if (share >= 1) full += 1;
      pane.light.style.transform = `scaleY(${share.toFixed(3)})`;
      pane.root.classList.toggle("full", share >= 1);
      const text = share >= 1 ? say(TEXT.goalReady, { name: FAMILY_TEXT[family.id]!.name }) : FAMILY_TEXT[family.id]!.name;
      if (pane.name.textContent !== text) pane.name.textContent = text;
    });
    const more = full > this.full && state.phase === "barrage";
    this.full = full;
    return more;
  }
}
