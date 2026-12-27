import type { Save, Settings } from "../core/save";
import { TEXT } from "../data/text";
import { button, el, sheet, type Screens } from "./dom";

export function settingsScreen(screens: Screens, save: Save, apply: () => void): Promise<void> {
  return screens.over<void>("settings", (done) => {
    const { settings } = save.data, text = TEXT.settings, change = <K extends keyof Settings>(key: K, value: Settings[K]) => { settings[key] = value; save.write(); apply(); };
    const field = (name: string, control: HTMLElement) => el("label", { class: "field" }, el("span", null, name), control);
    const slider = (key: "music" | "effects") => field(text[key], el("input", { type: "range", min: "0", max: "1", step: "0.05", value: String(settings[key]), oninput: (event: Event) => change(key, Number((event.target as HTMLInputElement).value)) }));
    const box = (key: "calm" | "large" | "left" | "open") => field(text[key], el("input", { type: "checkbox", checked: settings[key], onchange: (event: Event) => change(key, (event.target as HTMLInputElement).checked) }));
    const quality = el("select", { onchange: (event: Event) => change("quality", (event.target as HTMLSelectElement).value as Settings["quality"]) }, ...(["auto", "high", "low"] as const).map((id) => el("option", { value: id, selected: settings.quality === id }, text[id])));
    let sure = false;
    const reset = button(text.reset, () => { if (!sure) { sure = true; reset.firstElementChild!.textContent = text.resetSure; return; } save.reset(); apply(); done(); }, "quiet");
    return [sheet("settings-sheet", el("h2", null, text.heading), el("div", { class: "fields" }, slider("music"), slider("effects"), box("calm"), field(text.quality, quality), box("large"), box("left"), box("open")), save.blocked && el("p", null, text.blocked), el("div", { class: "row" }, button(text.close, () => done()), reset))];
  });
}

export function pauseScreen(screens: Screens, settings: () => Promise<void>, help: () => Promise<void>): Promise<"resume" | "leave"> {
  return screens.over("pause", (done) => [sheet("pause-sheet", el("h2", null, TEXT.pause.heading), el("div", { class: "row" }, button(TEXT.pause.resume, () => done("resume")), button(TEXT.help.open, () => void help(), "plain"), button(TEXT.pause.settings, () => void settings(), "plain")), el("div", { class: "row" }, button(TEXT.pause.leave, () => done("leave"), "quiet")))]);
}
