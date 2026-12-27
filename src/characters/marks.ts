/** Helmet marks, drawn with code: used on the 3D helmet, in the menus and on the share card. All fit a 100 x 100 square. */
export interface Dress { mark: MarkId; cape: number }

export type MarkId = "flame" | "star" | "fish" | "bolt" | "wave" | "eye" | "ring" | "paw" | "sun";
export const MARKS: MarkId[] = ["flame", "star", "fish", "bolt", "wave", "eye", "ring", "paw"];
export const KEEPSAKE: MarkId = "sun";

const DRAW: Record<MarkId, (pen: CanvasRenderingContext2D) => void> = {
  flame(pen) {
    pen.moveTo(50, 6); pen.bezierCurveTo(58, 30, 84, 40, 80, 66); pen.bezierCurveTo(77, 86, 62, 95, 49, 95); pen.bezierCurveTo(32, 95, 19, 83, 20, 64);
    pen.bezierCurveTo(21, 50, 32, 46, 33, 30); pen.bezierCurveTo(42, 36, 44, 44, 43, 52); pen.bezierCurveTo(54, 42, 55, 22, 50, 6);
  },
  star(pen) { for (let point = 0; point < 10; point += 1) { const angle = -Math.PI / 2 + (point * Math.PI) / 5, reach = point % 2 ? 19 : 45; pen.lineTo(50 + Math.cos(angle) * reach, 52 + Math.sin(angle) * reach); } },
  fish(pen) { pen.moveTo(8, 50); pen.quadraticCurveTo(34, 16, 68, 46); pen.lineTo(92, 24); pen.lineTo(86, 50); pen.lineTo(92, 78); pen.lineTo(68, 56); pen.quadraticCurveTo(34, 86, 8, 50); pen.moveTo(32, 46); pen.arc(27, 46, 4, 0, 7); },
  bolt(pen) { pen.moveTo(60, 4); pen.lineTo(20, 56); pen.lineTo(46, 57); pen.lineTo(36, 96); pen.lineTo(80, 40); pen.lineTo(53, 40); },
  wave(pen) { for (const y of [22, 48, 74]) { pen.moveTo(6, y + 8); pen.bezierCurveTo(28, y - 18, 38, y + 28, 52, y + 6); pen.bezierCurveTo(66, y - 18, 78, y + 26, 94, y); pen.lineTo(94, y + 12); pen.bezierCurveTo(78, y + 38, 66, y - 4, 52, y + 18); pen.bezierCurveTo(38, y + 40, 28, y - 4, 6, y + 20); pen.closePath(); } },
  eye(pen) { pen.moveTo(4, 50); pen.quadraticCurveTo(50, 2, 96, 50); pen.quadraticCurveTo(50, 98, 4, 50); pen.moveTo(66, 50); pen.arc(50, 50, 16, 0, Math.PI * 2, true); },
  ring(pen) { pen.arc(50, 50, 44, 0, Math.PI * 2); pen.moveTo(76, 50); pen.arc(50, 50, 26, 0, Math.PI * 2, true); pen.moveTo(60, 50); pen.arc(50, 50, 10, 0, Math.PI * 2); },
  paw(pen) { pen.ellipse(50, 68, 24, 20, 0, 0, 7); for (const [x, y] of [[20, 42], [38, 22], [62, 22], [80, 42]] as const) { pen.moveTo(x + 10, y); pen.ellipse(x, y, 10, 13, 0, 0, 7); } },
  sun(pen) { pen.arc(50, 50, 20, 0, 7); for (let ray = 0; ray < 12; ray += 1) { const angle = (ray * Math.PI) / 6; pen.moveTo(50 + Math.cos(angle - 0.12) * 27, 50 + Math.sin(angle - 0.12) * 27); pen.lineTo(50 + Math.cos(angle) * 47, 50 + Math.sin(angle) * 47); pen.lineTo(50 + Math.cos(angle + 0.12) * 27, 50 + Math.sin(angle + 0.12) * 27); } },
};

export function drawMark(pen: CanvasRenderingContext2D, mark: MarkId, x: number, y: number, size: number, color: string): void {
  pen.save();
  pen.translate(x, y);
  pen.scale(size / 100, size / 100);
  pen.fillStyle = color;
  pen.beginPath();
  DRAW[mark](pen);
  pen.fill();
  pen.restore();
}
