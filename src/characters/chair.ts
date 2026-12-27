import * as THREE from "three";
import { COLOR } from "../data/palettes";
import { Folder } from "../world/folder";
import { paint, paperMaterial, SHARED } from "../world/materials";
import { wordTexture } from "../world/signs";

const FLOOR = 1.32, CAGE = { w: 1.2, h: 1.55, d: 1.2 };
const MOST = 400;

/** The god's carrying chair: poles, steel frame, a lit mesh cage, a curved roof. Rockets that hit the mesh stay in it. */
export class ChairModel {
  readonly group = new THREE.Group();
  readonly lamp = new THREE.PointLight("#FFB765", 9, 11, 1.7);
  private readonly stuck: THREE.InstancedMesh;
  private readonly plate: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly flags: THREE.Mesh[] = [];
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor(number: number) {
    this.group.add(this.body(), this.statue());
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(CAGE.w, CAGE.h, CAGE.d).translate(0, FLOOR + 0.12 + CAGE.h / 2, 0), new THREE.ShaderMaterial({
      uniforms: { uFire: SHARED.uFire, uHit: { value: 0 } }, transparent: true, side: THREE.DoubleSide, depthWrite: false,
      vertexShader: "varying vec2 vUv2; varying float vFar; void main() { vUv2 = uv; vec4 view = modelViewMatrix * vec4(position, 1.0); vFar = -view.z; gl_Position = projectionMatrix * view; }",
      fragmentShader: `varying vec2 vUv2; varying float vFar; uniform float uFire, uHit;
        void main() {
          vec2 cell = abs(fract(vUv2 * vec2(17.0, 22.0)) - 0.5);
          float wire = smoothstep(0.4, 0.46, max(cell.x, cell.y)), alpha = mix(wire, 0.3, smoothstep(5.0, 14.0, vFar)) * 0.75;
          gl_FragColor = vec4(vec3(0.62, 0.5, 0.36) * (0.5 + uFire * 0.5) + vec3(1.6, 1.0, 0.4) * uHit, alpha + uHit * 0.12);
        }`,
    }));
    this.mesh.renderOrder = 2;
    this.lamp.position.set(0, FLOOR + 1.1, 0.25);
    this.plate = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.22), new THREE.MeshBasicMaterial({ map: wordTexture(String(number), "paper", 256, 128) }));
    this.plate.position.set(0, FLOOR + 0.02, 0.69);
    this.group.add(this.mesh, this.lamp, this.plate);
    this.stuck = this.rockets();
    this.group.add(this.stuck);
    for (let index = 0; index < 3; index += 1) this.group.add(this.flag(index));
  }

  private body(): THREE.Mesh {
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
  private statue(): THREE.Mesh {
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

  private rockets(): THREE.InstancedMesh {
    const folder = new Folder(), matrix = new THREE.Matrix4(), color = new THREE.Color(), paper = ["#C4281C", "#C4281C", "#24479A", "#E6D9BC"];
    folder.box(0, 0, 0, 0.018, 0.5, 0.018, "#8A4A30");
    folder.post(0, 0.3, 0, 0.038, 0.2, 5, "#ffffff");
    const mesh = new THREE.InstancedMesh(folder.geometry(), paint(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), { key: "paper" }), MOST);
    const turn = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    for (let index = 0; index < MOST; index += 1) {
      const face = index % 5, across = (Math.random() - 0.5) * 1.12, high = FLOOR + 0.2 + Math.random() * (CAGE.h - 0.15), way = new THREE.Vector3(), at = new THREE.Vector3();
      // Most sit on the front and back mesh, some on the sides, a few on the roof.
      if (face < 2) { at.set(across, high, -0.52); way.set(0, 0.1, -1); } else if (face === 2) { at.set(across, high, 0.52); way.set(0, 0.1, 1); }
      else if (face === 3) { const side = Math.random() < 0.5 ? -1 : 1; at.set(side * 0.52, high, across); way.set(side, 0.1, 0); } else { at.set(across, FLOOR + CAGE.h + 0.1, (Math.random() - 0.5) * 1.2); way.set(0, 1, 0); }
      way.add(new THREE.Vector3((Math.random() - 0.5) * 0.9, (Math.random() - 0.3) * 0.7, (Math.random() - 0.5) * 0.9)).normalize();
      mesh.setMatrixAt(index, matrix.compose(at, turn.setFromUnitVectors(up, way), one));
      mesh.setColorAt(index, color.set(paper[index % paper.length]!));
    }
    mesh.count = 0;
    mesh.frustumCulled = false;
    return mesh;
  }

  /** Three small paper flags on the front pole: the shouts that are left. */
  private flag(index: number): THREE.Mesh {
    const folder = new Folder(), side = index === 1 ? 0.55 : -0.55, z = -1.65 - (index === 2 ? 0.42 : 0);
    folder.box(side, FLOOR, z, 0.02, 0.55, 0.02, "#5A3A24");
    folder.box(side, FLOOR + 0.34, z + 0.14, 0.012, 0.2, 0.26, "#FFD25A", { glow: 0.75, crook: 0.02 });
    const mesh = folder.mesh(paperMaterial(), false);
    this.flags.push(mesh);
    return mesh;
  }

  set number(value: number) {
    this.plate.material.map?.dispose();
    this.plate.material.map = wordTexture(String(value), "paper", 256, 128);
  }

  set rocketsInCage(count: number) { this.stuck.count = Math.min(MOST, count); }

  set shouts(left: number) { this.flags.forEach((flag, index) => { flag.visible = index < left; }); }

  /** The mesh lights up for a moment when it is hit. */
  ring(power: number): void { const hit = this.mesh.material.uniforms["uHit"]!; hit.value = Math.min(1, hit.value + power); }

  update(dt: number): void {
    const hit = this.mesh.material.uniforms["uHit"]!;
    hit.value *= Math.exp(-7 * dt);
    this.lamp.intensity = 9 * (0.9 + Math.sin(SHARED.uTime.value * 7.3) * 0.05 + Math.sin(SHARED.uTime.value * 13.1) * 0.04);
  }
}
