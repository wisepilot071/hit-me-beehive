import { TEXT } from "../data/text";
import { TOWERS } from "../data/town";
import { button, el, torn, type Screens } from "./dom";

type Draw = (pen: CanvasRenderingContext2D, t: number) => void;
const W = 420, H = 300;

function night(pen: CanvasRenderingContext2D, top: string, low: string): void { const fill = pen.createLinearGradient(0, 0, 0, H); fill.addColorStop(0, top); fill.addColorStop(1, low); pen.fillStyle = fill; pen.fillRect(0, 0, W, H); }

function houses(pen: CanvasRenderingContext2D, lit: (index: number) => number): void {
  const walls = ["#8FBCEB", "#F2A488", "#9ED8C4", "#BBA8EC", "#F4D47C", "#8FBCEB"];
  for (let index = 0; index < 6; index += 1) {
    const x = index * 72 - 6, high = 92 + ((index * 53) % 60);
    pen.fillStyle = walls[index]!; pen.fillRect(x, H - 30 - high, 66, high); pen.fillStyle = "#24406B"; pen.fillRect(x - 3, H - 36 - high, 72, 9);
    for (let floor = 0; floor < 2; floor += 1) for (let side = 0; side < 2; side += 1) { pen.fillStyle = "#16244E"; pen.fillRect(x + 9 + side * 28, H - 20 - high + floor * 40, 20, 26); pen.globalAlpha = lit(index * 4 + floor * 2 + side); pen.fillStyle = "#FFE08A"; pen.fillRect(x + 9 + side * 28, H - 20 - high + floor * 40, 20, 26); pen.globalAlpha = 1; }
  }
  pen.fillStyle = "#33457F"; pen.fillRect(0, H - 30, W, 30);
}

function runner(pen: CanvasRenderingContext2D, x: number, y: number, size: number, t: number, coat: string, helmet: string, scarf: string): void {
  const step = Math.sin(t * 14 + x * 0.05);
  pen.save(); pen.translate(x, y - Math.abs(step) * 4); pen.scale(size, size); pen.rotate(0.16); pen.lineCap = "round"; pen.lineJoin = "round";
  pen.strokeStyle = scarf; pen.lineWidth = 7; pen.beginPath(); pen.moveTo(-2, -56); pen.quadraticCurveTo(-26, -62 + step * 6, -50, -50 - step * 9); pen.stroke();
  pen.strokeStyle = "#141C3A"; pen.lineWidth = 9; for (const side of [1, -1]) { pen.beginPath(); pen.moveTo(0, -22); pen.lineTo(step * side * 9 + 5, -10); pen.lineTo(step * side * 17, 2); pen.stroke(); }
  pen.fillStyle = coat; pen.beginPath(); pen.moveTo(-13, -18); pen.lineTo(13, -18); pen.lineTo(11, -56); pen.lineTo(-9, -56); pen.fill(); pen.strokeStyle = coat; pen.lineWidth = 8; for (const side of [1, -1]) { pen.beginPath(); pen.moveTo(2, -50); pen.lineTo(2 - step * side * 14, -36); pen.stroke(); }
  pen.fillStyle = helmet; pen.beginPath(); pen.arc(3, -69, 14, 0, 7); pen.fill(); pen.fillStyle = "#0E1640"; pen.fillRect(4, -75, 13, 9);
  pen.restore();
}

function rocket(pen: CanvasRenderingContext2D, x: number, y: number, long: number, angle: number, color: string): void {
  pen.save(); pen.translate(x, y); pen.rotate(angle);
  const fill = pen.createLinearGradient(-long, 0, 0, 0); fill.addColorStop(0, "rgba(255,255,255,0)"); fill.addColorStop(0.6, color); fill.addColorStop(1, "#FFFFFF");
  pen.fillStyle = fill; pen.beginPath(); pen.moveTo(-long, 0); pen.lineTo(0, -6); pen.arc(0, 0, 6, -1.57, 1.57); pen.lineTo(-long, 0); pen.fill(); pen.restore();
}

function devil(pen: CanvasRenderingContext2D, x: number, y: number, size: number, t: number, glow: string, power: number): void {
  pen.save(); pen.translate(x, y + Math.sin(t * 2) * 5); pen.scale(size, size); pen.shadowColor = glow; pen.shadowBlur = 26 * power;
  pen.fillStyle = "#17132E"; pen.beginPath(); pen.moveTo(-46, 74); for (let wisp = 0; wisp <= 8; wisp += 1) pen.lineTo(-46 + wisp * 11.5, 74 + (wisp % 2 ? 16 : 0) + Math.sin(t * 5 + wisp) * 5); pen.lineTo(30, -4); pen.quadraticCurveTo(26, -34, 0, -36); pen.quadraticCurveTo(-26, -34, -30, -4); pen.fill();
  for (const side of [-1, 1]) { pen.beginPath(); pen.moveTo(side * 12, -30); pen.quadraticCurveTo(side * 44, -36, side * 36, -72); pen.quadraticCurveTo(side * 28, -48, side * 4, -36); pen.fill(); }
  pen.fillStyle = glow; for (const side of [-1, 1]) { pen.beginPath(); pen.moveTo(side * 4, -12); pen.lineTo(side * 18, -20); pen.lineTo(side * 15, -9); pen.fill(); } pen.strokeStyle = glow; pen.lineWidth = 3; pen.beginPath(); pen.moveTo(-6, 6); pen.lineTo(4, 20); pen.lineTo(-5, 34); pen.lineTo(8, 52); pen.moveTo(16, 14); pen.lineTo(8, 28); pen.stroke();
  pen.restore();
}

const PICTURES: Draw[] = [
  // Eight towers, and something looks out of the first one.
  (pen, t) => {
    night(pen, "#101A5E", "#7A56C8"); houses(pen, (index) => ((index * 7) % 5 === 0 ? 0.9 : 0.05));
    TOWERS.forEach(({ color }, index) => { const x = 28 + index * 52, high = 128 + (index % 3) * 24; pen.fillStyle = color; pen.fillRect(x - 13, H - 30 - high, 26, high); pen.fillStyle = "rgba(12,16,60,.55)"; for (let row = 0; row < high / 13; row += 1) pen.fillRect(x - 11, H - 28 - high + row * 13, 22, 7); pen.globalAlpha = 0.32; pen.fillStyle = color; pen.fillRect(x - 5, 0, 10, H - 30 - high); pen.globalAlpha = 1; });
    devil(pen, 210, 148, 0.9 + Math.sin(t) * 0.04, t, TOWERS[Math.floor(t) % 8]!.color, 1);
  },
  // Everybody runs after the same rockets.
  (pen, t) => {
    night(pen, "#0E5A8C", "#38C8C0"); houses(pen, (index) => (index % 3 ? 0.9 : 0.2));
    for (let index = 0; index < 5; index += 1) { const part = (t * 0.6 + index / 5) % 1; rocket(pen, 440 - part * 320, 26 + index * 26 + part * 70, 90, Math.PI - 0.24, TOWERS[index]!.color); }
    runner(pen, 70 + Math.sin(t) * 14, H - 26, 1, t, "#F2B632", "#5A3E12", "#FFE28A"); runner(pen, 330 + Math.sin(t * 1.3) * 18, H - 28, 0.95, t + 1, "#A03C8E", "#2A1230", "#F08AE0"); runner(pen, 200 + Math.sin(t * 0.8) * 20, H - 16, 1.35, t + 2, "#F4F7FF", "#2E5BE8", "#FFC93C");
    const hit = t % 0.7; pen.globalAlpha = Math.max(0, 1 - hit * 1.6); for (let ray = 0; ray < 12; ray += 1) { const angle = ray * 0.5236; pen.fillStyle = "#FFFFFF"; pen.fillRect(206 + Math.cos(angle) * (24 + hit * 90) - 3, 206 + Math.sin(angle) * (24 + hit * 90) - 3, 7, 7); } pen.globalAlpha = 1;
  },
  // A flash through the devil, and the windows go on.
  (pen, t) => {
    const part = (t % 3) / 3, after = Math.min(1, Math.max(0, (part - 0.45) * 3)), x = part < 0.4 ? 60 + part * 120 : part < 0.48 ? 108 + (part - 0.4) * 2900 : 340;
    night(pen, "#3A1E8C", "#F28AC0"); houses(pen, (index) => Math.min(1, Math.max(0, after * 24 - index)));
    if (after < 1) { pen.globalAlpha = 1 - after; devil(pen, 226, 160, 1.15 + after * 0.5, t, "#FF3D9E", 1); pen.globalAlpha = 1; }
    if (part > 0.4 && part < 0.62) { pen.strokeStyle = "#BFF0FF"; pen.lineWidth = 9 * (1 - (part - 0.4) * 4); pen.beginPath(); pen.moveTo(90, 232); for (let bend = 1; bend < 7; bend += 1) pen.lineTo(90 + bend * 40, 226 + (bend % 2 ? -22 : 18)); pen.stroke(); }
    runner(pen, x, H - 18, 1.35, part > 0.5 ? 0 : t, "#F4F7FF", "#2E5BE8", "#FFC93C");
  },
];

/** The true festival: a dark town, people with a lantern and firecrackers, rockets over the roofs. */
const FESTIVAL: Draw = (pen, t) => {
  night(pen, "#101A5E", "#E07AA8"); houses(pen, (index) => ((index * 5) % 7 === 0 ? 0.9 : 0.12));
  for (let index = 0; index < 6; index += 1) { const part = (t * 0.35 + index / 6) % 1, x = 40 + index * 70; if (part < 0.6) rocket(pen, x + part * 40, H - 60 - part * 330, 70, -1.35, TOWERS[index]!.color); else { pen.globalAlpha = 1 - (part - 0.6) * 2.5; pen.fillStyle = TOWERS[index]!.color; for (let ray = 0; ray < 14; ray += 1) { const angle = ray * 0.449, far = (part - 0.6) * 150; pen.beginPath(); pen.arc(x + 24 + Math.cos(angle) * far, 52 + Math.sin(angle) * far, 3.4, 0, 7); pen.fill(); } pen.globalAlpha = 1; } }
  for (let index = 0; index < 5; index += 1) { const x = 44 + index * 84; runner(pen, x, H - 16, 1.05, t * 0.45 + index, ["#F2B632", "#5AA9E6", "#F4F7FF", "#8E7CE0", "#3FB8A8"][index]!, ["#5A3E12", "#24406B", "#2E5BE8", "#2A1230", "#E8E4DA"][index]!, "#FF7A9A"); }
};

/** Before every game: which festival this is, where and when it is celebrated, and why. */
export function festivalScreen(screens: Screens, tap: () => void): Promise<void> {
  return screens.show<void>("table festival", (done) => {
    const canvas = el("canvas", { width: W, height: H }), pen = canvas.getContext("2d")!, { festival } = TEXT, card = el("div", { class: "festival-card" }, canvas, el("div", null, el("h2", null, festival.heading), el("dl", null, ...festival.facts.flatMap(([name, what]) => [el("dt", null, name), el("dd", null, what)])), el("p", null, festival.game), button(festival.go, () => { cancelAnimationFrame(frame); tap(); done(); })));
    let frame = 0;
    const draw = (now: number) => { frame = requestAnimationFrame(draw); FESTIVAL(pen, now / 1000); };
    frame = requestAnimationFrame(draw);
    card.style.clipPath = torn(5, 30);
    return [card];
  });
}

/** Three pictures say what the game is about, before the first step. */
export function storyScreen(screens: Screens, tap: () => void): Promise<void> {
  return screens.show<void>("table story", (done) => {
    const pens: CanvasRenderingContext2D[] = [];
    const cards = PICTURES.map((_, index) => { const canvas = el("canvas"); canvas.width = W; canvas.height = H; pens.push(canvas.getContext("2d")!); const card = el("figure", { class: "story-card" }, canvas, el("figcaption", null, TEXT.story.lines[index]!)); card.style.clipPath = torn(5, 22); return card; });
    let frame = 0;
    const draw = (now: number) => { frame = requestAnimationFrame(draw); pens.forEach((pen, index) => PICTURES[index]!(pen, now / 1000)); };
    frame = requestAnimationFrame(draw);
    return [el("div", { class: "cloth" }, el("h2", null, TEXT.story.heading), el("div", { class: "story-cards" }, ...cards), button(TEXT.story.go, () => { cancelAnimationFrame(frame); tap(); done(); }))];
  });
}
