import { TEXT } from "../data/text";
import { button, el, sheet, type Screens } from "./dom";

/** Every button and what it does, for fingers or for keys. */
export function helpScreen(screens: Screens, touch: boolean): Promise<void> {
  const { help } = TEXT;
  return screens.over<void>("help", (done) => [
    sheet("help-sheet", el("h2", null, help.heading), el("dl", { class: touch ? "help-list by-finger" : "help-list" }, ...(touch ? help.touch : help.keys).flatMap(([name, what]) => [el("dt", null, name), el("dd", null, what)])), el("div", { class: "row" }, button(help.close, () => done()))),
  ]);
}
