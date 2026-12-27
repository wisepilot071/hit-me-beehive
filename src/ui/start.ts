import { KEEPSAKE, MARKS, type MarkId } from "../characters/marks";
import type { Dress } from "../characters/cast";
import { MODE_ORDER, type ModeId } from "../data/difficulty";
import { CAPES, COLOR } from "../data/palettes";
import { TEXT } from "../data/text";
import type { Save } from "../core/save";
import { button, el, markPicture, sheet, type Screens } from "./dom";

/** Two words, and any key. */
export function titleScreen(screens: Screens, touch: boolean, fire: () => void): Promise<void> {
  return screens.show<void>("title", (done) => {
    const hook = el("h1", { class: "hook" }, TEXT.title.hook), press = el("p", { class: "press" }, touch ? TEXT.title.tap : TEXT.title.press);
    let fired = false;
    const go = (event: Event) => {
      if (event instanceof KeyboardEvent && (event.ctrlKey || event.metaKey || event.altKey || event.key === "Tab")) return;
      if (fired) return;
      fired = true;
      hook.closest(".screen")!.classList.add("cracked");
      fire();
      removeEventListener("keydown", go); removeEventListener("pointerdown", go);
      setTimeout(done, 2900);
    };
    addEventListener("keydown", go); addEventListener("pointerdown", go);
    return [hook, press];
  });
}

export function noticeScreen(screens: Screens, settings: () => Promise<void>): Promise<void> {
  return screens.show<void>("notice", (done) => [
    sheet("notice", el("h2", null, TEXT.notice.heading), el("p", { class: "lede" }, TEXT.notice.body), el("div", { class: "row" }, button(TEXT.notice.play, () => done()), button(TEXT.notice.settings, () => void settings(), "plain"))),
  ]);
}

/** Three helmets on a shelf: clean, sooty, half destroyed. */
function helmetPicture(damage: number): HTMLCanvasElement {
  const canvas = el("canvas"), pen = canvas.getContext("2d")!;
  canvas.width = canvas.height = 260;
  pen.fillStyle = "#F1ECDF"; pen.beginPath(); pen.ellipse(130, 128, 104, 108, 0, 0, 7); pen.fill(); pen.fillRect(52, 160, 156, 78);
  pen.fillStyle = "#1D1518"; pen.beginPath(); pen.moveTo(46, 100); pen.lineTo(214, 100); pen.lineTo(202, 176); pen.lineTo(58, 176); pen.fill();
  pen.fillStyle = "#C4541C"; pen.fillRect(116, 108, 28, 62); pen.fillStyle = "#FFC21A"; for (let dot = 0; dot < 12; dot += 1) pen.fillRect(119 + (dot % 3) * 9, 112 + Math.floor(dot / 3) * 14, 4, 6);
  for (let spot = 0; spot < damage * 24; spot += 1) { const angle = spot * 2.4, far = 20 + ((spot * 37) % 84); pen.globalAlpha = 0.5; pen.fillStyle = "#2A2420"; pen.beginPath(); pen.ellipse(130 + Math.cos(angle) * far, 124 + Math.sin(angle) * far, 9 + (spot % 5) * 4, 6 + (spot % 3) * 5, angle, 0, 7); pen.fill(); }
  pen.globalAlpha = 1;
  if (damage > 1) {
    pen.fillStyle = "#2b0e0c"; pen.beginPath(); pen.moveTo(188, 4); pen.lineTo(262, 20); pen.lineTo(262, 150); pen.lineTo(226, 132); pen.lineTo(206, 96); pen.lineTo(214, 70); pen.lineTo(182, 48); pen.fill();
    pen.strokeStyle = "#E6D9BC"; pen.lineWidth = 3; for (const [x, y] of [[60, 104], [92, 172], [150, 102], [196, 170], [208, 112]] as const) { pen.beginPath(); pen.moveTo(128, 138); pen.lineTo((128 + x) / 2 + 8, (138 + y) / 2 - 6); pen.lineTo(x, y); pen.stroke(); }
    pen.strokeStyle = "#FF7A1A"; pen.lineWidth = 5; pen.beginPath(); pen.moveTo(206, 96); pen.lineTo(214, 70); pen.lineTo(182, 48); pen.stroke();
  }
  return canvas;
}

export function modeScreen(screens: Screens, now: ModeId): Promise<ModeId> {
  return screens.show<ModeId>("table mode", (done) => {
    let chosen = now;
    const cards = MODE_ORDER.map((id, index) => {
      const card = el("button", { class: "helmet", type: "button", "aria-pressed": String(id === chosen), onclick: () => { if (chosen === id && card.dataset["seen"]) { done(id); return; } chosen = id; cards.forEach((other, at) => { other.setAttribute("aria-pressed", String(MODE_ORDER[at] === id)); delete other.dataset["seen"]; }); card.dataset["seen"] = "1"; } }, helmetPicture(index), el("b", null, TEXT.mode[id].name), el("span", null, TEXT.mode[id].line));
      return card;
    });
    return [el("div", { class: "shelf-wrap" }, el("h2", null, TEXT.mode.heading), el("div", { class: "shelf" }, ...cards), button(TEXT.mode.choose, () => done(chosen)))];
  });
}

/** Mark, cape and number on one screen, with "Use these" already chosen. */
export function setupScreen(screens: Screens, save: Save, preview: (dress: Dress) => void): Promise<void> {
  return screens.show<void>("setup-place", (done) => {
    const { dress, keepsake, neighbour } = save.data, marks: MarkId[] = keepsake ? [...MARKS, KEEPSAKE] : MARKS, capes = CAPES.length - (neighbour ? 0 : 1);
    const pick = (buttons: HTMLElement[], index: number) => { buttons.forEach((entry, at) => entry.setAttribute("aria-pressed", String(at === index))); preview(dress); };
    const markButtons: HTMLElement[] = marks.map((mark, index) => el("button", { class: "choice", type: "button", "aria-label": mark, "aria-pressed": String(mark === dress.mark), onclick: () => { dress.mark = mark; pick(markButtons, index); } }, markPicture(mark, 38, mark === KEEPSAKE ? COLOR.gold : COLOR.ash)));
    const capeButtons: HTMLElement[] = Array.from({ length: capes }, (_, index) => el("button", { class: "choice cape", type: "button", "aria-label": `${TEXT.setup.cape} ${index + 1}`, style: `background:${CAPES[index]}`, "aria-pressed": String(index === dress.cape), onclick: () => { dress.cape = index; pick(capeButtons, index); } }));
    const number = el("output", null, String(dress.number)), step = (by: number) => { dress.number = ((dress.number - 1 + by + 99) % 99) + 1; number.textContent = String(dress.number); };
    const use = button(TEXT.setup.use, () => { save.write(); done(); });
    use.dataset["first"] = "1";
    return [sheet("setup", el("h2", null, TEXT.setup.heading), el("div", null, el("p", null, TEXT.setup.mark), el("div", { class: "choices" }, ...markButtons)), el("div", null, el("p", null, TEXT.setup.cape), el("div", { class: "choices" }, ...capeButtons)),
      el("div", null, el("p", null, TEXT.setup.number), el("div", { class: "stepper" }, el("button", { type: "button", "aria-label": "-1", onclick: () => step(-1) }, "-"), number, el("button", { type: "button", "aria-label": "+1", onclick: () => step(1) }, "+"))), use)];
  });
}

