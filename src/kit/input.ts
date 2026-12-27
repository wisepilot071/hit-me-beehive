// Adapted from the Mint three.js starter kit (MIT, see LICENSE in this folder): keyboard, gamepad and touch as one thing.
import type { Command } from "../rules/state";

type Action = "up" | "down" | "left" | "right" | "bounce" | "turn" | "shout" | "gift" | "pause" | "view";

const KEYS: Record<string, Action> = {
  KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
  Space: "bounce", ShiftLeft: "turn", ShiftRight: "turn", KeyE: "shout", KeyQ: "gift", Escape: "pause", KeyP: "pause", KeyV: "view",
};
const PAD: [number, Action][] = [[0, "bounce"], [1, "shout"], [2, "gift"], [3, "view"], [6, "turn"], [7, "turn"], [9, "pause"], [12, "up"], [13, "down"], [14, "left"], [15, "right"]];
/** Actions that last as long as the key is held. */
const HELD: ReadonlySet<Action> = new Set<Action>(["up", "down", "left", "right", "turn"]);
const REACH = 52;

export interface Input {
  /** What the player wants right now. Presses are handed out once. */
  read(): Command;
  pressed(action: "pause" | "view"): boolean;
  /** Forgets old presses, for the start of a route. */
  clear(): void;
  /** Connects a round button on a touch screen. */
  button(element: HTMLElement, action: Action): void;
  active: boolean;
  toggleTurn: boolean;
  readonly touch: boolean;
  onTouch: (() => void) | null;
}

export function createInput(surface: HTMLElement): Input {
  const down = new Set<Action>(), fresh = new Set<Action>(), padDown = new Set<Action>(), stick = { x: 0, y: 0 };
  let turned = false, finger: { id: number; x: number; y: number } | null = null, touch = matchMedia("(pointer: coarse)").matches;
  const press = (action: Action) => { if (!down.has(action)) { fresh.add(action); if (action === "turn" && input.toggleTurn) turned = !turned; } down.add(action); };

  addEventListener("keydown", (event) => {
    const action = KEYS[event.code], target = event.target as HTMLElement | null;
    if (!action || !input.active || target?.closest("input, select") || event.ctrlKey || event.metaKey || event.altKey) return;
    if (target?.closest("button") && event.code === "Space") target.blur();
    event.preventDefault();
    // A key that was already held while the street was still being built counts from its next repeat on.
    if (!event.repeat) press(action); else if (HELD.has(action)) down.add(action);
  });
  addEventListener("keyup", (event) => { const action = KEYS[event.code]; if (action) down.delete(action); });
  addEventListener("blur", () => { down.clear(); stick.x = stick.y = 0; });

  const ring = document.createElement("div"), knob = document.createElement("div");
  ring.className = "stick"; knob.className = "knob"; ring.append(knob); surface.append(ring);
  surface.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch" && !touch) { touch = true; input.onTouch?.(); }
    if (!input.active || event.pointerType !== "touch" || finger || (event.target as HTMLElement).closest("button")) return;
    finger = { id: event.pointerId, x: event.clientX, y: event.clientY };
    ring.style.display = "block"; ring.style.left = `${event.clientX}px`; ring.style.top = `${event.clientY}px`; knob.style.transform = "";
  });
  addEventListener("pointermove", (event) => {
    if (!finger || event.pointerId !== finger.id) return;
    const dx = event.clientX - finger.x, dy = event.clientY - finger.y, far = Math.max(1, Math.hypot(dx, dy) / REACH);
    stick.x = dx / far / REACH; stick.y = -dy / far / REACH;
    knob.style.transform = `translate(${dx / far}px, ${dy / far}px)`;
  });
  const lift = (event: PointerEvent) => { if (!finger || event.pointerId !== finger.id) return; finger = null; stick.x = stick.y = 0; ring.style.display = "none"; };
  addEventListener("pointerup", lift);
  addEventListener("pointercancel", lift);

  function readPad(): { x: number; y: number } {
    const pad = [...(navigator.getGamepads?.() ?? [])].find(Boolean), dead = (value = 0) => (Math.abs(value) > 0.18 ? value : 0);
    for (const [index, action] of PAD) {
      const on = Boolean(pad?.buttons[index]?.pressed);
      if (on && !padDown.has(action)) { padDown.add(action); press(action); }
      if (!on && padDown.has(action) && !PAD.some(([other, same]) => same === action && pad?.buttons[other]?.pressed)) { padDown.delete(action); down.delete(action); }
    }
    return { x: dead(pad?.axes[0]), y: -dead(pad?.axes[1]) };
  }

  const input: Input = {
    active: false, toggleTurn: false, onTouch: null,
    get touch() { return touch; },
    read() {
      if (!input.toggleTurn) turned = false;
      const pad = readPad(), x = Number(down.has("right")) - Number(down.has("left")) + stick.x + pad.x, y = Number(down.has("up")) - Number(down.has("down")) + stick.y + pad.y, far = Math.max(1, Math.hypot(x, y));
      const command = { x: x / far, y: y / far, bounce: fresh.has("bounce"), turn: input.toggleTurn ? turned : down.has("turn"), shout: fresh.has("shout"), gift: fresh.has("gift") };
      for (const action of ["bounce", "shout", "gift", "turn"] as const) fresh.delete(action);
      return command;
    },
    pressed: (action) => fresh.delete(action),
    clear() { fresh.clear(); turned = false; },
    button(element, action) {
      element.addEventListener("pointerdown", (event) => { event.preventDefault(); event.stopPropagation(); element.setPointerCapture(event.pointerId); element.classList.add("down"); press(action); });
      for (const end of ["pointerup", "pointercancel"] as const) element.addEventListener(end, () => { element.classList.remove("down"); down.delete(action); });
    },
  };
  return input;
}
