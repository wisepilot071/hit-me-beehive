import * as THREE from "three";
import { COLOR } from "../data/palettes";
import { paint } from "./materials";

export type SignStyle = "board" | "shopBlue" | "shopCream" | "shopGreen" | "neonPink" | "neonCyan" | "neonGold" | "neonMint" | "neonViolet" | "tallNeon" | "tallCyan" | "tallGold" | "paper";

const LOOK: Record<SignStyle, { back: string; ink: string; edge: string; glow: number; tall?: boolean }> = {
  board: { back: COLOR.lacquer, ink: COLOR.gold, edge: COLOR.gold, glow: 0.5 },
  shopBlue: { back: "#1F4E8C", ink: "#FFFFFF", edge: "#8FC4FF", glow: 0.45 },
  shopCream: { back: "#FFF4DC", ink: "#24406B", edge: "#E8B04A", glow: 0.4 },
  shopGreen: { back: "#1E6B5C", ink: "#FFF6D8", edge: "#8FE0C0", glow: 0.45 },
  neonPink: { back: "#2A0F2E", ink: "#FF7CC0", edge: "#FF3D9A", glow: 1.5 },
  neonCyan: { back: "#0C2230", ink: "#8AF0FF", edge: "#29D3E8", glow: 1.5 },
  neonGold: { back: "#33210A", ink: "#FFE08A", edge: "#FFC21A", glow: 1.4 },
  neonMint: { back: "#0A2A26", ink: "#9CFFD8", edge: "#32E0A8", glow: 1.4 },
  neonViolet: { back: "#1E1440", ink: "#D8C4FF", edge: "#9A6BFF", glow: 1.4 },
  tallNeon: { back: "#2A0F3A", ink: "#FFC4E8", edge: "#FF5AB0", glow: 1.3, tall: true },
  tallCyan: { back: "#08283A", ink: "#A8F4FF", edge: "#2AC8F0", glow: 1.3, tall: true },
  tallGold: { back: "#2E2408", ink: "#FFEBA0", edge: "#FFC53A", glow: 1.2, tall: true },
  paper: { back: COLOR.canvas, ink: "#8E2018", edge: "#C8B48E", glow: 0.1 },
};

const SHEET = 2048, WIDE = [512, 128] as const, TALL = [128, 512] as const;

/** Draws English words onto one sheet and hangs them in the street as a single mesh. */
export class SignPainter {
  private readonly canvas = document.createElement("canvas");
  private readonly pen: CanvasRenderingContext2D;
  private readonly cells = new Map<string, [number, number, number, number]>();
  private wide = 0;
  private tall = 0;
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly uvs: number[] = [];
  private readonly glows: number[] = [];

  constructor() {
    this.canvas.width = this.canvas.height = SHEET;
    this.pen = this.canvas.getContext("2d")!;
    this.pen.textAlign = "center";
    this.pen.textBaseline = "middle";
  }

  /** Wide signs fill rows from the top, tall ones fill columns along the bottom. */
  private cell(word: string, style: SignStyle): [number, number, number, number] {
    const key = `${style}:${word}`, known = this.cells.get(key);
    if (known) return known;
    const look = LOOK[style], [w, h] = look.tall ? TALL : WIDE;
    const x = look.tall ? this.tall * w : (this.wide % 4) * w, y = look.tall ? SHEET - h : Math.floor(this.wide / 4) * h;
    if (look.tall) this.tall += 1; else this.wide += 1;
    this.draw(word, look, x, y, w, h);
    const place: [number, number, number, number] = [x / SHEET, 1 - (y + h) / SHEET, w / SHEET, h / SHEET];
    this.cells.set(key, place);
    return place;
  }

  private draw(word: string, look: (typeof LOOK)[SignStyle], x: number, y: number, w: number, h: number): void {
    const { pen } = this;
    pen.save();
    pen.translate(x, y);
    pen.fillStyle = look.back;
    pen.fillRect(0, 0, w, h);
    pen.globalAlpha = 0.05;
    for (let stroke = 0; stroke < 26; stroke += 1) {
      pen.fillStyle = stroke % 2 ? "#000" : look.ink;
      pen.fillRect(Math.random() * w - 40, Math.random() * h, 60 + Math.random() * w * 0.5, 1 + Math.random() * 4);
    }
    pen.globalAlpha = 1;
    pen.strokeStyle = look.edge;
    pen.lineWidth = 7;
    pen.strokeRect(8, 8, w - 16, h - 16);
    pen.fillStyle = look.ink;
    if (look.tall) {
      const letters = [...word.toUpperCase()].slice(0, 9), step = (h - 56) / letters.length, size = Math.min(82, step * 0.98);
      pen.font = `${size}px "Dela Gothic One", sans-serif`;
      letters.forEach((letter, index) => pen.fillText(letter, w / 2, 28 + step * (index + 0.52)));
    } else {
      let size = 86;
      do { size -= 4; pen.font = `${size}px "Dela Gothic One", sans-serif`; } while (pen.measureText(word).width > w - 50);
      pen.fillText(word, w / 2, h / 2 + 4);
    }
    pen.restore();
  }

  /** Hangs a sign with its middle at x, y, z. It looks along +z before turning by `yaw`. */
  hang(word: string, style: SignStyle, x: number, y: number, z: number, yaw: number, width: number, roll = 0): void {
    const [u, v, du, dv] = this.cell(word, style), look = LOOK[style], height = width * (look.tall ? 4 : 0.25), glow = look.glow;
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, roll, "YXZ")), new THREE.Vector3(1, 1, 1));
    const normal = new THREE.Vector3(0, 0, 1).transformDirection(matrix), pad = 1 / SHEET;
    // Signs that stand free are painted on both sides, so that nobody reads them backwards.
    for (const face of look.tall ? [1, -1] : [1]) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
      const point = new THREE.Vector3((a - 0.5) * width * face, (b - 0.5) * height, face * 0.012).applyMatrix4(matrix);
      this.positions.push(point.x, point.y, point.z);
      this.normals.push(normal.x * face, normal.y, normal.z * face);
      this.uvs.push(u + pad + a * (du - 2 * pad), v + pad + b * (dv - 2 * pad));
      this.glows.push(glow);
    }
  }

  mesh(): THREE.Mesh {
    const geometry = new THREE.BufferGeometry(), map = new THREE.CanvasTexture(this.canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(this.uvs, 2));
    geometry.setAttribute("glow", new THREE.Float32BufferAttribute(this.glows, 1));
    return new THREE.Mesh(geometry, paint(new THREE.MeshLambertMaterial({ map }), { key: "sign", rim: 0.3, scorch: true, clean: true }));
  }
}

/** One word on its own small picture, for boards and number plates that move. */
export function wordTexture(word: string, style: SignStyle, width = 512, height = 128): THREE.CanvasTexture {
  const canvas = document.createElement("canvas"), look = LOOK[style], pen = canvas.getContext("2d")!;
  canvas.width = width;
  canvas.height = height;
  pen.fillStyle = look.back;
  pen.fillRect(0, 0, width, height);
  pen.strokeStyle = look.edge;
  pen.lineWidth = 7;
  pen.strokeRect(8, 8, width - 16, height - 16);
  pen.fillStyle = look.ink;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  let size = height * 0.72;
  do { size -= 3; pen.font = `${size}px "Dela Gothic One", sans-serif`; } while (pen.measureText(word).width > width - 44);
  pen.fillText(word, width / 2, height / 2 + 4);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
