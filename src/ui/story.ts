import { TEXT } from "../data/text";
import { button, el, torn, type Screens } from "./dom";

type Draw = (pen: CanvasRenderingContext2D, t: number) => void;
const W = 420, H = 300;

function houses(pen: CanvasRenderingContext2D, lit: (index: number) => number): void {
  for (let index = 0; index < 5; index += 1) {
    const x = 12 + index * 80, high = 130 + ((index * 53) % 60);
    pen.fillStyle = index % 2 ? "#4A2A36" : "#5A3440"; pen.fillRect(x, H - 34 - high, 74, high);
    pen.fillStyle = "#2E161E"; pen.beginPath(); pen.moveTo(x - 6, H - 34 - high); pen.lineTo(x + 37, H - 66 - high); pen.lineTo(x + 80, H - 34 - high); pen.fill();
    const light = lit(index), wx = x + 20, wy = H - 14 - high;
    pen.fillStyle = "#16201F"; pen.fillRect(wx, wy, 34, 40);
    pen.globalAlpha = light; pen.fillStyle = "#FFC21A"; pen.fillRect(wx, wy, 34, 40); pen.globalAlpha = 1;
    pen.strokeStyle = "#1D0E12"; pen.lineWidth = 4; pen.strokeRect(wx, wy, 34, 40); pen.beginPath(); pen.moveTo(wx + 17, wy); pen.lineTo(wx + 17, wy + 40); pen.stroke();
  }
  pen.fillStyle = "#1D0E12"; pen.fillRect(0, H - 34, W, 34);
}

function runner(pen: CanvasRenderingContext2D, x: number, y: number, way: number, t: number, coat: string, helmet: string, panic: boolean): void {
  const step = Math.sin(t * 15 + x * 0.05);
  pen.save(); pen.translate(x, y - Math.abs(step) * 4); pen.scale(way, 1); pen.rotate(0.14);
  pen.strokeStyle = "#1A1416"; pen.lineWidth = 8; pen.lineCap = "round";
  for (const side of [1, -1]) { pen.beginPath(); pen.moveTo(0, -20); pen.lineTo(step * side * 15, 2); pen.stroke(); }
  pen.fillStyle = coat; pen.beginPath(); pen.moveTo(-15, -16); pen.lineTo(15, -16); pen.lineTo(9, -56); pen.lineTo(-9, -56); pen.fill();
  pen.strokeStyle = coat; pen.lineWidth = 8;
  for (const side of [-1, 1]) { pen.beginPath(); pen.moveTo(side * 8, -50); if (panic) pen.lineTo(side * 17, -80 + step * 5 * side); else pen.lineTo(20, -52); pen.stroke(); }
  pen.fillStyle = helmet; pen.beginPath(); pen.arc(2, -68, 13, 0, 7); pen.fill(); pen.fillStyle = "#1A1416"; pen.fillRect(4, -73, 11, 8);
  pen.restore();
}

function ball(pen: CanvasRenderingContext2D, x: number, y: number, size: number, angle: number): void {
  pen.save(); pen.translate(x, y); pen.rotate(angle);
  pen.fillStyle = "#C4401A"; pen.beginPath(); pen.moveTo(size, 0); pen.quadraticCurveTo(0, -size * 1.1, -size * 4.4, 0); pen.quadraticCurveTo(0, size * 1.1, size, 0); pen.fill();
  pen.fillStyle = "#FF8A2A"; pen.beginPath(); pen.moveTo(size, 0); pen.quadraticCurveTo(0, -size * 0.7, -size * 2.6, 0); pen.quadraticCurveTo(0, size * 0.7, size, 0); pen.fill();
  pen.fillStyle = "#FFF3D6"; pen.beginPath(); pen.arc(size * 0.25, 0, size * 0.48, 0, 7); pen.fill(); pen.restore();
}

function chair(pen: CanvasRenderingContext2D, x: number, y: number, t: number, glow: number): void {
  for (const side of [-34, 34]) runner(pen, x + side, y, 1, t + side, "#E6D9BC", side < 0 ? "#D0A62C" : "#F4F0E6", false);
  const hop = Math.abs(Math.sin(t * 15)) * 3;
  pen.fillStyle = "#C4281C"; pen.fillRect(x - 62, y - 58 - hop, 124, 7);
  pen.fillStyle = `rgba(255,194,26,${0.25 + glow * 0.75})`; pen.fillRect(x - 19, y - 104 - hop, 38, 46);
  pen.strokeStyle = "#8E8478"; pen.lineWidth = 3; pen.strokeRect(x - 19, y - 104 - hop, 38, 46);
  pen.fillStyle = "#2E4A2A"; pen.beginPath(); pen.arc(x, y - 84 - hop, 7, 0, 7); pen.fill(); pen.fillRect(x - 10, y - 78 - hop, 20, 18);
  pen.fillStyle = "#C4281C"; pen.beginPath(); pen.moveTo(x - 30, y - 102 - hop); pen.lineTo(x, y - 126 - hop); pen.lineTo(x + 30, y - 102 - hop); pen.fill();
}

const night = (pen: CanvasRenderingContext2D, color: string) => { pen.fillStyle = color; pen.fillRect(0, 0, W, H); };

const PICTURES: Draw[] = [
  // The lights of the town go out one after the other, and green mist creeps in.
  (pen, t) => {
    night(pen, "#22101E");
    houses(pen, (index) => Math.max(0, Math.min(1, 1.2 + index * 0.75 - (t % 6))));
    for (let cloud = 0; cloud < 7; cloud += 1) { const x = ((cloud * 83 + t * 24) % 520) - 50; pen.fillStyle = "rgba(10,20,20,.72)"; pen.beginPath(); pen.ellipse(x, H - 34 - (cloud % 3) * 12, 52, 23, 0, 0, 7); pen.fill(); pen.strokeStyle = "#5FA38A"; pen.lineWidth = 3; pen.stroke(); }
  },
  // Everybody runs from the fire. One chair runs the other way.
  (pen, t) => {
    night(pen, "#4A1812");
    for (let index = 0; index < 3; index += 1) { const part = (t * 0.55 + index / 3) % 1; ball(pen, 440 - part * 330, 28 + index * 24 + part * 115, 13, Math.PI - 0.34); }
    pen.fillStyle = "#1D0E12"; pen.fillRect(0, H - 34, W, 34);
    for (let index = 0; index < 5; index += 1) runner(pen, 470 - ((t * 135 + index * 104) % 540), H - 32 + (index % 2) * 8, -1, t + index, ["#D8C9A6", "#C9B892", "#EFE6D0"][index % 3]!, ["#B02A2A", "#2F5DA8", "#8C8F96"][index % 3]!, true);
    chair(pen, 118, H - 26, t, 0.2);
  },
  // Fire hits the chair, light flies out of it, and the windows wake up.
  (pen, t) => {
    const part = (t % 3) / 3, hit = part > 0.34, after = Math.min(1, Math.max(0, (part - 0.42) * 2.4));
    night(pen, hit ? "#4A2212" : "#2E141A");
    houses(pen, (index) => Math.min(1, Math.max(0, after * 5 - index)));
    if (!hit) ball(pen, 440 - (part / 0.34) * 226, 24 + (part / 0.34) * 162, 17, Math.PI - 0.62);
    chair(pen, 206, H - 20, hit ? 0 : t, hit ? 1 : 0.2);
    if (hit) for (let ray = 0; ray < 16; ray += 1) { const angle = (ray / 16) * 6.283, far = 22 + (part - 0.34) * 300; pen.fillStyle = ray % 2 ? "#FFC21A" : "#FF8A2A"; pen.globalAlpha = Math.max(0, 1 - (part - 0.34) * 2.2); pen.fillRect(206 + Math.cos(angle) * far - 4, 192 + Math.sin(angle) * far * 0.8 - 4, 9, 9); pen.globalAlpha = 1; }
  },
];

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
