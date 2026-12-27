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

  /** The runner's own gauntlet, drawn like everything else: clear colours, two steps of light, a dark line around it. */
  private glove(at: { x: number; y: number }, size: number, turn: number): void {
    const { pen } = this, INK = "#10183F";
    const shape = (color: string, shade: string, path: () => void, lift = 0.07) => {
      pen.beginPath(); path(); pen.fillStyle = shade; pen.fill(); pen.save(); pen.clip(); pen.translate(-size * lift, -size * lift); pen.beginPath(); path(); pen.fillStyle = color; pen.fill(); pen.restore();
      pen.beginPath(); path(); pen.lineWidth = size * 0.035; pen.strokeStyle = INK; pen.stroke();
    };
    const plate = (x: number, y: number, wide: number, high: number, lean: number, round: number) => () => { pen.save(); pen.translate(x * size, y * size); pen.rotate(lean); pen.roundRect((-wide / 2) * size, (-high / 2) * size, wide * size, high * size, round * size); pen.restore(); };
    pen.save(); pen.translate(at.x, at.y); pen.rotate(turn); pen.lineJoin = "round";
    shape("#2E5BE8", "#1B3796", () => { pen.moveTo(-size * 0.5, size * 0.7); pen.lineTo(size * 0.5, size * 0.7); pen.lineTo(size * 0.82, size * 3.2); pen.lineTo(-size * 0.82, size * 3.2); pen.closePath(); });
    shape("#F6F9FF", "#A9B9EC", () => { pen.moveTo(-size * 0.66, size * 0.62); pen.lineTo(size * 0.66, size * 0.62); pen.lineTo(size * 0.74, size * 1.75); pen.lineTo(0, size * 2.1); pen.lineTo(-size * 0.74, size * 1.75); pen.closePath(); });
    shape("#FFC21A", "#D98E10", plate(0, 0.66, 1.36, 0.17, 0, 0.05), 0.03);
    shape("#3A6BF5", "#1F3FAE", plate(0.68, 0.02, 0.3, 0.78, 0.8, 0.15));
    for (const [x, y, lean] of [[-0.42, -0.72, -0.14], [-0.14, -0.86, -0.04], [0.15, -0.84, 0.05], [0.42, -0.7, 0.15]] as const) shape("#3A6BF5", "#1F3FAE", plate(x, y, 0.27, 0.86, lean, 0.13));
    shape("#3A6BF5", "#1F3FAE", plate(0, 0.04, 1.14, 1.12, 0, 0.3));
    shape("#F6F9FF", "#A9B9EC", plate(0, 0.02, 0.8, 0.66, 0, 0.16));
    for (const x of [-0.42, -0.14, 0.15, 0.42]) shape("#F6F9FF", "#A9B9EC", plate(x, -0.5, 0.21, 0.2, 0, 0.07), 0.03);
    pen.restore();
  }

  private draw(width: number, height: number, damage: number, wipe: number): void {
    const { canvas, pen } = this, random = createRandom(26);
    canvas.width = width; canvas.height = height;
    const soot = (count: number, alpha: number) => {
      for (let spot = 0; spot < count; spot += 1) { const x = random.next() * width, y = random.next() * height, size = random.range(20, 130), shade = pen.createRadialGradient(x, y, 0, x, y, size); shade.addColorStop(0, `rgba(18,12,10,${alpha})`); shade.addColorStop(1, "rgba(18,12,10,0)"); pen.fillStyle = shade; pen.fillRect(x - size, y - size, size * 2, size * 2); }
    };
    if (wipe >= 0) {
      pen.fillStyle = "rgba(12,16,48,0.94)"; pen.fillRect(0, 0, width, height);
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
    pen.fillStyle = "#080B22"; pen.beginPath(); pen.rect(0, 0, width, height);
    const left = width * 0.035, top = height * 0.09, right = width - left, bottom = height * 0.9;
    pen.moveTo(left, top + height * 0.12); pen.quadraticCurveTo(left * 1.4, bottom * 0.86, width * 0.17, bottom); pen.lineTo(width * 0.83, bottom); pen.quadraticCurveTo(right - left * 0.4, bottom * 0.86, right, top + height * 0.12); pen.quadraticCurveTo(width * 0.5, top * -0.4, left, top + height * 0.12);
    pen.fill("evenodd");
  }
}
