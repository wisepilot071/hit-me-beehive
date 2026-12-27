import type { Save } from "../core/save";
import { say, TEXT } from "../data/text";
import { TOWERS } from "../data/town";
import { button, el, sheet, type Screens } from "./dom";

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
      setTimeout(done, 2300);
    };
    addEventListener("keydown", go); addEventListener("pointerdown", go);
    return [hook, el("p", { class: "place" }, TEXT.title.place), press];
  });
}

export function noticeScreen(screens: Screens, settings: () => Promise<void>): Promise<void> {
  return screens.show<void>("notice", (done) => [
    sheet("notice", el("h2", null, TEXT.notice.heading), el("p", { class: "lede" }, TEXT.notice.body), el("div", { class: "row" }, button(TEXT.notice.play, () => done()), button(TEXT.notice.settings, () => void settings(), "plain"))),
  ]);
}

export type MenuChoice = { kind: "go" } | { kind: "new" } | { kind: "tower"; tower: number } | { kind: "settings" };

/** Run on, start again, or begin at any tower that was reached before. */
export function menuScreen(screens: Screens, { data }: Save): Promise<MenuChoice> {
  return screens.show<MenuChoice>("menu", (done) => {
    const { night, reached, settings, best } = data, open = settings.open ? TOWERS.length - 1 : reached;
    const towers = TOWERS.map((tower, index) => el("button", { class: "tower-card", type: "button", disabled: index > open, title: index > open ? TEXT.menu.locked : "", style: `--tone:${tower.color}`, onclick: () => done({ kind: "tower", tower: index }) }, el("i", null, String(index + 1)), el("b", null, tower.devil.name), el("span", null, TEXT.powers[tower.power].name)));
    return [sheet("menu-sheet", el("h2", null, TEXT.menu.heading), best > 0 && el("p", null, say(TEXT.menu.best, { hits: best.toLocaleString("en") })),
      el("div", { class: "row" }, button(night ? say(TEXT.menu.go, { number: night.tower + 1 }) : TEXT.story.go, () => done({ kind: "go" })), night && button(TEXT.menu.again, () => done({ kind: "new" }), "plain"), button(TEXT.menu.settings, () => done({ kind: "settings" }), "plain")),
      el("h3", null, TEXT.menu.towers), el("div", { class: "tower-cards" }, ...towers))];
  });
}
