/** The flame on the player's helmet, drawn with code for the title and the share card. It fits a 100 x 100 square. */
export function drawFlame(pen: CanvasRenderingContext2D, x: number, y: number, size: number, color: string): void {
  pen.save();
  pen.translate(x, y);
  pen.scale(size / 100, size / 100);
  pen.fillStyle = color;
  pen.beginPath();
  pen.moveTo(50, 6); pen.bezierCurveTo(58, 30, 84, 40, 80, 66); pen.bezierCurveTo(77, 86, 62, 95, 49, 95); pen.bezierCurveTo(32, 95, 19, 83, 20, 64);
  pen.bezierCurveTo(21, 50, 32, 46, 33, 30); pen.bezierCurveTo(42, 36, 44, 44, 43, 52); pen.bezierCurveTo(54, 42, 55, 22, 50, 6);
  pen.fill();
  pen.restore();
}
