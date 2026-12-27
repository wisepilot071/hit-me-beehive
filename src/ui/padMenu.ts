import type { Input } from "../kit/input";

/** Lets arrow keys and a gamepad move through the menus. During play the same buttons carry the chair instead. */
export function connectMenus(layer: HTMLElement, input: Input): void {
  let held = "", wait = 0;

  function move(dx: number, dy: number): void {
    const screens = layer.querySelectorAll<HTMLElement>(".screen"), top = screens[screens.length - 1];
    if (!top) return;
    const stops = [...top.querySelectorAll<HTMLElement>("button:not(:disabled), input, select, [tabindex='0']")].filter((stop) => stop.getClientRects().length > 0), now = document.activeElement as HTMLElement | null;
    if (!now || !stops.includes(now)) { stops[0]?.focus(); return; }
    const from = now.getBoundingClientRect(), fx = from.left + from.width / 2, fy = from.top + from.height / 2;
    let best: HTMLElement | null = null, least = Infinity;
    for (const stop of stops) {
      if (stop === now) continue;
      const to = stop.getBoundingClientRect(), x = to.left + to.width / 2 - fx, y = to.top + to.height / 2 - fy, ahead = x * dx + y * dy, aside = Math.abs(x * dy) + Math.abs(y * dx);
      if (ahead > 4 && ahead + aside * 2.2 < least) { least = ahead + aside * 2.2; best = stop; }
    }
    best?.focus();
  }

  addEventListener("keydown", (event) => {
    const way = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as const)[event.key as "ArrowUp"];
    if (!way || input.active || (event.target as HTMLElement | null)?.closest?.("input, select") || !layer.querySelector(".screen button, .screen [tabindex]")) return;
    event.preventDefault();
    move(way[0], way[1]);
  });

  /** Presses whatever has the focus: buttons, routes on the map, tick boxes and lists. */
  function act(): void {
    const title = layer.querySelector(".title"), target = document.activeElement;
    if (title) { title.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); return; }
    if (target instanceof HTMLSelectElement) { target.selectedIndex = (target.selectedIndex + 1) % target.options.length; target.dispatchEvent(new Event("change", { bubbles: true })); return; }
    if (target instanceof HTMLElement) target.click(); else target?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  }

  /** Left and right move a slider instead of the focus. */
  function slide(way: number): boolean {
    const target = document.activeElement;
    if (!(target instanceof HTMLInputElement) || target.type !== "range") return false;
    if (way > 0) target.stepUp(2); else target.stepDown(2);
    target.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  }

  function look(now: number): void {
    requestAnimationFrame(look);
    const pad = input.active ? null : [...(navigator.getGamepads?.() ?? [])].find(Boolean);
    if (!pad) return;
    const on = (index: number) => Boolean(pad.buttons[index]?.pressed), x = pad.axes[0] ?? 0, y = pad.axes[1] ?? 0;
    const want = on(0) ? "press" : on(12) || y < -0.6 ? "up" : on(13) || y > 0.6 ? "down" : on(14) || x < -0.6 ? "left" : on(15) || x > 0.6 ? "right" : "";
    if (want === held && now < wait) return;
    if (want === held && want === "press") return;
    wait = now + (want === held ? 160 : 380);
    held = want;
    if (want === "press") act();
    else if ((want === "left" || want === "right") && slide(want === "left" ? -1 : 1)) return;
    else if (want) move(want === "left" ? -1 : want === "right" ? 1 : 0, want === "up" ? -1 : want === "down" ? 1 : 0);
  }
  requestAnimationFrame(look);
}
