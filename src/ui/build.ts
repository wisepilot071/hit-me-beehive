import { say, TEXT } from "../data/text";
import { BEATS, TOWERS } from "../data/town";
import type { Night } from "../rules/night";
import { button, el, type Screens } from "./dom";
import { townMapPicture } from "./minimap";

/** Light becomes streets, trees and wheels, and the map shows the way to the next level, which starts by itself. */
export function buildScreen(screens: Screens, night: Night, built: () => void): Promise<void> {
  return screens.over<void>("build", (done) => {
    const { build, play } = TEXT, level = night.tower + 1, next = TOWERS[level], have = el("p", { class: "have" }), soon = el("p", { class: "soon", role: "status" }), cards = el("div", { class: "build-cards" });
    let left: number = BEATS.next, clock = 0;
    const leave = () => { clearInterval(clock); done(); }, go = button(next ? say(build.done, { number: level + 1 }) : build.last, leave);
    const tell = () => { soon.textContent = next ? say(build.soon, { number: level + 1, left, tower: TEXT.places[next.block] }) : ""; };
    const draw = () => {
      have.textContent = say(build.have, { light: Math.floor(night.player.light) });
      cards.replaceChildren(...night.offers().map((offer) => {
        const { name, line } = build[offer.id], poor = night.player.light < offer.cost;
        // Whoever builds gets a moment to look at it.
        return el("button", { class: "build-card", type: "button", disabled: poor, onclick: () => { if (night.build(offer.id)) { left = Math.max(left, 8); built(); draw(); tell(); } } }, el("b", null, name), el("span", null, line), el("em", null, poor ? say(build.poor, { cost: offer.cost }) : say(build.cost, { cost: offer.cost, votes: offer.votes })));
      }));
    };
    draw(); tell();
    // The last level has no next one: the vote waits for the player.
    if (next) clock = window.setInterval(() => { if (document.hidden) return; left -= 1; if (left <= 0) leave(); else tell(); }, 1000);
    const { powers } = night.player, away = TOWERS.length - powers.length;
    return [el("div", { class: "build-panel" }, el("h2", null, say(play.won, { number: level })), el("p", { class: "grown" }, say(play.grown, { rank: TEXT.ranks[powers.length]!, count: powers.length }), " ", away > 0 && say(build.closer, { left: away })),
      el("div", { class: "build-row" }, next && townMapPicture(night, level), el("div", { class: "build-side" }, el("h3", null, build.heading), have, cards)), soon, el("div", { class: "row" }, go))];
  });
}
