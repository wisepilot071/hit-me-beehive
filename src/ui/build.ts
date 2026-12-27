import { say, TEXT } from "../data/text";
import { TOWERS } from "../data/town";
import type { Night } from "../rules/night";
import { button, el, type Screens } from "./dom";

/** Light becomes streets, trees and wheels. The town behind the cards changes at once. */
export function buildScreen(screens: Screens, night: Night, built: () => void): Promise<void> {
  return screens.over<void>("build", (done) => {
    const { build } = TEXT, have = el("p", { class: "have" }), cards = el("div", { class: "build-cards" }), next = TOWERS[night.tower + 1], go = button(next ? say(build.done, { tower: TEXT.places[next.block] }) : build.last, () => done());
    const draw = () => {
      have.textContent = say(build.have, { light: Math.floor(night.player.light) });
      cards.replaceChildren(...night.offers().map((offer) => {
        const { name, line } = build[offer.id], poor = night.player.light < offer.cost;
        return el("button", { class: "build-card", type: "button", disabled: poor, onclick: () => { if (night.build(offer.id)) { built(); draw(); } } }, el("b", null, name), el("span", null, line), el("em", null, poor ? say(build.poor, { cost: offer.cost }) : say(build.cost, { cost: offer.cost, votes: offer.votes })));
      }));
    };
    draw();
    return [el("div", { class: "build-panel" }, el("h2", null, build.heading), have, cards, el("div", { class: "row" }, go))];
  });
}
