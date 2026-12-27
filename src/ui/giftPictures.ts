import type { GiftId } from "../data/gifts";

/** A short moving picture for each gift, drawn with paper shapes. `t` runs in seconds. */
type Draw = (pen: CanvasRenderingContext2D, t: number) => void;

const RED = "#C4281C", CREAM = "#E6D9BC", GOLD = "#E8A317", YELLOW = "#FFC21A", GREEN = "#3E9A72", INK = "#1D1012", FIRE = "#FF7A1A";

function person(pen: CanvasRenderingContext2D, x: number, y: number, coat = CREAM, cape = RED, helmet = "#F4F0E6"): void {
  pen.fillStyle = "#2B3346"; pen.fillRect(x - 9, y - 14, 7, 14); pen.fillRect(x + 2, y - 14, 7, 14);
  pen.fillStyle = coat; pen.beginPath(); pen.moveTo(x - 17, y - 10); pen.lineTo(x + 17, y - 10); pen.lineTo(x + 11, y - 48); pen.lineTo(x - 11, y - 48); pen.fill();
  pen.fillStyle = cape; pen.beginPath(); pen.moveTo(x - 15, y - 40); pen.lineTo(x + 15, y - 40); pen.lineTo(x + 8, y - 52); pen.lineTo(x - 8, y - 52); pen.fill();
  pen.fillStyle = helmet; pen.beginPath(); pen.arc(x, y - 60, 12, 0, 7); pen.fill(); pen.fillStyle = INK; pen.fillRect(x - 9, y - 64, 18, 7);
}
function flame(pen: CanvasRenderingContext2D, x: number, y: number, size: number, t: number): void {
  pen.fillStyle = FIRE; pen.beginPath(); pen.moveTo(x - size * 0.5, y); pen.quadraticCurveTo(x - size * 0.6, y - size * 0.6, x + Math.sin(t * 9) * 3, y - size * 1.4); pen.quadraticCurveTo(x + size * 0.6, y - size * 0.6, x + size * 0.5, y); pen.fill();
  pen.fillStyle = YELLOW; pen.beginPath(); pen.arc(x, y - size * 0.35, size * 0.25, 0, 7); pen.fill();
}
function rocket(pen: CanvasRenderingContext2D, x: number, y: number, angle: number, color = RED): void {
  pen.save(); pen.translate(x, y); pen.rotate(angle); pen.fillStyle = FIRE; pen.fillRect(-40, -1.5, 26, 3); pen.fillStyle = "#8A4A30"; pen.fillRect(-14, -1, 16, 2); pen.fillStyle = color; pen.fillRect(0, -4, 14, 8); pen.restore();
}

export const GIFT_PICTURES: Record<GiftId, Draw> = {
  towel(pen, t) {
    const part = (t % 2.4) / 2.4, wet = part > 0.45;
    person(pen, 90, 118); person(pen, 150, 118); if (!wet) { flame(pen, 80, 96, 14, t); flame(pen, 156, 90, 16, t + 1); }
    pen.fillStyle = "#F6F4EC"; pen.save(); pen.translate(120, 24 + Math.min(part, 0.45) * 130); pen.rotate(Math.sin(t * 5) * 0.12); pen.fillRect(-52, -7, 104, 15 + Math.sin(t * 8) * 3); pen.restore();
    if (wet) { pen.fillStyle = "#8AD8F0"; for (let drop = 0; drop < 12; drop += 1) pen.fillRect(66 + drop * 10, 90 + ((t * 90 + drop * 23) % 36), 3, 7); }
  },
  coat(pen, t) {
    person(pen, 120, 122); pen.fillStyle = "#8A6A4A"; pen.fillRect(108, 90, 12, 11); pen.fillStyle = "#5A7A94"; pen.fillRect(121, 78, 10, 10);
    const part = (t * 1.3) % 1; if (part < 0.55) rocket(pen, 210 - part * 140, 74, Math.PI, RED); else { pen.save(); pen.translate(133 + (part - 0.55) * 90, 74 - (part - 0.55) * 60); pen.rotate(part * 14); pen.fillStyle = RED; pen.fillRect(-7, -4, 14, 8); pen.restore(); }
  },
  sausage(pen, t) {
    person(pen, 78, 120); pen.fillStyle = "#3A3036"; pen.fillRect(130, 92, 82, 10); pen.fillRect(138, 102, 6, 22); pen.fillRect(198, 102, 6, 22);
    for (let index = 0; index < 3; index += 1) { pen.fillStyle = "#A83A24"; pen.beginPath(); pen.ellipse(150 + index * 22, 87, 9, 5, Math.sin(t * 2 + index) * 0.2, 0, 7); pen.fill(); }
    pen.strokeStyle = CREAM; pen.lineWidth = 3; for (let line = 0; line < 3; line += 1) { pen.beginPath(); for (let step = 0; step < 8; step += 1) pen.lineTo(150 + line * 22 + Math.sin(step + t * 3) * 4, 76 - step * 6); pen.stroke(); }
  },
  cape(pen, t) { const swing = Math.sin(t * 3) * 5; person(pen, 120, 122, CREAM, GREEN, GREEN); pen.fillStyle = GREEN; pen.beginPath(); pen.moveTo(104, 72); pen.lineTo(136, 72); pen.lineTo(146 + swing, 112); pen.lineTo(94 + swing, 112); pen.fill(); for (let index = 0; index < 3; index += 1) { const part = (t * 0.9 + index / 3) % 1; if (part < 0.8) rocket(pen, 20 + part * 90, 60 + index * 18, 0, index % 2 ? "#24479A" : RED); } },
  pole(pen, t) { const step = Math.min(1, ((t % 3) / 3) * 2); pen.fillStyle = RED; pen.fillRect(40, 74, 160, 7); for (const x of [58, 92, 148]) person(pen, x, 124); person(pen, 236 - step * 54, 124, CREAM, YELLOW); pen.fillStyle = GOLD; pen.fillRect(200, 72, 9, 11); },
  drum(pen, t) {
    const beat = Math.pow(1 - ((t * 1.6) % 1), 3); pen.fillStyle = RED; pen.fillRect(84, 66, 72, 48); pen.fillStyle = "#E8DCC0"; pen.beginPath(); pen.ellipse(120, 66, 38, 12, 0, 0, 7); pen.fill();
    pen.strokeStyle = GOLD; pen.lineWidth = 3 + beat * 5; pen.beginPath(); pen.ellipse(120, 66, 46 + (1 - beat) * 46, 16 + (1 - beat) * 16, 0, 0, 7); pen.stroke();
    pen.strokeStyle = "#8A5A34"; pen.lineWidth = 6; pen.beginPath(); pen.moveTo(160, 22 - beat * 8); pen.lineTo(128, 60 - (1 - beat) * 20); pen.stroke();
  },
  belt(pen, t) { const part = (t % 2) / 2; person(pen, 120, 122); pen.fillStyle = RED; for (let index = 0; index < 9; index += 1) pen.fillRect(98 + index * 5, 90 + Math.sin(index) * 3, 4, 12); if (part > 0.4) { const wide = (part - 0.4) * 190; for (let ray = 0; ray < 22; ray += 1) { const angle = (ray / 22) * 6.283; pen.fillStyle = ray % 2 ? FIRE : YELLOW; pen.fillRect(120 + Math.cos(angle) * wide - 3, 88 + Math.sin(angle) * wide * 0.6 - 3, 7, 7); } } },
  fuse(pen, t) { const part = (t % 3) / 3; for (let shelf = 0; shelf < 4; shelf += 1) for (let hole = 0; hole < 9; hole += 1) { pen.fillStyle = part * 5 > shelf + 0.8 ? (hole % 2 ? YELLOW : FIRE) : "#5A1A14"; pen.beginPath(); pen.arc(74 + hole * 15, 32 + shelf * 19, 5, 0, 7); pen.fill(); } pen.strokeStyle = CREAM; pen.lineWidth = 3; pen.beginPath(); pen.moveTo(24, 124); pen.quadraticCurveTo(40, 60, 62, 26); pen.stroke(); pen.fillStyle = YELLOW; pen.beginPath(); pen.arc(24 + part * 38, 124 - part * 98, 6 + Math.sin(t * 30) * 2, 0, 7); pen.fill(); },
  boat(pen, t) { const roll = Math.sin(t * 2) * 0.09; pen.save(); pen.translate(108, 96); pen.rotate(roll); pen.fillStyle = CREAM; pen.beginPath(); pen.moveTo(-46, 0); pen.lineTo(46, 0); pen.lineTo(28, 22); pen.lineTo(-28, 22); pen.fill(); pen.fillStyle = "#CDBD98"; pen.beginPath(); pen.moveTo(-22, 0); pen.lineTo(0, -34); pen.lineTo(22, 0); pen.fill(); pen.restore(); pen.fillStyle = "#3A6A74"; for (let wave = 0; wave < 7; wave += 1) pen.fillRect(8 + wave * 34 + Math.sin(t * 2 + wave) * 5, 118, 24, 4); const part = (t % 3) / 3; rocket(pen, 224 - part * 100, 22 + part * 42, Math.PI - 0.4, YELLOW); },
};
