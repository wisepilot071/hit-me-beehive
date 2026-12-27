import { createRandom } from "../core/random";

/** The view from inside the helmet: a dark rim, and the real soot and cracks of this night on the pane. */
export class VisorOverlay {
  readonly canvas = document.createElement("canvas");
  private readonly pen = this.canvas.getContext("2d")!;
  private drawn = "";
  private wiping = -1;

  constructor(parent: HTMLElement) {
    this.canvas.className = "visor";
    this.canvas.hidden = true;
    parent.append(this.canvas);
  }

  /** The first picture of the game: a gloved hand wipes the soot off the pane. */
  wipe(): void { this.wiping = 0; this.drawn = ""; }

  /** Takes the visor away at once, also in the middle of the wipe. */
  reset(): void { this.wiping = -1; this.update(0, false, 0); }

  get busy(): boolean { return this.wiping >= 0; }

  update(dt: number, shown: boolean, damage: number): void {
    this.canvas.hidden = !shown;
    if (!shown) { this.drawn = ""; return; }
    const { clientWidth: width, clientHeight: height } = this.canvas, key = `${width}x${height}:${damage}`;
    if (this.wiping >= 0) {
      this.wiping += dt / 2.7;
      this.draw(width, height, damage, Math.min(1, this.wiping));
      if (this.wiping >= 1) { this.wiping = -1; this.drawn = key; this.draw(width, height, damage, -1); }
      return;
    }
    if (key === this.drawn) return;
    this.drawn = key;
    this.draw(width, height, damage, -1);
  }

  /** A cotton work glove, lit from the street in front of it, with a singed canvas sleeve. */
  private glove(at: { x: number; y: number }, size: number, turn: number): void {
    const { pen } = this, round = (x: number, y: number, rx: number, ry: number, lean: number) => {
      const light = pen.createRadialGradient(x + rx * 0.35, y - ry * 0.45, 0, x, y, Math.max(rx, ry) * 1.1);
      light.addColorStop(0, "#6A5F4B"); light.addColorStop(0.55, "#3E3729"); light.addColorStop(1, "#17130E");
      pen.fillStyle = light; pen.beginPath(); pen.ellipse(x, y, rx, ry, lean, 0, 7); pen.fill();
    };
    pen.save(); pen.translate(at.x, at.y); pen.rotate(turn);
    const sleeve = pen.createLinearGradient(-size * 0.66, 0, size * 0.66, 0);
    sleeve.addColorStop(0, "#1A1610"); sleeve.addColorStop(0.7, "#5E5542"); sleeve.addColorStop(1, "#2C261C");
    pen.fillStyle = sleeve; pen.beginPath(); pen.moveTo(-size * 0.52, size * 0.6); pen.lineTo(size * 0.52, size * 0.6); pen.lineTo(size * 0.86, size * 3); pen.lineTo(-size * 0.86, size * 3); pen.fill();
    pen.fillStyle = "rgba(14,10,8,0.85)"; for (const [x, y, r] of [[-0.2, 1.25, 0.09], [0.3, 1.02, 0.06], [0.12, 1.6, 0.12]] as const) { pen.beginPath(); pen.ellipse(size * x, size * y, size * r * 1.4, size * r, 0.4, 0, 7); pen.fill(); }
    round(size * 0.7, -size * 0.02, size * 0.17, size * 0.4, 0.95);
    [-0.44, -0.15, 0.15, 0.43].forEach((x, finger) => round(size * x, -size * [0.72, 0.86, 0.84, 0.7][finger]!, size * 0.145, size * 0.46, (finger - 1.5) * 0.1));
    round(size * 0.02, size * 0.1, size * 0.57, size * 0.6, 0); round(-size * 0.02, -size * 0.2, size * 0.58, size * 0.46, 0);
    pen.fillStyle = "#2A241A"; pen.fillRect(-size * 0.54, size * 0.52, size * 1.08, size * 0.16);
    pen.restore();
  }

  private draw(width: number, height: number, damage: number, wipe: number): void {
    const { canvas, pen } = this, random = createRandom(26);
    canvas.width = width; canvas.height = height;
    const soot = (count: number, alpha: number) => {
      for (let spot = 0; spot < count; spot += 1) { const x = random.next() * width, y = random.next() * height, size = random.range(20, 130), shade = pen.createRadialGradient(x, y, 0, x, y, size); shade.addColorStop(0, `rgba(18,12,10,${alpha})`); shade.addColorStop(1, "rgba(18,12,10,0)"); pen.fillStyle = shade; pen.fillRect(x - size, y - size, size * 2, size * 2); }
    };
    if (wipe >= 0) {
      pen.fillStyle = "rgba(16,10,9,0.93)"; pen.fillRect(0, 0, width, height);
      const hand = (part: number) => ({ x: width * (-0.1 + part * 1.25), y: height * (0.52 + Math.sin(part * 9.4) * 0.2) });
      pen.globalCompositeOperation = "destination-out"; pen.lineCap = "round"; pen.lineJoin = "round"; pen.beginPath();
      for (let step = 0; step <= 40 * wipe; step += 1) { const at = hand(step / 40); pen.lineTo(at.x, at.y); }
      // The glove smears at first, so the edge of the clean glass is soft.
      for (const [wide, clean] of [[1.12, 0.35], [0.98, 0.5], [0.84, 1]] as const) { pen.lineWidth = height * wide; pen.globalAlpha = clean; pen.stroke(); }
      pen.globalAlpha = 1; pen.globalCompositeOperation = "source-over";
      this.glove(hand(wipe), height * 0.3, 0.35 + Math.sin(wipe * 9) * 0.2);
    } else {
      soot(4 + damage * 9, 0.16 + damage * 0.07);
      pen.strokeStyle = "rgba(230,217,188,0.75)";
      for (let hit = 0; hit < Math.max(0, damage - 1) * 2; hit += 1) {
        const cx = width * random.range(0.2, 0.8), cy = height * random.range(0.25, 0.75);
        for (let crack = 0; crack < 9; crack += 1) { let x = cx, y = cy, way = (crack / 9) * 6.28 + random.range(-0.2, 0.2); pen.lineWidth = random.range(1, 3); pen.beginPath(); pen.moveTo(x, y); for (let step = 0; step < 7; step += 1) { x += Math.cos(way) * width * 0.035; y += Math.sin(way) * width * 0.03; way += random.range(-0.35, 0.35); pen.lineTo(x, y); } pen.stroke(); }
      }
    }
    // The rim of the helmet: everything outside the opening is dark.
    pen.fillStyle = "#0B0708"; pen.beginPath(); pen.rect(0, 0, width, height);
    const left = width * 0.035, top = height * 0.09, right = width - left, bottom = height * 0.9;
    pen.moveTo(left, top + height * 0.12); pen.quadraticCurveTo(left * 1.4, bottom * 0.86, width * 0.17, bottom); pen.lineTo(width * 0.83, bottom); pen.quadraticCurveTo(right - left * 0.4, bottom * 0.86, right, top + height * 0.12); pen.quadraticCurveTo(width * 0.5, top * -0.4, left, top + height * 0.12);
    pen.fill("evenodd");
  }
}
