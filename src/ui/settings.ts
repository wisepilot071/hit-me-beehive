import type { Save, Settings } from "../core/save";
import { GIFTS, PAIRS, type GiftId } from "../data/gifts";
import { RUN } from "../data/stages";
import { TEXT } from "../data/text";
import { button, el, sheet, type Screens } from "./dom";

export function settingsScreen(screens: Screens, save: Save, apply: () => void): Promise<void> {
  return screens.over<void>("settings", (done) => {
    const { settings } = save.data, text = TEXT.settings, change = <K extends keyof Settings>(key: K, value: Settings[K]) => { settings[key] = value; save.write(); apply(); };
    const field = (name: string, control: HTMLElement) => el("label", { class: "field" }, el("span", null, name), control);
    const slider = (key: "music" | "effects") => field(text[key], el("input", { type: "range", min: "0", max: "1", step: "0.05", value: String(settings[key]), oninput: (event: Event) => change(key, Number((event.target as HTMLInputElement).value)) }));
    const box = (key: "calm" | "large" | "left" | "toggle" | "rhythm" | "open") => field(text[key], el("input", { type: "checkbox", checked: settings[key], onchange: (event: Event) => change(key, (event.target as HTMLInputElement).checked) }));
    const quality = el("select", { onchange: (event: Event) => change("quality", (event.target as HTMLSelectElement).value as Settings["quality"]) }, ...(["auto", "high", "low"] as const).map((id) => el("option", { value: id, selected: settings.quality === id }, text[id])));
    let sure = false;
    const reset = button(text.reset, () => { if (!sure) { sure = true; reset.firstElementChild!.textContent = text.resetSure; return; } save.reset(); apply(); done(); }, "quiet");
    const close = button(text.close, () => done());
    return [sheet("settings-sheet", el("h2", null, text.heading), el("div", { class: "fields" }, slider("music"), slider("effects"), box("calm"), field(text.quality, quality), box("large"), box("left"), box("toggle"), box("rhythm"), box("open")), save.blocked && el("p", null, text.blocked), el("div", { class: "row" }, close, reset))];
  });
}

export function pauseScreen(screens: Screens, settings: () => Promise<void>): Promise<"resume" | "restart" | "leave"> {
  return screens.over("pause", (done) => [sheet("pause-sheet", el("h2", null, TEXT.pause.heading), el("div", { class: "row" }, button(TEXT.pause.resume, () => done("resume")), button(TEXT.pause.settings, () => void settings(), "plain")), el("div", { class: "row" }, button(TEXT.pause.restart, () => done("restart"), "quiet"), button(TEXT.pause.leave, () => done("leave"), "quiet")))]);
}

/** Everything that was found: gifts, secret pairs, cats. */
export function bookScreen(screens: Screens, save: Save): Promise<void> {
  return screens.over<void>("book", (done) => {
    const { gifts, pairs, cats } = save.data, line = (name: string, found: boolean) => el("span", found ? null : { class: "missing" }, found ? name : TEXT.book.unknown);
    return [sheet("book-sheet", el("h2", null, TEXT.book.heading),
      el("h3", null, TEXT.book.gifts), el("div", { class: "book-list" }, ...(Object.keys(GIFTS) as GiftId[]).map((id) => line(TEXT.gifts[id].name, gifts.includes(id)))),
      el("h3", null, TEXT.book.pairs), el("div", { class: "book-list" }, ...PAIRS.map((pair) => line(TEXT.pairs[pair.id], pairs.includes(pair.id)))),
      el("h3", null, TEXT.book.cats), el("div", { class: "book-list" }, ...RUN.map((stage) => line(TEXT.stage[stage].name, cats.includes(stage)))), button(TEXT.book.close, () => done()))];
  });
}
