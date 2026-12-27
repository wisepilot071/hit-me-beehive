import * as THREE from "three";
import { drawMark } from "../characters/marks";
import type { Dress } from "../characters/cast";
import { CAPES, COLOR } from "../data/palettes";
import { Folder } from "../world/folder";
import { paint, paperGrain, paperMaterial, SHARED } from "../world/materials";
import { SparkField } from "../world/sparks";
import { crackPicture } from "./crack";

/** The title: one dirty helmet, and in its visor the rocket tower it is about to meet. Also used while choosing a mark and a cape. */
export class TitleScene {
  readonly scene = new THREE.Scene();
  private readonly head = new THREE.Group();
  private readonly visor: THREE.ShaderMaterial;
  private readonly sparks = new SparkField(900);
  private readonly rocket: THREE.Mesh;
  private readonly cape: THREE.MeshLambertMaterial;
  private readonly badge: THREE.MeshBasicMaterial;
  private time = 0;
  private flight = -1;
  private crack = 0;
  private side = 0;
  private zoom = 1;
  /** 0 shows the helmet in the middle, 1 moves it to the left for the menus beside it. */
  aside = 0;
  /** 1 brings the visor close, as on the title. */
  near = 0;
  onHit: (() => void) | null = null;

  constructor(dress: Dress) {
    const { scene, head } = this;
    scene.background = new THREE.Color("#170b10");
    scene.fog = new THREE.Fog("#170b10", 6, 26);
    const shell = new THREE.SphereGeometry(1, 40, 28), spots = shell.getAttribute("position");
    for (let index = 0; index < spots.count; index += 1) {
      const x = spots.getX(index), y = spots.getY(index), z = spots.getZ(index), chin = y < -0.25 ? 1 + (-0.25 - y) * 0.2 : 1, face = z > 0 && y < -0.1 ? 1.1 : 1;
      spots.setXYZ(index, x * 0.96 * chin, Math.max(-0.92, y * 1.04), z * 1.06 * face);
    }
    shell.computeVertexNormals();
    const white = paint(new THREE.MeshLambertMaterial({ color: "#F1ECDF" }), {
      key: "shell", rim: 0.7,
      fragmentBody: "float grime = smoothstep(0.42, 0.7, texture2D(uGrain, vWorld.xy * 0.33 + 0.2).b * 0.65 + paintGrain.r * 0.4 - vWorld.y * 0.12); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.035, 0.03), grime * 0.85);",
    });
    head.add(new THREE.Mesh(shell, white));
    this.visor = this.glass();
    const pane = new THREE.SphereGeometry(1.075, 48, 28, Math.PI * 0.5 - 1.02, 2.04, 1.12, 0.78);
    const plate = pane.getAttribute("position");
    for (let index = 0; index < plate.count; index += 1) plate.setXYZ(index, plate.getX(index) * 0.98, plate.getY(index) * 1.05, plate.getZ(index) * 1.08);
    head.add(new THREE.Mesh(pane, this.visor));
    const trim = new Folder();
    for (const side of [-1, 1]) { trim.post(side * 0.99, 0.12, 0.42, 0.17, 0.12, 12, "#2A2420", { roll: -side * Math.PI / 2, crook: 0.01 }); trim.post(side * 1.06, 0.12, 0.42, 0.09, 0.09, 10, COLOR.gold, { roll: -side * Math.PI / 2, glow: 0.12 }); }
    head.add(trim.mesh(paperMaterial(), false));
    this.cape = paint(new THREE.MeshLambertMaterial({ color: CAPES[0], flatShading: true, side: THREE.DoubleSide }), { key: "cape", rim: 0.8 });
    const cloth = new THREE.CylinderGeometry(0.86, 1.75, 1.15, 22, 5, true).translate(0, -1.32, 0), folds = cloth.getAttribute("position");
    for (let index = 0; index < folds.count; index += 1) { const angle = Math.atan2(folds.getZ(index), folds.getX(index)), low = (-0.75 - folds.getY(index)) / 1.15; const wave = 1 + Math.sin(angle * 9) * 0.075 * low + Math.sin(angle * 23) * 0.02; folds.setX(index, folds.getX(index) * wave); folds.setZ(index, folds.getZ(index) * wave); }
    head.add(new THREE.Mesh(cloth, this.cape));
    this.badge = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.2, color: "#d8d0c4" });
    const badge = new THREE.Mesh(new THREE.SphereGeometry(1.05, 20, 14, Math.PI * 0.5 - 0.3, 0.6, 0.46, 0.5), this.badge);
    badge.scale.set(0.97, 1.05, 1.07);
    head.add(badge);
    const rocket = new Folder();
    rocket.box(0, 0, 0, 0.03, 0.9, 0.03, "#8A4A30"); rocket.post(0, 0.55, 0, 0.07, 0.36, 7, COLOR.ash); rocket.ball(0, -0.05, 0, 0.09, "#FFF3D6", { glow: 6 });
    this.rocket = rocket.mesh(paperMaterial(), false);
    this.rocket.visible = false;
    const warm = new THREE.PointLight("#FF7A2A", 26, 14, 1.4), cold = new THREE.DirectionalLight("#8E9AD8", 0.8), hemi = new THREE.HemisphereLight("#7A5A7E", "#3A1410", 1.5);
    warm.position.set(1.6, 0.6, 3.4); cold.position.set(-4, 5, 2);
    scene.add(head, warm, cold, hemi, this.sparks.points, this.rocket);
    this.wear(dress);
  }

  private glass(): THREE.ShaderMaterial {
    const cracks = new THREE.CanvasTexture(crackPicture());
    return new THREE.ShaderMaterial({
      uniforms: { uTime: SHARED.uTime, uGrain: { value: paperGrain() }, uCracks: { value: cracks }, uCrack: { value: 0 }, uRocket: { value: 0 } },
      vertexShader: "varying vec2 vUv2; varying vec3 vNorm, vEye; void main() { vUv2 = uv; vec4 view = modelViewMatrix * vec4(position, 1.0); vNorm = normalize(normalMatrix * normal); vEye = -view.xyz; gl_Position = projectionMatrix * view; }",
      fragmentShader: `uniform float uTime, uCrack, uRocket; uniform sampler2D uGrain, uCracks; varying vec2 vUv2; varying vec3 vNorm, vEye;
        float lot(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main() {
          vec2 at = vec2(1.0 - vUv2.x, vUv2.y) * 2.0 - 1.0; at.x *= -1.0; vec2 p = vec2(at.x * 2.0, at.y);
          vec3 eye = normalize(vEye); p += (eye.xy - vNorm.xy) * vec2(0.55, 0.35); p *= 1.0 + 0.16 * dot(p, p) * 0.35;
          vec3 color = mix(vec3(0.1, 0.03, 0.05), vec3(0.03, 0.015, 0.035), smoothstep(-0.4, 0.9, p.y));
          color += vec3(0.5, 0.17, 0.05) * exp(-length(p * vec2(0.8, 1.2)) * 1.9);
          // The tower: shelves of glowing rocket ends.
          float wide = 0.66 - max(p.y, 0.0) * 0.22, inside = step(abs(p.x), wide) * step(-0.62, p.y) * step(p.y, 0.8);
          vec2 cell = vec2(p.x * 17.0, p.y * 24.0); cell.x += step(1.0, mod(floor(cell.y), 2.0)) * 0.5; vec2 id = floor(cell), q = fract(cell) - 0.5;
          float shelf = step(0.14, fract(p.y * 6.0)), seed = lot(id), wave = 0.5 + 0.5 * sin(uTime * 1.3 + id.x * 0.35 - id.y * 0.12);
          float dot2 = 1.0 - smoothstep(0.12, 0.42, length(q));
          vec3 tower = vec3(0.32, 0.045, 0.03) * (0.5 + 0.5 * shelf) + vec3(2.0, 0.85, 0.22) * dot2 * shelf * (0.16 + 1.1 * pow(wave, 5.0) * step(0.3, seed)) ;
          color = mix(color, tower, inside);
          float board = step(abs(p.x), 0.5) * step(abs(p.y - 0.88), 0.055); color = mix(color, vec3(0.9, 0.55, 0.1), board);
          // The street on both sides: lanterns, and heads of people along the bottom.
          for (int i = 0; i < 6; i++) { float k = float(i); vec2 spot = vec2((mod(k, 2.0) * 2.0 - 1.0) * (0.95 + k * 0.17), 0.34 - k * 0.05); color += vec3(1.6, 0.95, 0.2) * smoothstep(0.075 + k * 0.012, 0.02, length((p - spot) * vec2(1.0, 0.8))); }
          float heads = -0.74 + 0.07 * sin(p.x * 17.0) + 0.03 * sin(p.x * 41.0); color = mix(vec3(0.018, 0.01, 0.012), color, smoothstep(-0.02, 0.03, p.y - heads));
          color += vec3(3.0, 1.9, 0.9) * uRocket * exp(-length(p - vec2(0.0, 0.02)) * (6.0 - uRocket * 4.0));
          float soot = smoothstep(0.48, 0.72, texture2D(uGrain, at * vec2(0.42, 0.24) + 0.13).b * 0.7 + texture2D(uGrain, at * 1.3).r * 0.3); color *= 1.0 - soot * 0.8;
          float edge = pow(1.0 - abs(dot(vNorm, eye)), 3.0); color += vec3(0.9, 0.42, 0.18) * edge * 0.5 + vec3(0.5) * smoothstep(0.03, 0.0, abs(at.y - 0.72 + at.x * 0.1)) * 0.12;
          vec2 pane = at * vec2(0.5, 0.5) / vec2(0.96, 0.86) + 0.5; float line = texture2D(uCracks, pane).r * step(0.0, pane.x) * step(pane.x, 1.0) * step(0.0, pane.y) * step(pane.y, 1.0);
          float reach = smoothstep(uCrack * 1.5, uCrack * 1.5 - 0.16, length(at * vec2(0.9, 0.6))) * step(0.001, uCrack);
          color = mix(color * (1.0 - reach * 0.55), vec3(1.02, 0.92, 0.74), line * reach);
          gl_FragColor = vec4(color, 1.0);
        }`,
    });
  }

  wear({ mark, cape }: Dress): void {
    this.cape.color.set(CAPES[cape] ?? CAPES[0]);
    const canvas = document.createElement("canvas"), pen = canvas.getContext("2d")!;
    canvas.width = canvas.height = 256;
    drawMark(pen, mark, 28, 24, 200, COLOR.ash);
    this.badge.map?.dispose();
    this.badge.map = new THREE.CanvasTexture(canvas);
    this.badge.map.colorSpace = THREE.SRGBColorSpace;
    this.badge.needsUpdate = true;
  }

  /** One rocket, straight at the visor. */
  fire(): void { if (this.flight < 0) this.flight = 0; }

  get broken(): boolean { return this.crack > 0; }

  mend(): void { this.crack = 0; this.visor.uniforms["uCrack"]!.value = 0; }

  update(dt: number, camera: THREE.PerspectiveCamera, height: number, calm: boolean): void {
    this.time += dt;
    SHARED.uTime.value += dt;
    SHARED.uFire.value += (0.5 - SHARED.uFire.value) * Math.min(1, dt * 2);
    SHARED.uFireAt.value.set(0, 0.5, -4);
    SHARED.uLamps.value = 1;
    this.side += (this.aside - this.side) * Math.min(1, dt * 3);
    const { head, visor, rocket } = this, narrow = camera.aspect < 0.9;
    camera.fov = 40;
    this.zoom += (this.near - this.zoom) * Math.min(1, dt * 1.6);
    camera.position.set(0, 0.05 + this.zoom * 0.08, (narrow ? 6.6 : 4.7) - this.zoom * (narrow ? 1.5 : 1.35));
    camera.lookAt(narrow ? 0 : this.side * 1.15, narrow ? -0.35 - this.side * 0.75 : -0.12, 0);
    camera.updateProjectionMatrix();
    head.rotation.y = Math.sin(this.time * 0.35) * 0.1 * (calm ? 0 : 1) + this.side * 0.24;
    head.rotation.x = Math.sin(this.time * 0.5) * 0.02 * (calm ? 0 : 1);
    head.position.y = Math.sin(this.time * 0.9) * 0.02;
    if (this.flight >= 0 && this.crack === 0) {
      this.flight += dt * 1.5;
      const part = Math.min(1, this.flight), z = 5.4 - part * 4.2;
      rocket.visible = true;
      rocket.position.set(0.9 * (1 - part), 0.75 * (1 - part) + 0.05, z);
      rocket.rotation.set(-Math.PI / 2 + 0.12, 0, 0.18);
      visor.uniforms["uRocket"]!.value = part * part;
      this.sparks.burst(rocket.position.x, rocket.position.y, z + 0.4, 4, 1.4, 0, 0, 0.6);
      if (part >= 1) { this.crack = 0.001; rocket.visible = false; this.sparks.burst(0, 0.05, 1.25, 260, 5, 0, 0.1, 0.8); this.onHit?.(); }
    }
    if (this.crack > 0) { this.crack = Math.min(1, this.crack + dt * 2.4); visor.uniforms["uCrack"]!.value = this.crack; visor.uniforms["uRocket"]!.value *= Math.exp(-4 * dt); head.position.z = -Math.max(0, 1 - this.crack) * 0.2; }
    if (Math.random() < dt * 9) this.sparks.burst((Math.random() - 0.5) * 7, -2, -1 - Math.random() * 3, 1, 1.6, 0, 2.4, 0, [1.4, 0.6, 0.15], 2.6);
    this.sparks.resize(height, camera.fov);
    this.sparks.update();
  }
}
