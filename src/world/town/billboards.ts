import * as THREE from "three";
import { TEXT } from "../../data/text";
import type { TownMap } from "../../rules/townMap";
import { BUILT, drawn } from "../look";
import type { Yard } from "./houses";

type Art = (pen: CanvasRenderingContext2D) => void;
const W = 512, H = 256;
const sky = (pen: CanvasRenderingContext2D, top: string, low: string) => { const fill = pen.createLinearGradient(0, 0, 0, H); fill.addColorStop(0, top); fill.addColorStop(1, low); pen.fillStyle = fill; pen.fillRect(0, 0, W, H); };
const disc = (pen: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => { pen.fillStyle = color; pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill(); };
const shape = (pen: CanvasRenderingContext2D, color: string, ...points: number[]) => { pen.fillStyle = color; pen.beginPath(); for (let index = 0; index < points.length; index += 2) pen.lineTo(points[index]!, points[index + 1]!); pen.fill(); };

/** Eight made-up advertisements, painted for this town only. */
const ART: Art[] = [
  // Cinema: a runner in front of a huge moon.
  (pen) => { sky(pen, "#15246B", "#C552A0"); disc(pen, 380, 118, 92, "#FFE9B0"); shape(pen, "#0E1440", 0, 256, 90, 180, 170, 214, 260, 150, 360, 220, 440, 170, 512, 210, 512, 256); shape(pen, "#0E1440", 360, 190, 378, 130, 398, 126, 410, 150, 440, 142, 414, 164, 424, 196, 404, 168, 384, 196); disc(pen, 396, 112, 14, "#0E1440"); },
  // Noodles: a steaming bowl.
  (pen) => { sky(pen, "#FFB23E", "#FF7A5C"); pen.strokeStyle = "#FFF4DC"; pen.lineWidth = 9; for (const x of [330, 380, 430]) { pen.beginPath(); pen.moveTo(x, 96); pen.bezierCurveTo(x - 26, 66, x + 26, 46, x, 14); pen.stroke(); } disc(pen, 380, 134, 92, "#FFF4DC"); pen.fillStyle = "#1F6FB8"; pen.beginPath(); pen.arc(380, 130, 100, 0, Math.PI); pen.fill(); pen.strokeStyle = "#FFD45A"; pen.lineWidth = 7; for (let noodle = 0; noodle < 6; noodle += 1) { pen.beginPath(); pen.arc(320 + noodle * 24, 126, 18, Math.PI, 0); pen.stroke(); } shape(pen, "#7A3B22", 420, 20, 432, 16, 396, 132, 386, 130); },
  // Bikes.
  (pen) => { sky(pen, "#0B3B4A", "#16B8A6"); pen.strokeStyle = "#EFFFF9"; pen.lineWidth = 9; for (const x of [310, 436]) { pen.beginPath(); pen.arc(x, 168, 46, 0, 7); pen.stroke(); } pen.strokeStyle = "#FFD84A"; pen.lineWidth = 11; pen.beginPath(); pen.moveTo(310, 168); pen.lineTo(346, 98); pen.lineTo(414, 98); pen.lineTo(376, 168); pen.lineTo(346, 98); pen.moveTo(414, 98); pen.lineTo(436, 168); pen.moveTo(410, 74); pen.lineTo(436, 66); pen.stroke(); for (let line = 0; line < 5; line += 1) { pen.fillStyle = "rgba(255,255,255,.5)"; pen.fillRect(204 - line * 13, 120 + line * 20, 62, 5); } },
  // Radio: waves.
  (pen) => { sky(pen, "#2A1470", "#5A7BFF"); pen.lineWidth = 8; for (let ring = 0; ring < 5; ring += 1) { pen.strokeStyle = ["#7CF0FF", "#FF8AD0", "#FFE06A", "#8AFFB8", "#FFFFFF"][ring]!; pen.beginPath(); pen.arc(396, 150, 24 + ring * 24, -2.3, -0.8); pen.stroke(); } disc(pen, 396, 150, 14, "#FFFFFF"); shape(pen, "#0E1440", 390, 160, 402, 160, 424, 256, 368, 256); },
  // Books: a page that turns into a moon.
  (pen) => { sky(pen, "#1D2A5E", "#4F7AC8"); disc(pen, 392, 92, 58, "#FFF0C4"); disc(pen, 414, 80, 52, "#2A3A78"); shape(pen, "#FFFFFF", 300, 170, 384, 190, 384, 240, 300, 220); shape(pen, "#D8E6FF", 468, 170, 384, 190, 384, 240, 468, 220); for (let star = 0; star < 16; star += 1) disc(pen, 270 + ((star * 71) % 230), 16 + ((star * 47) % 130), 2.4, "#FFFFFF"); },
  // Soda: a bottle and a fish.
  (pen) => { sky(pen, "#10C4D8", "#0E6FD0"); pen.fillStyle = "#EFFFFF"; pen.fillRect(420, 40, 26, 50); shape(pen, "#FF6A4A", 402, 100, 464, 100, 464, 236, 402, 236); pen.fillRect(402, 140, 62, 44); shape(pen, "#FFC94A", 258, 150, 300, 118, 356, 146, 380, 122, 380, 180, 356, 158, 300, 182); disc(pen, 286, 146, 5, "#0E1440"); for (let bubble = 0; bubble < 9; bubble += 1) disc(pen, 250 + bubble * 27, 210 - ((bubble * 53) % 160), 5 + (bubble % 3) * 3, "rgba(255,255,255,.55)"); },
  // The festival itself.
  (pen) => { sky(pen, "#0E1650", "#7A2BD0"); for (const [x, y, color] of [[330, 80, "#5CE0FF"], [440, 120, "#FFD84A"], [390, 40, "#FF7AC0"]] as const) for (let ray = 0; ray < 14; ray += 1) { const angle = (ray / 14) * 6.28; pen.strokeStyle = color; pen.lineWidth = 4; pen.beginPath(); pen.moveTo(x + Math.cos(angle) * 12, y + Math.sin(angle) * 12); pen.lineTo(x + Math.cos(angle) * 46, y + Math.sin(angle) * 46); pen.stroke(); } shape(pen, "#0A0E30", 280, 256, 280, 200, 320, 200, 320, 150, 350, 150, 350, 256, 400, 256, 400, 176, 470, 176, 470, 256); },
  // Tea.
  (pen) => { sky(pen, "#8ADBA6", "#2F9A72"); for (let leaf = 0; leaf < 9; leaf += 1) { pen.save(); pen.translate(300 + ((leaf * 57) % 190), 40 + ((leaf * 83) % 180)); pen.rotate(leaf); pen.fillStyle = leaf % 2 ? "#1F6B4E" : "#C8F5C0"; pen.beginPath(); pen.ellipse(0, 0, 30, 12, 0, 0, 7); pen.fill(); pen.restore(); } shape(pen, "#FFFFFF", 352, 108, 440, 108, 428, 212, 364, 212); shape(pen, "#C98A3A", 357, 130, 435, 130, 428, 206, 366, 206); },
];

/** Large boards on roofs and at squares. They light up fully once the player has built them. */
export function hangBillboards(map: TownMap, { folder }: Yard): THREE.Mesh {
  const canvas = document.createElement("canvas"), pen = canvas.getContext("2d")!;
  canvas.width = W * 2; canvas.height = H * 4;
  ART.forEach((paint, index) => {
    const words = TEXT.billboards[index]!;
    pen.save(); pen.beginPath(); pen.translate((index % 2) * W, Math.floor(index / 2) * H); pen.rect(0, 0, W, H); pen.clip();
    paint(pen);
    pen.fillStyle = "#FFFFFF"; pen.textAlign = "left"; pen.textBaseline = "alphabetic"; pen.shadowColor = "rgba(8,12,40,.6)"; pen.shadowBlur = 8;
    let size = 50; do { size -= 2; pen.font = `${size}px "Dela Gothic One", sans-serif`; } while (Math.max(...words.big.map((line) => pen.measureText(line).width)) > 252);
    words.big.forEach((line, at) => pen.fillText(line, 24, 74 + at * (size + 6)));
    pen.font = '700 22px "Atkinson Hyperlegible", sans-serif'; pen.fillText(words.small, 24, 228);
    pen.restore();
  });
  const map2 = new THREE.CanvasTexture(canvas), spots: number[] = [], normals: number[] = [], uvs: number[] = [];
  map2.colorSpace = THREE.SRGBColorSpace; map2.anisotropy = 8;
  const board = (art: number, x: number, y: number, z: number, yaw: number, wide: number) => {
    const high = wide / 2, matrix = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z), u = (art % 2) / 2, v = 1 - (Math.floor(art / 2) + 1) / 4, normal = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) { const at = new THREE.Vector3((a - 0.5) * wide, (b - 0.5) * high, 0.16).applyMatrix4(matrix); spots.push(at.x, at.y, at.z); normals.push(normal.x, 0, normal.z); uvs.push(u + a / 2, v + b / 4); }
    folder.at(x, y, z, { yaw }, () => {
      folder.box(0, -high / 2 - 0.12, 0, wide + 0.3, high + 0.24, 0.24, "#24344F");
      for (const side of [-0.32, 0.32]) { folder.box(side * wide, -high / 2 - 2.4, -0.2, 0.16, 2.4, 0.16, "#33435E"); folder.bar([side * wide, -high / 2 - 2, -1.2], [side * wide, 0, -0.2], 0.1, "#33435E"); }
      for (let light = -1; light <= 1; light += 1) { folder.bar([light * wide * 0.33, high / 2 + 0.1, 0], [light * wide * 0.33, high / 2 + 0.35, 0.8], 0.06, "#33435E"); folder.box(light * wide * 0.33, high / 2 + 0.26, 0.85, 0.5, 0.1, 0.2, "#FFF1CC", { glow: 1 }); }
    });
  };
  // On the roofs of the highest houses, facing the streets.
  const roofs = map.houses.filter((house) => house.style !== "villa" && house.halfX > 3.4).sort((a, b) => b.high - a.high).slice(0, 13);
  roofs.forEach((house, index) => board(index % 8, house.x, house.high + 3.2, house.z + (house.face === 0 ? 1 : -1) * (house.halfZ - 1.2), house.face === 0 ? 0 : Math.PI, Math.min(8, house.halfX * 1.9)));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3)); geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3)); geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  const material = drawn({ key: "billboard", rim: 0, uniforms: { uArt: { value: map2 }, uBuilt: BUILT.uBuilt }, vertexHead: "varying vec2 vArt;", vertexBody: "vArt = uv;", fragmentHead: "varying vec2 vArt; uniform sampler2D uArt; uniform float uBuilt;", fragmentBody: "vec3 art = texture2D(uArt, vArt).rgb; diffuseColor.rgb = art * 0.55; paintGlow += art * (0.4 + uBuilt * 0.35);" }, false);
  material.defines = { ...material.defines, USE_UV: "" };
  return new THREE.Mesh(geometry, material);
}
