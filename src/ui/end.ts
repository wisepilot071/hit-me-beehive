import { say, TEXT } from "../data/text";
import { TOWERS } from "../data/town";
import type { Night } from "../rules/night";
import { button, el, sheet, type Screens } from "./dom";
import { shareScreen } from "./share";
import type { Dress } from "../characters/marks";

/** The town votes. Every hit was a vote, and so was every lamp and tree. */
export function endScreen(screens: Screens, night: Night, dress: Dress): Promise<"again" | "menu"> {
  return screens.show("end", (done) => {
    const { end } = TEXT, order = night.ranking(true), { player } = night, place = order.indexOf(player) + 1, mayor = place === 1, most = night.votes(order[0]!);
    return [sheet("end-sheet", el("h2", null, mayor ? end.mayor : say(end.second, { name: order[0]!.name })), el("p", null, mayor ? say(end.mayorLine, { votes: night.votes(player).toLocaleString("en") }) : say(end.secondLine, { place })),
      el("ol", { class: "votes" }, ...order.map((runner) => el("li", { class: runner === player ? "me" : "", style: `--share:${(night.votes(runner) / most) * 100}%` }, el("span", null, runner === player ? TEXT.play.you : runner.name), el("b", null, night.votes(runner).toLocaleString("en"))))),
      el("h3", null, end.towers), el("div", { class: "tower-row still" }, ...TOWERS.map((tower, index) => el("div", { class: "tower-chip done", style: `--tone:${tower.color}` }, el("i", null, String(index + 1)), el("b", null, String(player.hitsAt[index]))))),
      el("p", null, `${end.total}: ${player.hits.toLocaleString("en")}. ${end.row}: ${player.best.toFixed(1)}`),
      el("div", { class: "row" }, button(end.again, () => done("again")), button(end.share, () => void shareScreen(screens, { dress, hits: player.hits, powers: player.powers.length, wear: Math.round(player.wear), link: location.href.split("#")[0]! }), "plain"), button(end.menu, () => done("menu"), "quiet")))];
  });
}
