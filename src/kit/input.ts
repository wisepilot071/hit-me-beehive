// Adapted from the Mint three.js starter kit (MIT, see LICENSE in this folder): keyboard, mouse, gamepad and touch as one thing.
export type Action = "up" | "down" | "left" | "right" | "jump" | "run" | "flash" | "ride" | "power" | "next" | "see" | "view" | "pause";

const KEYS: Record<string, Action> = {
  KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
  Space: "jump", ShiftLeft: "run", ShiftRight: "run", KeyF: "flash", KeyE: "ride", KeyQ: "power", Tab: "next", KeyC: "see", KeyV: "view", Escape: "pause", KeyP: "pause",
};
const PAD: [number, Action][] = [[0, "jump"], [1, "flash"], [2, "power"], [3, "ride"], [4, "next"], [5, "see"], [7, "run"], [10, "run"], [9, "pause"], [12, "up"], [13, "down"], [14, "left"], [15, "right"]];
/** Actions that last as long as the key is held. */
const HELD: ReadonlySet<Action> = new Set<Action>(["up", "down", "left", "right", "run", "see"]);
const REACH = 52, MOUSE = 0.0024, DRAG = 0.0062, PAD_LOOK = 0.045;

export interface Command { /** Right and ahead, seen from the camera. */ x: number; y: number; run: boolean; jump: boolean; flash: boolean; ride: boolean; power: boolean }

export interface Input {
  /** What the player wants right now. Presses are handed out once. */
  read(): Command;
  /** How far the player looked around since the last picture. */
  look(): { x: number; y: number };
  /** Number key of a power, 0 for none. */
  choice(): number;
  pressed(action: Action): boolean;
  holds(action: Action): boolean;
  /** Forgets old presses, for the start of a night. */
  clear(): void;
  /** Connects a round button on a touch screen. */
  button(element: HTMLElement, action: Action): void;
  /** Gives the mouse back to menus. */
  release(): void;
  active: boolean;
  readonly touch: boolean;
  onTouch: (() => void) | null;
}

export function createInput(surface: HTMLElement): Input {
  const down = new Set<Action>(), fresh = new Set<Action>(), padDown = new Set<Action>(), stick = { x: 0, y: 0 }, turn = { x: 0, y: 0 };
  let finger: { id: number; x: number; y: number } | null = null, eye: { id: number; x: number; y: number } | null = null, number = 0, touch = matchMedia("(pointer: coarse)").matches;
  const press = (action: Action) => { if (!down.has(action)) fresh.add(action); down.add(action); };

  addEventListener("keydown", (event) => {
    const target = event.target as HTMLElement | null;
    if (!input.active || target?.closest("input, select") || event.ctrlKey || event.metaKey || event.altKey) return;
    if (/^Digit[1-8]$/.test(event.code) && !event.repeat) { number = Number(event.code.slice(5)); return; }
    const action = KEYS[event.code];
    if (!action) return;
    if (target?.closest("button") && event.code === "Space") target.blur();
    event.preventDefault();
    // A key that was already held while the town was still being built counts from its next repeat on.
    if (!event.repeat) press(action); else if (HELD.has(action)) down.add(action);
  });
  addEventListener("keyup", (event) => { const action = KEYS[event.code]; if (action) down.delete(action); });
  addEventListener("blur", () => { down.clear(); stick.x = stick.y = 0; });
  addEventListener("mousemove", (event) => { if (input.active && (document.pointerLockElement || (event.buttons & 1 && !touch))) { turn.x += event.movementX * MOUSE; turn.y += event.movementY * MOUSE; } });

  const ring = document.createElement("div"), knob = document.createElement("div");
  ring.className = "stick"; knob.className = "knob"; ring.append(knob); surface.append(ring);
  surface.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch" && !touch) { touch = true; input.onTouch?.(); }
    if (!input.active || (event.target as HTMLElement).closest("button, .screen")) return;
    if (event.pointerType !== "touch") { void Promise.resolve(surface.requestPointerLock?.()).catch(() => undefined); return; }
    // The left half of the screen runs, the right half looks around.
    if (event.clientX < innerWidth / 2 && !finger) { finger = { id: event.pointerId, x: event.clientX, y: event.clientY }; ring.style.display = "block"; ring.style.left = `${event.clientX}px`; ring.style.top = `${event.clientY}px`; knob.style.transform = ""; }
    else eye ??= { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  addEventListener("pointermove", (event) => {
    if (eye && event.pointerId === eye.id) { turn.x += (event.clientX - eye.x) * DRAG; turn.y += (event.clientY - eye.y) * DRAG; eye.x = event.clientX; eye.y = event.clientY; }
    if (!finger || event.pointerId !== finger.id) return;
    const dx = event.clientX - finger.x, dy = event.clientY - finger.y, far = Math.max(1, Math.hypot(dx, dy) / REACH);
    stick.x = dx / far / REACH; stick.y = -dy / far / REACH;
    knob.style.transform = `translate(${dx / far}px, ${dy / far}px)`;
  });
  const lift = (event: PointerEvent) => { if (eye?.id === event.pointerId) eye = null; if (!finger || event.pointerId !== finger.id) return; finger = null; stick.x = stick.y = 0; ring.style.display = "none"; };
  addEventListener("pointerup", lift);
  addEventListener("pointercancel", lift);

  function readPad(): { x: number; y: number } {
    const pad = [...(navigator.getGamepads?.() ?? [])].find(Boolean), dead = (value = 0) => (Math.abs(value) > 0.18 ? value : 0);
    for (const [index, action] of PAD) {
      const on = Boolean(pad?.buttons[index]?.pressed);
      if (on && !padDown.has(action)) { padDown.add(action); press(action); }
      if (!on && padDown.has(action) && !PAD.some(([other, same]) => same === action && pad?.buttons[other]?.pressed)) { padDown.delete(action); down.delete(action); }
    }
    turn.x += dead(pad?.axes[2]) * PAD_LOOK; turn.y += dead(pad?.axes[3]) * PAD_LOOK;
    return { x: dead(pad?.axes[0]), y: -dead(pad?.axes[1]) };
  }

  const input: Input = {
    active: false, onTouch: null,
    get touch() { return touch; },
    read() {
      const pad = readPad(), x = Number(down.has("right")) - Number(down.has("left")) + stick.x + pad.x, y = Number(down.has("up")) - Number(down.has("down")) + stick.y + pad.y, far = Math.max(1, Math.hypot(x, y));
      const command = { x: x / far, y: y / far, run: down.has("run"), jump: fresh.has("jump"), flash: fresh.has("flash"), ride: fresh.has("ride"), power: fresh.has("power") };
      for (const action of ["jump", "flash", "ride", "power", "run", "see"] as const) fresh.delete(action);
      return command;
    },
    look() { const seen = { x: turn.x, y: turn.y }; turn.x = turn.y = 0; return seen; },
    choice() { const now = number; number = 0; return now; },
    pressed: (action) => fresh.delete(action),
    holds: (action) => down.has(action),
    clear() { fresh.clear(); number = 0; turn.x = turn.y = 0; },
    release() { if (document.pointerLockElement) document.exitPointerLock(); down.clear(); },
    button(element, action) {
      element.addEventListener("pointerdown", (event) => { event.preventDefault(); event.stopPropagation(); element.setPointerCapture(event.pointerId); element.classList.add("down"); press(action); });
      for (const end of ["pointerup", "pointercancel"] as const) element.addEventListener(end, () => { element.classList.remove("down"); down.delete(action); });
    },
  };
  return input;
}
