import type { Input } from "../kit/input";
import { GIFTS, type EnvelopeId, type GiftId } from "../data/gifts";
import { FAMILY_TEXT, say, TEXT } from "../data/text";
import type { RouteState } from "../rules/state";
import { button, el, torn, type Screens } from "./dom";

export type Lesson = keyof typeof TEXT.teach;

/** What little is on screen during play: one number, one line, a price beside a window. The rest is told by the world. */
export class PlayScreen {
  readonly root = el("div", { class: "play" });
  private readonly carried = el("div", { class: "big" }, "0");
  private readonly bank = el("div", { class: "bank" });
  private readonly teach = el("div", { class: "teach", hidden: true, role: "status" });
  private readonly chip = el("div", { class: "gift-chip", hidden: true });
  private readonly prices: HTMLElement[] = [];
  private readonly touch = el("div", { class: "touch", hidden: true });
  private readonly giftButton: HTMLElement;
  private readonly shoutButton: HTMLElement;
  private lesson: Lesson | null = null;
  private shown = 0;
  private last = { carried: -1, bank: -1, chip: "" };

  constructor(parent: HTMLElement, input: Input, pause: () => void) {
    const round = (name: "bounce" | "turn" | "shout" | "gift") => { const node = el("button", { class: `use-${name}`, type: "button" }, TEXT.touch[name]); input.button(node, name); return node; };
    this.giftButton = round("gift");
    this.shoutButton = round("shout");
    this.touch.append(round("bounce"), round("turn"), this.shoutButton, this.giftButton);
    this.teach.style.clipPath = torn(4, 20);
    this.root.append(el("div", { class: "luck" }, this.carried, this.bank), this.chip, this.teach, this.touch, el("button", { class: "pause-button", type: "button", onclick: pause }, TEXT.touch.pause));
    parent.append(this.root);
    const showTouch = () => { this.touch.hidden = !input.touch; };
    showTouch();
    input.onTouch = showTouch;
  }

  /** A line at the top that fades by itself. */
  note(text: string, small = "", gold = false): void {
    for (const old of this.root.querySelectorAll(".note")) old.remove();
    const node = el("div", { class: `note${gold ? " gold" : ""}`, role: "status" }, text, small && el("small", null, small));
    this.root.append(node);
    setTimeout(() => node.remove(), 2700);
  }

  /** One short lesson at the bottom, until the player has done it. */
  setLesson(lesson: Lesson | null): void {
    if (lesson === this.lesson) return;
    this.lesson = lesson;
    this.teach.hidden = lesson === null;
    if (lesson) this.teach.textContent = TEXT.teach[lesson];
  }

  /** Floats the price and the family's line beside each open window. */
  setPrices(state: RouteState, place: (slot: number) => { x: number; y: number; seen: boolean; near: number }): void {
    const open = state.phase === "walk" ? state.open.filter((entry) => !entry.lit) : [];
    while (this.prices.length < 3) { const node = el("div", { class: "price", hidden: true }); node.style.clipPath = torn(4, 16); this.prices.push(node); this.root.prepend(node); }
    let nearest = -1, least = 13;
    const places = open.map((entry) => place(entry.slot));
    places.forEach((spot, index) => { if (spot.seen && spot.near < least) { least = spot.near; nearest = index; } });
    this.prices.forEach((node, index) => {
      const entry = open[index], spot = places[index];
      // Only the closest window speaks, so that cards never cover each other.
      if (!entry || !spot || index !== nearest) { node.hidden = true; return; }
      node.hidden = false;
      const half = 140, x = Math.min(this.root.clientWidth - half - 8, Math.max(half + 8, spot.x)), y = Math.max(this.root.clientHeight * 0.13 + 215, spot.y);
      node.style.left = `${x}px`; node.style.top = `${y}px`;
      if (node.dataset["family"] === entry.family && node.dataset["bank"] === String(state.purse.banked)) return;
      node.dataset["family"] = entry.family; node.dataset["bank"] = String(state.purse.banked);
      const text = FAMILY_TEXT[entry.family]!, enough = state.stage.kind !== "street" || state.purse.banked >= entry.price;
      node.classList.toggle("poor", !enough);
      node.replaceChildren(el("b", null, text.name), el("span", null, `${text.trade}. ${text.line}`), el("div", { class: "cost" }, entry.price > 0 ? (enough ? say(TEXT.play.price, { price: entry.price.toLocaleString("en") }) : say(TEXT.play.need, { price: entry.price.toLocaleString("en"), luck: state.purse.banked.toLocaleString("en") })) : TEXT.play.wake));
    });
  }

  update(state: RouteState, dt: number): void {
    // The number runs after the real value, which makes every hit count twice for the eye.
    this.shown += (state.purse.carried - this.shown) * Math.min(1, dt * 9);
    if (Math.abs(state.purse.carried - this.shown) < 0.6) this.shown = state.purse.carried;
    const carried = Math.round(this.shown), { banked } = state.purse;
    if (carried !== this.last.carried) { this.carried.textContent = carried.toLocaleString("en"); this.last.carried = carried; }
    if (banked !== this.last.bank) { this.bank.textContent = say(TEXT.play.banked, { luck: Math.round(banked).toLocaleString("en") }); this.last.bank = banked; }
    const gift = state.gifts.find((entry) => GIFTS[entry.id].use === "press"), chip = gift && state.phase === "barrage" ? `${TEXT.gifts[gift.id].name}: ${gift.left}` : "";
    if (chip !== this.last.chip) { this.chip.hidden = chip === ""; this.chip.textContent = chip; this.last.chip = chip; }
    this.giftButton.hidden = !gift || gift.left <= 0;
    this.shoutButton.hidden = state.phase !== "barrage" || state.shoutsLeft <= 0;
  }

  remove(): void { this.root.remove(); }
}

/** The Paper Boat brings two envelopes. Pick one. */
export function envelopeScreen(screens: Screens): Promise<0 | 1> {
  return screens.over<0 | 1>("envelope-screen", (done) => [el("div", { class: "fortune-body" }, el("h2", null, TEXT.envelope.choose), el("div", { class: "envelopes" }, ...([0, 1] as const).map((which) => el("button", { class: "envelope", type: "button", "aria-label": `${TEXT.envelope.open} ${which + 1}`, onclick: () => done(which) }))))]);
}

export const envelopeText = (envelope: EnvelopeId): string => TEXT.envelope[envelope];

/** Two falls in the same place: Auntie Mei offers a gift, and the player may refuse. */
export function meiScreen(screens: Screens, gift: GiftId): Promise<boolean> {
  return screens.over<boolean>("mei-screen", (done) => [el("div", { class: "fortune-body" }, el("h2", null, TEXT.mei.offer), el("div", { class: "row" }, button(say(TEXT.mei.offerYes, { gift: TEXT.gifts[gift].name }), () => done(true)), button(TEXT.mei.offerNo, () => done(false), "plain")))]);
}
