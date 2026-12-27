import { drawMark } from "../characters/marks";
import type { Dress } from "../characters/cast";
import { CAPES } from "../data/palettes";
import { say, TEXT } from "../data/text";
import { createRandom } from "../core/random";
import { button, el, sheet, type Screens } from "./dom";

export interface ShareFacts { dress: Dress; hits: number; windows: number; visor: number; wear: number; link: string }

/** A 1200 x 630 picture: the player's own helmet with its real damage, and one sentence. */
export function shareCard({ dress, hits, windows, visor, wear }: ShareFacts): HTMLCanvasElement {
  const canvas = el("canvas"), pen = canvas.getContext("2d")!, random = createRandom(hits + 7);
  canvas.width = 1200; canvas.height = 630;
  pen.fillStyle = "#1A0B0E"; pen.fillRect(0, 0, 1200, 630);
  for (let streak = 0; streak < 46; streak += 1) { const y = random.range(-40, 640), long = random.range(80, 420), x = random.range(-100, 1200); pen.globalAlpha = random.range(0.15, 0.7); pen.strokeStyle = random.chance(0.3) ? "#FFF3D6" : "#FF7A1A"; pen.lineWidth = random.range(1.5, 5); pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + long, y - long * 0.22); pen.stroke(); }
  pen.globalAlpha = 1;
  for (let scrap = 0; scrap < 520; scrap += 1) { pen.fillStyle = random.chance(0.12) ? "#E6D9BC" : random.chance(0.5) ? "#C4281C" : "#7A120E"; const y = 630 - Math.pow(random.next(), 2.2) * 150; pen.save(); pen.translate(random.range(0, 1200), y); pen.rotate(random.range(0, 3)); pen.fillRect(-7, -4, random.range(8, 18), random.range(5, 10)); pen.restore(); }
  pen.save();
  pen.translate(300, 300);
  pen.fillStyle = CAPES[dress.cape] ?? CAPES[0]; pen.beginPath(); pen.moveTo(-138, 120); pen.lineTo(138, 120); for (let fold = 0; fold <= 8; fold += 1) pen.lineTo(226 - fold * 56.5, 258 + (fold % 2) * 26); pen.fill();
  pen.fillStyle = "#F1ECDF"; pen.beginPath(); pen.ellipse(0, -10, 190, 196, 0, 0, 7); pen.fill(); pen.fillRect(-150, 60, 300, 100);
  drawMark(pen, dress.mark, -44, -196, 88, "#C4281C");
  pen.fillStyle = "#1D1518"; pen.beginPath(); pen.moveTo(-164, -70); pen.lineTo(164, -70); pen.lineTo(146, 84); pen.lineTo(-146, 84); pen.fill();
  pen.fillStyle = "#C4541C"; pen.fillRect(-26, -52, 52, 118); pen.fillStyle = "#FFC21A"; for (let dot = 0; dot < 28; dot += 1) pen.fillRect(-21 + (dot % 4) * 12, -46 + Math.floor(dot / 4) * 16, 6, 9);
  // The soot and the cracks are the ones from this night.
  for (let spot = 0; spot < 12 + wear * 26; spot += 1) { const angle = random.range(0, 6.3), far = random.range(20, 178); pen.globalAlpha = 0.45; pen.fillStyle = "#2A2420"; pen.beginPath(); pen.ellipse(Math.cos(angle) * far, Math.sin(angle) * far - 6, random.range(8, 30), random.range(6, 20), angle, 0, 7); pen.fill(); }
  pen.globalAlpha = 1; pen.strokeStyle = "#E6D9BC"; pen.lineWidth = 3;
  for (let crack = 0; crack < visor * 7; crack += 1) { let x = 34, y = 4, way = random.range(0, 6.3); pen.beginPath(); pen.moveTo(x, y); for (let step = 0; step < 5; step += 1) { x += Math.cos(way) * 30; y += Math.sin(way) * 19; way += random.range(-0.5, 0.5); if (Math.abs(x) > 158 || y < -68 || y > 82) break; pen.lineTo(x, y); } pen.stroke(); }
  pen.restore();
  pen.fillStyle = "#FFF3D6"; pen.textBaseline = "alphabetic"; pen.font = '56px "Dela Gothic One"';
  const words = say(TEXT.share.line, { hits: hits.toLocaleString("en"), windows }).split(" ");
  let line = "", y = 190;
  for (const word of words) { if (pen.measureText(`${line} ${word}`).width > 590) { pen.fillText(line, 560, y); line = word; y += 74; } else line = line ? `${line} ${word}` : word; }
  pen.fillText(line, 560, y);
  pen.fillStyle = "#FFC21A"; pen.font = '34px "Dela Gothic One"'; pen.fillText(TEXT.title.name, 560, 556);
  pen.fillStyle = "#E6D9BC"; pen.font = '700 20px "Atkinson Hyperlegible"'; pen.fillText(TEXT.share.foot, 560, 590);
  return canvas;
}

export function shareScreen(screens: Screens, facts: ShareFacts): Promise<void> {
  return screens.over<void>("share", (done) => {
    const canvas = shareCard(facts), picture = el("img", { alt: say(TEXT.share.line, { hits: facts.hits, windows: facts.windows }), src: canvas.toDataURL("image/png") });
    const copy = button(TEXT.share.copy, () => {
      const good = () => { copy.firstElementChild!.textContent = TEXT.share.copied; };
      // Without clipboard rights the link is shown, ready to be copied by hand.
      navigator.clipboard?.writeText(facts.link).then(good, () => { copy.replaceWith(el("input", { value: facts.link, readOnly: true, onfocus: (event: Event) => (event.target as HTMLInputElement).select() })); });
    }, "plain");
    const save = button(TEXT.share.save, () => { const link = el("a", { href: canvas.toDataURL("image/png"), download: "hit-me.png" }); link.click(); });
    return [sheet("share-sheet", picture, el("div", { class: "row" }, save, copy, button(TEXT.share.close, () => done(), "quiet")))];
  });
}
