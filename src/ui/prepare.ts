import type { FortuneId, GiftId } from "../data/gifts";
import { GIFTS } from "../data/gifts";
import { TEXT } from "../data/text";
import type { Offer } from "../rules/economy";
import { button, el, torn, type Screens } from "./dom";
import { GIFT_PICTURES } from "./giftPictures";

/** Shake a cup, and one stick falls out. What it says comes true. */
export function fortuneScreen(screens: Screens, fortune: FortuneId, sound: (kind: "stick" | "tap") => void): Promise<void> {
  return screens.show<void>("table fortune", (done) => {
    const cup = el("canvas", { class: "cup" }), pen = cup.getContext("2d")!, slip = el("p", { class: "stick-slip", hidden: true }, TEXT.fortune[fortune]), body = el("div", { class: "fortune-body" });
    cup.width = 300; cup.height = 330;
    slip.style.clipPath = torn(5, 18);
    const draw = (out: number) => {
      pen.clearRect(0, 0, 300, 330);
      for (let stick = 0; stick < 11; stick += 1) { pen.save(); pen.translate(96 + stick * 11, 150); pen.rotate((stick - 5) * 0.045); pen.fillStyle = stick % 2 ? "#C8A468" : "#E0C48A"; pen.fillRect(-5, -116 - (stick * 17) % 26 - (stick === 6 ? out * 46 : 0), 10, 190); pen.fillStyle = "#C4281C"; pen.fillRect(-5, -116 - (stick * 17) % 26 - (stick === 6 ? out * 46 : 0), 10, 24); pen.restore(); }
      pen.fillStyle = "#7A2A1A"; pen.beginPath(); pen.moveTo(72, 132); pen.lineTo(228, 132); pen.lineTo(212, 322); pen.lineTo(88, 322); pen.fill();
      pen.fillStyle = "#E8A317"; pen.fillRect(74, 146, 152, 9); pen.fillRect(86, 298, 128, 9); pen.font = '40px "Dela Gothic One"'; pen.textAlign = "center"; pen.fillText(TEXT.signs.luck, 150, 240);
    };
    draw(0);
    const next = button(TEXT.fortune.next, () => done()), shake = button(TEXT.fortune.shake, () => {
      shake.disabled = true;
      cup.classList.add("shaking"); sound("stick"); setTimeout(() => sound("stick"), 450);
      setTimeout(() => { cup.classList.remove("shaking"); draw(1); slip.hidden = false; body.replaceChildren(el("h2", null, TEXT.fortune.again), cup, slip, next); next.focus({ preventScroll: true }); sound("tap"); }, 1150);
    });
    body.append(el("h2", null, TEXT.fortune.heading), cup, shake);
    return [body];
  });
}

/** Three gifts on a red cloth. The player takes two. The one that suits the route glows. */
export function giftScreen(screens: Screens, offers: readonly Offer[], touch: boolean, tap: () => void): Promise<{ id: GiftId; lent: boolean }[]> {
  return screens.show("table gifts-screen", (done) => {
    const chosen: Offer[] = [], drawings: { pen: CanvasRenderingContext2D; id: GiftId }[] = [];
    const take = button(TEXT.gifts.take, () => { cancelAnimationFrame(frame); done(chosen.map(({ id, lent }) => ({ id, lent }))); });
    take.disabled = true;
    const cards = offers.map((offer, index) => {
      const text = TEXT.gifts[offer.id], canvas = el("canvas"), tag = [offer.suits ? TEXT.gifts.suits : offer.lent ? "" : offer.fresh ? TEXT.gifts.fresh : "", offer.lent ? TEXT.gifts.lent : "", GIFTS[offer.id].use === "press" ? (touch ? TEXT.gifts.tap : TEXT.gifts.press) : TEXT.gifts.always].filter(Boolean).join(". ");
      canvas.width = 240; canvas.height = 140;
      drawings.push({ pen: canvas.getContext("2d")!, id: offer.id });
      const card = el("button", { class: `gift${offer.suits ? " suits" : ""}`, type: "button", "aria-pressed": "false", onclick: () => {
        const at = chosen.indexOf(offer);
        if (at >= 0) chosen.splice(at, 1); else { if (chosen.length === 2) chosen.shift(); chosen.push(offer); }
        cards.forEach((other, place) => other.setAttribute("aria-pressed", String(chosen.includes(offers[place]!))));
        take.disabled = chosen.length !== 2;
        tap();
      } }, canvas, el("b", null, text.name), el("span", null, offer.lent && text.lent ? text.lent : text.line), el("small", null, tag));
      if (index === 0) card.dataset["first"] = "1";
      return card;
    });
    let frame = 0;
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (!drawings[0]?.pen.canvas.isConnected) return;
      for (const { pen, id } of drawings) { pen.clearRect(0, 0, 240, 140); GIFT_PICTURES[id](pen, now / 1000); }
    };
    frame = requestAnimationFrame(draw);
    return [el("div", { class: "cloth" }, el("h2", null, TEXT.gifts.heading), el("div", { class: "gifts" }, ...cards), take)];
  });
}
