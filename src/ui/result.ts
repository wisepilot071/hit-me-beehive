import type { StageId } from "../data/stages";
import { say, TEXT } from "../data/text";
import type { EndingId } from "../rules/economy";
import { button, el, sheet, type Screens } from "./dom";

export interface ResultFacts { stage: StageId; failed: boolean; windows: number; total: number; hits: number; chain: number; best: { hits: boolean; chain: boolean }; next: StageId | null }

/** Three stamps land in a paper book. A failed run gets a kind word and a way back to the last fire. */
export function resultScreen(screens: Screens, facts: ResultFacts, stamp: () => void, share: () => Promise<void>): Promise<"next" | "retry" | "map"> {
  return screens.show("result", (done) => {
    if (facts.failed) return [sheet("result-sheet", el("h2", null, TEXT.result.failed), el("p", null, `${TEXT.mei.fallen} ${TEXT.result.failedLine}`), el("div", { class: "row" }, button(TEXT.result.retry, () => done("retry")), button(TEXT.result.back, () => done("map"), "plain")))];
    const stamps = ([[TEXT.result.windows, `${facts.windows}/${facts.total}`, false], [TEXT.result.hits, facts.hits.toLocaleString("en"), facts.best.hits], [TEXT.result.chain, facts.chain.toFixed(1), facts.best.chain]] as const).map(([name, value, best], index) => {
      const node = el("div", { class: "stamp", style: `animation-delay:${0.35 + index * 0.45}s; rotate:${[-4, 2, -2][index]}deg` }, el("div", { class: "big" }, value), el("span", null, name), best && el("small", null, TEXT.result.newBest));
      setTimeout(stamp, 480 + index * 450);
      return node;
    });
    const main = facts.next ? button(say(TEXT.result.next, { name: TEXT.stage[facts.next].name }), () => done("next")) : button(TEXT.result.back, () => done("map"));
    return [sheet("result-sheet", el("h2", null, `${TEXT.stage[facts.stage].name}: ${TEXT.result.heading.toLowerCase()}`), el("div", { class: "stamps" }, ...stamps), el("div", { class: "row" }, main, button(TEXT.result.share, () => void share(), "plain"), facts.next && button(TEXT.result.back, () => done("map"), "quiet")))];
  });
}

export function endingScreen(screens: Screens, ending: EndingId, lit: number, share: () => Promise<void>): Promise<void> {
  return screens.show<void>("ending", (done) => [sheet("ending-sheet", el("h2", null, TEXT.ending[ending].heading), el("p", null, TEXT.ending[ending].line), el("b", null, say(TEXT.map.windows, { lit })), el("div", { class: "row" }, button(TEXT.ending.share, () => void share()), button(TEXT.ending.map, () => done(), "plain")))]);
}

export function nightScreen(screens: Screens, waves: number, hits: number, best: boolean, share: () => Promise<void>): Promise<"again" | "map"> {
  return screens.show("result", (done) => [sheet("result-sheet", el("h2", null, TEXT.night.over), el("p", null, say(TEXT.night.line, { waves, hits: hits.toLocaleString("en") })), best && el("b", null, TEXT.result.newBest), el("div", { class: "row" }, button(TEXT.night.again, () => done("again")), button(TEXT.result.share, () => void share(), "plain"), button(TEXT.result.back, () => done("map"), "quiet")))]);
}
