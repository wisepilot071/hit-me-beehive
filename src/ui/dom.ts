import { drawMark, type MarkId } from "../characters/marks";

type Child = Node | string | null | undefined | false;
type Props = Record<string, unknown>;

/** Makes an element. Small on purpose: the whole interface is plain HTML. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props | null = null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (key === "class") node.className = String(value);
    else if (key === "style" || key.includes("-")) node.setAttribute(key, String(value));
    else (node as unknown as Record<string, unknown>)[key] = value;
  }
  node.append(...children.filter((child): child is Node | string => Boolean(child)));
  return node;
}

/** A torn paper edge as a clip path. Every sheet is torn differently. */
export function torn(rough = 7, steps = 26): string {
  const points: string[] = [], bite = () => (Math.random() * rough).toFixed(1);
  for (let index = 0; index <= steps; index += 1) points.push(`${((index / steps) * 100).toFixed(1)}% ${bite()}px`);
  for (let index = 1; index <= steps / 2; index += 1) points.push(`calc(100% - ${bite()}px) ${((index / (steps / 2)) * 100).toFixed(1)}%`);
  for (let index = steps; index >= 0; index -= 1) points.push(`${((index / steps) * 100).toFixed(1)}% calc(100% - ${bite()}px)`);
  for (let index = steps / 2; index > 0; index -= 1) points.push(`${bite()}px ${((index / (steps / 2)) * 100).toFixed(1)}%`);
  return `polygon(${points.join(",")})`;
}

/** A sheet of cream paper on a torn red one. */
export function sheet(name: string, ...children: Child[]): HTMLElement {
  const inner = el("div", { class: "sheet-inner" }, ...children), back = el("div", { class: "sheet-back" }), front = el("div", { class: "sheet-front" });
  back.style.clipPath = torn(12, 34);
  front.style.clipPath = torn(6, 40);
  return el("section", { class: `sheet ${name}` }, back, front, inner);
}

export function button(text: string, press: () => void, look: "main" | "plain" | "quiet" = "main"): HTMLButtonElement {
  const node = el("button", { class: `button ${look}`, type: "button", onclick: press }, el("span", null, text));
  if (look !== "quiet") node.style.clipPath = torn(4, 14);
  return node;
}

export function markPicture(mark: MarkId, size: number, color: string): HTMLCanvasElement {
  const canvas = el("canvas", { class: "mark" }), sharp = 2;
  canvas.width = canvas.height = size * sharp;
  canvas.style.width = canvas.style.height = `${size}px`;
  drawMark(canvas.getContext("2d")!, mark, 0, 0, size * sharp, color);
  return canvas;
}

/** Shows one screen at a time, and hands the keyboard to its main button. */
export class Screens {
  private current: HTMLElement | null = null;

  constructor(readonly root: HTMLElement) {}

  /** Shows a screen until `done` is called, and returns what it was called with. */
  show<T>(name: string, build: (done: (value: T) => void) => Child[]): Promise<T> {
    return new Promise((resolve) => {
      const screen = el("div", { class: `screen ${name}` });
      const done = (value: T) => { if (this.current === screen) this.clear(); else screen.remove(); resolve(value); };
      screen.append(...build(done).filter((child): child is Node | string => Boolean(child)));
      this.clear();
      this.current = screen;
      this.root.append(screen);
      (screen.querySelector<HTMLElement>("[data-first]") ?? screen.querySelector<HTMLElement>("button.main"))?.focus({ preventScroll: true });
    });
  }

  /** Lays something over the current screen, such as the settings. */
  over<T>(name: string, build: (done: (value: T) => void) => Child[]): Promise<T> {
    return new Promise((resolve) => {
      const before = document.activeElement as HTMLElement | null, layer = el("div", { class: `screen over ${name}` });
      const done = (value: T) => { layer.remove(); before?.focus?.({ preventScroll: true }); resolve(value); };
      layer.append(...build(done).filter((child): child is Node | string => Boolean(child)));
      this.root.append(layer);
      (layer.querySelector<HTMLElement>("[data-first]") ?? layer.querySelector<HTMLElement>("button.main"))?.focus({ preventScroll: true });
    });
  }

  clear(): void { this.current?.remove(); this.current = null; }
}
