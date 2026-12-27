import { TEXT } from "../data/text";
import { createRandom } from "../core/random";

/** Draws a broken pane: cracks that run out from the point of impact, and in the middle they spell the name of the game. */
export function crackPicture(width = 1024, height = 512): HTMLCanvasElement {
  const canvas = document.createElement("canvas"), pen = canvas.getContext("2d")!, random = createRandom(1885), cx = width * 0.5, cy = height * 0.5;
  canvas.width = width; canvas.height = height;
  pen.fillStyle = "#000"; pen.fillRect(0, 0, width, height);
  pen.strokeStyle = "#fff"; pen.lineCap = "round"; pen.lineJoin = "round";
  const spokes: [number, number][][] = [];
  for (let spoke = 0; spoke < 26; spoke += 1) {
    let angle = (spoke / 26) * Math.PI * 2 + random.range(-0.1, 0.1), far = random.range(10, 60);
    const line: [number, number][] = [];
    while (far < width * 0.62) { line.push([cx + Math.cos(angle) * far, cy + Math.sin(angle) * far * 0.72]); far += random.range(22, 58); angle += random.range(-0.09, 0.09); }
    spokes.push(line);
    pen.lineWidth = random.range(1.2, 3.4); pen.globalAlpha = 0.75;
    pen.beginPath(); line.forEach(([x, y], index) => (index ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.stroke();
  }
  pen.lineWidth = 1.4;
  for (let ring = 1; ring < 9; ring += 1) spokes.forEach((line, index) => {
    const a = line[ring], b = spokes[(index + 1) % spokes.length]![ring + (random.chance(0.3) ? 1 : 0)];
    if (!a || !b || random.chance(0.35)) return;
    pen.beginPath(); pen.moveTo(...a); pen.lineTo((a[0] + b[0]) / 2 + random.range(-5, 5), (a[1] + b[1]) / 2 + random.range(-5, 5)); pen.lineTo(...b); pen.stroke();
  });
  // The name, broken into shards.
  pen.globalAlpha = 1; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.font = `${height * 0.3}px "Dela Gothic One", sans-serif`;
  pen.lineWidth = 16; pen.strokeStyle = "#000"; pen.strokeText(TEXT.title.name, cx, cy); pen.fillStyle = "#fff"; pen.fillText(TEXT.title.name, cx, cy);
  pen.strokeStyle = "#000"; pen.lineWidth = 3.4;
  for (let cut = 0; cut < 34; cut += 1) {
    let x = random.range(width * 0.12, width * 0.88), y = height * random.range(0.3, 0.42), way = random.range(1.1, 2);
    pen.beginPath(); pen.moveTo(x, y);
    for (let step = 0; step < 5; step += 1) { x += Math.cos(way) * 34; y += Math.sin(way) * 34; way += random.range(-0.5, 0.5); pen.lineTo(x, y); }
    pen.stroke();
  }
  return canvas;
}
