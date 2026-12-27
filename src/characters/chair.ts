import * as THREE from "three";
import { COLOR } from "../data/palettes";
import { Folder } from "../world/folder";
import { paperMaterial, SHARED } from "../world/materials";

const FLOOR = 1.32, CAGE = { w: 1.2, h: 1.55, d: 1.2 };

/** The god's carrying chair: poles, steel frame, a lit mesh cage, a curved roof. It rests, and nothing ever happens to it. */
export function restingChair(): THREE.Group {
  const group = new THREE.Group(), lamp = new THREE.PointLight("#FFB765", 6.5, 11, 1.7), mesh = new THREE.Mesh(new THREE.BoxGeometry(CAGE.w, CAGE.h, CAGE.d).translate(0, FLOOR + 0.12 + CAGE.h / 2, 0), new THREE.ShaderMaterial({
    uniforms: { uFire: SHARED.uFire }, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    vertexShader: "varying vec2 vUv2; varying float vFar; void main() { vUv2 = uv; vec4 view = modelViewMatrix * vec4(position, 1.0); vFar = -view.z; gl_Position = projectionMatrix * view; }",
    fragmentShader: `varying vec2 vUv2; varying float vFar; uniform float uFire;
      void main() {
        vec2 cell = abs(fract(vUv2 * vec2(17.0, 22.0)) - 0.5);
        float wire = smoothstep(0.4, 0.46, max(cell.x, cell.y)), alpha = mix(wire, 0.3, smoothstep(5.0, 14.0, vFar)) * 0.75;
        gl_FragColor = vec4(vec3(0.62, 0.5, 0.36) * (0.5 + uFire * 0.5), alpha);
      }`,
  }));
  mesh.renderOrder = 2;
  lamp.position.set(0, FLOOR + 1.1, 0.25);
  return group.add(body(), statue(), mesh, lamp);
}

function body(): THREE.Mesh {
  const folder = new Folder(), steel = "#8E8478", red = COLOR.ash, dark = COLOR.lacquer, gold = COLOR.gold, top = FLOOR + 0.12 + CAGE.h;
  for (const side of [-0.55, 0.55]) {
    folder.box(side, FLOOR - 0.05, 0, 0.1, 0.1, 5, red);
    for (const end of [-2.5, 2.5]) folder.box(side, FLOOR - 0.065, end, 0.13, 0.13, 0.16, gold, { glow: 0.15 });
    for (const wrap of [-1.9, -1.2, 1.2, 1.9]) folder.box(side, FLOOR - 0.06, wrap, 0.12, 0.12, 0.09, "#E6D9BC");
  }
  for (const z of [-0.72, 0.72]) folder.box(0, FLOOR - 0.06, z, 1.2, 0.09, 0.1, dark);
  folder.box(0, FLOOR, 0, 1.36, 0.12, 1.36, dark, { crook: 0.01 });
  folder.box(0, FLOOR + 0.1, 0, 1.3, 0.05, 1.3, gold, { glow: 0.1 });
  for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.6]) folder.box(x, FLOOR + 0.12, z, 0.05, CAGE.h, 0.05, steel);
  for (const y of [FLOOR + 0.12, FLOOR + 0.9, top]) for (const s of [-0.6, 0.6]) { folder.box(0, y, s, 1.2, 0.035, 0.035, steel); folder.box(s, y, 0, 0.035, 0.035, 1.2, steel); }
  // A curved roof: three shrinking eaves with turned-up corners and a gold knob.
  folder.box(0, top, 0, 1.62, 0.09, 1.62, red, { taper: 0.94, crook: 0.012 });
  folder.box(0, top + 0.09, 0, 1.4, 0.16, 1.4, dark, { taper: 0.62, crook: 0.012 });
  folder.box(0, top + 0.25, 0, 0.84, 0.22, 0.84, red, { taper: 0.32, crook: 0.012 });
  folder.ball(0, top + 0.54, 0, 0.1, gold, { glow: 0.45 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) folder.box(x * 0.82, top + 0.02, z * 0.82, 0.1, 0.24, 0.1, gold, { roll: -x * 0.55, pitch: z * 0.55, taper: 0.2, glow: 0.12 });
  for (let index = 0; index < 13; index += 1) {
    const at = -0.75 + index * 0.125, length = 0.12 + (index % 2) * 0.03;
    for (const z of [-0.81, 0.81]) folder.box(at, top - length, z, 0.05, length, 0.015, index % 2 ? gold : "#E05A2A", { glow: 0.18 });
    for (const x of [-0.81, 0.81]) folder.box(x, top - length, at, 0.015, length, 0.05, index % 2 ? gold : "#E05A2A", { glow: 0.18 });
  }
  for (const x of [-0.42, 0.42]) folder.ball(x, top - 0.18, 0.36, 0.085, "#FFC97A", { glow: 3.2 });
  const mesh = folder.mesh(paperMaterial());
  mesh.receiveShadow = false;
  return mesh;
}

/** A calm seated shape, lit from behind. He never moves, speaks or takes damage. */
function statue(): THREE.Mesh {
  const folder = new Folder(), robe = "#3E6B3A", gold = "#C8962E", base = FLOOR + 0.13;
  folder.box(0, base, 0.12, 0.66, 0.34, 0.5, "#5A1410", { crook: 0.01 });
  folder.box(0, base + 0.3, 0.36, 0.72, 0.3, 0.06, "#8E2A1A", { taper: 0.86 }); folder.box(0, base + 0.58, 0.36, 0.64, 0.05, 0.08, gold, { glow: 0.3 });
  folder.post(0, base + 0.26, -0.02, 0.32, 0.56, 7, robe, { taper: 0.62, crook: 0.015 });
  folder.box(0, base + 0.24, -0.2, 0.56, 0.16, 0.36, robe, { crook: 0.015 });
  folder.box(0, base + 0.02, -0.32, 0.5, 0.26, 0.12, robe, { taper: 1.1 });
  folder.box(0, base + 0.44, -0.17, 0.2, 0.3, 0.05, gold, { glow: 0.12 });
  for (const x of [-0.27, 0.27]) folder.box(x, base + 0.38, -0.12, 0.13, 0.34, 0.16, robe, { roll: x, pitch: 0.4 });
  folder.ball(0, base + 0.96, -0.03, 0.14, "#8E3A22", { tall: 1.15 });
  folder.box(0, base + 0.62, -0.14, 0.13, 0.28, 0.05, "#17120F", { taper: 1.7, pitch: -0.1 });
  folder.box(0, base + 1.04, -0.02, 0.3, 0.11, 0.26, robe, { taper: 0.7 });
  folder.box(0, base + 1.13, 0, 0.16, 0.1, 0.12, gold, { glow: 0.2, taper: 0.5 });
  return folder.mesh(paperMaterial(), false);
}
