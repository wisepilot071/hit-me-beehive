import * as THREE from "three";
import { EDGE, ROAD, XS, ZS } from "../../data/town";
import { createRandom } from "../../core/random";
import type { TownMap } from "../../rules/townMap";
import { drawn } from "../look";

const WIDE = EDGE.east - EDGE.west + 16, DEEP = EDGE.south - EDGE.north + 10;
const C = { road: "#46527A", roadLight: "#4E5B86", kerb: "#DCE4F2", pave: "#A9B6D2", paveLine: "#94A3C4", mark: "#F4F7FF", yellow: "#FFD25A", grass: "#5DB56B", grassDark: "#4CA05E", sand: "#E9D9B0", water: "#3FA9D8" } as const;

/** The whole town plan, painted once onto one picture: roads, markings, crossings, squares, lawns. */
export function buildGround(map: TownMap, sharp: number): THREE.Mesh {
  const canvas = document.createElement("canvas"), pen = canvas.getContext("2d")!, random = createRandom(77), left = EDGE.west - 8, top = EDGE.north - 8;
  canvas.width = Math.round(WIDE * sharp); canvas.height = Math.round(DEEP * sharp);
  pen.scale(sharp, sharp); pen.translate(-left, -top);
  const box = (x0: number, z0: number, x1: number, z1: number, color: string) => { pen.fillStyle = color; pen.fillRect(x0, z0, x1 - x0, z1 - z0); };
  box(left, top, left + WIDE, top + DEEP, C.road);
  // Patches of newer tar, and joints.
  for (let patch = 0; patch < 150; patch += 1) { const x = random.range(left, left + WIDE), z = random.range(top, top + DEEP); box(x, z, x + random.range(1, 7), z + random.range(1, 5), patch % 3 ? C.roadLight : "#404C72"); }
  const tiles = (x0: number, z0: number, x1: number, z1: number, base: string, line: string, step: number) => {
    box(x0, z0, x1, z1, base); pen.strokeStyle = line; pen.lineWidth = 0.05; pen.beginPath();
    for (let x = x0; x <= x1; x += step) { pen.moveTo(x, z0); pen.lineTo(x, z1); } for (let z = z0; z <= z1; z += step) { pen.moveTo(x0, z); pen.lineTo(x1, z); } pen.stroke();
  };
  for (const { x0, x1, z0, z1, kind, x, z } of map.blocks) {
    box(x0 - 0.3, z0 - 0.3, x1 + 0.3, z1 + 0.3, C.kerb);
    tiles(x0, z0, x1, z1, C.pave, C.paveLine, 0.9);
    const i = 3;
    if (kind === "homes") { box(x0 + i, z0 + i, x1 - i, z1 - i, C.grass); for (let tuft = 0; tuft < 120; tuft += 1) box(...spot(random, x0 + i, z0 + i, x1 - i, z1 - i, 0.5), C.grassDark); }
    if (kind === "shops" || kind === "homes") tiles(x0, z - ROAD.alley, x1, z + ROAD.alley, "#8D9BC0", "#7888B0", 0.6);
    if (kind === "park") {
      box(x0 + i, z0 + i, x1 - i, z1 - i, C.grass); for (let tuft = 0; tuft < 380; tuft += 1) box(...spot(random, x0 + i, z0 + i, x1 - i, z1 - i, 0.6), C.grassDark);
      pen.strokeStyle = C.sand; pen.lineWidth = 3; pen.lineCap = "round"; pen.beginPath(); pen.moveTo(x0, z0 + 2); pen.lineTo(x, z + 3); pen.lineTo(x1, z0 + 2); pen.moveTo(x0, z1 - 2); pen.lineTo(x, z + 3); pen.lineTo(x1, z1 - 2); pen.stroke();
      pen.fillStyle = C.sand; pen.beginPath(); pen.arc(x, z + 3, 11, 0, 7); pen.fill(); pen.strokeStyle = "#F7EBCB"; pen.lineWidth = 0.3; for (const r of [4, 7.5, 10.6]) { pen.beginPath(); pen.arc(x, z + 3, r, 0, 7); pen.stroke(); }
    }
    const plazas = { temple: ["#9CB8C4", "#C4DCE4"], market: ["#D8B898", "#EED4B4"], station: ["#A9A6BE", "#C9C6DA"], school: ["#D98E64", "#F8F4EC"], cinema: ["#8878C8", "#AC9EE8"], harbour: ["#C49E70", "#DCBC90"], hall: ["#EADFC8", "#D4C09A"] } as Partial<Record<typeof kind, [string, string]>>, look = plazas[kind];
    if (look) {
      tiles(x0 + i, z0 + i, x1 - i, z1 - i, look[0], look[1], kind === "harbour" ? 0.45 : 1.6);
      pen.strokeStyle = look[1]; pen.lineWidth = 0.5; for (const r of [5, 9.5, 13.5]) { pen.beginPath(); pen.arc(x, z + 3, r, 0, 7); pen.stroke(); }
      if (kind === "hall" || kind === "temple") for (let ray = 0; ray < 16; ray += 1) { pen.save(); pen.translate(x, z + 3); pen.rotate((ray / 16) * 6.283); pen.fillStyle = look[1]; pen.beginPath(); pen.moveTo(0, -0.5); pen.lineTo(9.2, 0); pen.lineTo(0, 0.5); pen.fill(); pen.restore(); }
    }
  }
  // Lines in the middle of the roads, and zebra crossings at every corner.
  const near = (value: number, list: readonly number[]) => list.some((entry) => Math.abs(entry - value) < ROAD.half + 3.6);
  for (const x of XS) for (let z = EDGE.north; z < EDGE.south; z += 4) if (!near(z + 1, ZS)) box(x - 0.09, z, x + 0.09, z + 2.2, x === -3 ? C.yellow : C.mark);
  for (const z of ZS) for (let x = EDGE.west; x < EDGE.east; x += 4) if (!near(x + 1, XS)) box(x, z - 0.09, x + 2.2, z + 0.09, C.mark);
  for (const x of XS) for (const z of ZS) for (const side of [-1, 1]) for (let bar = -4; bar <= 4; bar += 1) { const at = side * (ROAD.half + 1.6); if (Math.abs(z + at) < 97) box(x + bar - 0.27, z + at - 1.1, x + bar + 0.27, z + at + 1.1, C.mark); if (Math.abs(x + at) < 98) box(x + at - 1.1, z + bar - 0.27, x + at + 1.1, z + bar + 0.27, C.mark); }
  // The quay along the harbour.
  tiles(left, EDGE.south - 1.6, left + WIDE, top + DEEP, "#B0926E", "#8F744F", 0.8);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
  const geometry = new THREE.PlaneGeometry(WIDE, DEEP, 100, 98).rotateX(-Math.PI / 2).translate(left + WIDE / 2, 0, top + DEEP / 2);
  const material = drawn({
    key: "ground", rim: 0, scorch: true, uniforms: { uPlan: { value: texture } }, vertexHead: "varying vec2 vPlan;", vertexBody: "vPlan = uv;", fragmentHead: "varying vec2 vPlan; uniform sampler2D uPlan;",
    fragmentBody: `diffuseColor.rgb = texture2D(uPlan, vPlan).rgb * (0.8 + paintGrain.r * 0.07);
      // Smooth stone holds a soft picture of the fire.
      vec3 toEye = normalize(cameraPosition - vWorld), toFire = normalize(uFireAt - vWorld); paintGlow += uFireColor * uFire * pow(max(dot(normalize(vec3(-toEye.x, toEye.y, -toEye.z)), toFire), 0.0), 26.0) * 0.4;`,
  }, false);
  material.defines = { ...material.defines, USE_UV: "" };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

function spot(random: ReturnType<typeof createRandom>, x0: number, z0: number, x1: number, z1: number, size: number): [number, number, number, number] {
  const x = random.range(x0, x1 - size), z = random.range(z0, z1 - size);
  return [x, z, x + size * random.range(0.3, 1), z + size * random.range(0.2, 0.6)];
}
