import * as THREE from "three";
import type { Dress } from "../characters/marks";
import { HEAD } from "../characters/human";
import { drawMark } from "../characters/marks";
import { People, type Pose } from "../characters/people";
import { CAPES, COLOR, CROWD_COATS, CROWD_HELMETS } from "../data/palettes";
import { AIR } from "../world/air";
import { Folder } from "../world/folder";
import { FINISH, paperGrain, paperMaterial, SHARED } from "../world/materials";
import { SmokeField } from "../world/smoke";
import { SparkField } from "../world/sparks";
import { crackPicture } from "./crack";

/** A helmet is one unit wide here, so that people are about six times larger than in the street. */
const SIZE = 6.1, CROWD = 24;
const STILL: Pose = { x: 0, y: 0, z: 0, yaw: 0, walk: 0, stride: 0, lean: 0, crouch: 0, arms: "rest", wear: 1.1, burn: 0, time: 0 };

/** The title: one dirty helmet, and in its visor the rocket tower it is about to meet. Also used while choosing a mark and a cape. */
export class TitleScene {
  readonly scene = new THREE.Scene();
  private readonly head = new THREE.Group();
  private readonly visor: THREE.ShaderMaterial;
  private readonly sparks = new SparkField(900);
  private readonly rocket: THREE.Mesh;
  private readonly person = new People([{ coat: "#22357E", helmet: "#F6F9FF", cape: "#2E74F5", size: SIZE }], FINISH.fine ? 3 : 1.4, true);
  private readonly crowd = new People(Array.from({ length: FINISH.fine ? CROWD : CROWD / 2 }, (_, index) => ({ coat: CROWD_COATS[index % CROWD_COATS.length]!, helmet: CROWD_HELMETS[(index * 3) % CROWD_HELMETS.length]!, cape: CROWD_COATS[(index * 5) % CROWD_COATS.length]!, size: SIZE * (0.94 + (index % 4) * 0.04) })), FINISH.fine ? 1.5 : 0.5);
  private readonly smoke = new SmokeField(70, "#7C86E0");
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
    // Without the glowing air the night behind the crowd is painted a little warmer.
    scene.background = new THREE.Color(FINISH.fine ? "#141A55" : "#2A2F8A");
    scene.fog = new THREE.Fog("#2A2F8A", 14, 110);
    head.add(this.person.mesh);
    this.visor = this.glass();
    const pane = new THREE.SphereGeometry(1.075, 48, 28, Math.PI * 0.5 - 1.12, 2.24, 1.14, 0.76), plate = pane.getAttribute("position");
    for (let index = 0; index < plate.count; index += 1) plate.setXYZ(index, plate.getX(index) * 0.862, plate.getY(index) * 1.03, plate.getZ(index) * 1.055);
    head.add(new THREE.Mesh(pane, this.visor));
    this.badge = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.2, color: "#a8a096" });
    const badge = new THREE.Mesh(new THREE.SphereGeometry(1.05, 20, 14, Math.PI * 0.5 - 0.3, 0.6, 0.46, 0.5), this.badge);
    badge.scale.set(0.862, 1.03, 1.055);
    head.add(badge);
    const rocket = new Folder();
    rocket.box(0, 0, 0, 0.03, 0.9, 0.03, "#8A4A30"); rocket.post(0, 0.55, 0, 0.07, 0.36, 9, COLOR.ash); rocket.ball(0, -0.05, 0, 0.09, "#FFF3D6", { glow: 6 });
    this.rocket = rocket.mesh(paperMaterial(), false);
    this.rocket.visible = false;
    // The fire is behind the crowd: orange edges on everybody, and just enough cold light to see the coat in front.
    const fire = new THREE.PointLight("#FF8AE0", 900, 70, 1.6), side = new THREE.PointLight("#5CC8FF", 13, 7, 1.5), cold = new THREE.DirectionalLight("#CFE0FF", 1.5), hemi = new THREE.HemisphereLight("#8FA8FF", "#4A3A8A", 1.1);
    fire.position.set(3, 5, -26); side.position.set(2.6, 1, 2.2); cold.position.set(-5, 5, 4);
    scene.add(head, this.crowd.mesh, this.smoke.mesh, fire, side, cold, hemi, this.sparks.mesh, this.rocket);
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
          vec3 color = mix(vec3(0.75, 0.36, 0.72), vec3(0.07, 0.13, 0.5), smoothstep(-0.5, 0.6, p.y));
          color += vec3(0.1, 0.35, 0.6) * exp(-length(p * vec2(0.8, 1.2)) * 1.6);
          // The tower: shelves of glowing rocket ends.
          float wide = 0.66 - max(p.y, 0.0) * 0.22, inside = step(abs(p.x), wide) * step(-0.62, p.y) * step(p.y, 0.8);
          vec2 cell = vec2(p.x * 17.0, p.y * 24.0); cell.x += step(1.0, mod(floor(cell.y), 2.0)) * 0.5; vec2 id = floor(cell), q = fract(cell) - 0.5;
          float shelf = step(0.14, fract(p.y * 6.0)), seed = lot(id), wave = 0.5 + 0.5 * sin(uTime * 1.3 + id.x * 0.35 - id.y * 0.12);
          float dot2 = 1.0 - smoothstep(0.12, 0.42, length(q));
          vec3 tower = vec3(0.08, 0.3, 0.72) * (0.5 + 0.5 * shelf) + vec3(1.5, 1.9, 2.2) * dot2 * shelf * (0.16 + 1.1 * pow(wave, 5.0) * step(0.3, seed)) ;
          color = mix(color, tower, inside);
          float board = step(abs(p.x), 0.5) * step(abs(p.y - 0.88), 0.055); color = mix(color, vec3(0.9, 0.55, 0.1), board);
          // The street on both sides: lanterns, and heads of people along the bottom.
          for (int i = 0; i < 6; i++) { float k = float(i); vec2 spot = vec2((mod(k, 2.0) * 2.0 - 1.0) * (0.95 + k * 0.17), 0.34 - k * 0.05); color += vec3(1.6, 0.95, 0.2) * smoothstep(0.075 + k * 0.012, 0.02, length((p - spot) * vec2(1.0, 0.8))); }
          float heads = -0.74 + 0.07 * sin(p.x * 17.0) + 0.03 * sin(p.x * 41.0); color = mix(vec3(0.04, 0.05, 0.2), color, smoothstep(-0.02, 0.03, p.y - heads));
          color += vec3(2.2, 2.4, 3.0) * uRocket * exp(-length(p - vec2(0.0, 0.02)) * (6.0 - uRocket * 4.0));
          float soot = smoothstep(0.48, 0.72, texture2D(uGrain, at * vec2(0.42, 0.24) + 0.13).b * 0.7 + texture2D(uGrain, at * 1.3).r * 0.3); color *= 1.0 - soot * 0.45;
          float edge = pow(1.0 - abs(dot(vNorm, eye)), 3.0); color += vec3(0.5, 0.75, 1.2) * edge * 0.5 + vec3(0.5) * smoothstep(0.03, 0.0, abs(at.y - 0.72 + at.x * 0.1)) * 0.12;
          vec2 pane = at * vec2(0.5, 0.5) / vec2(0.96, 0.86) + 0.5; float line = texture2D(uCracks, pane).r * step(0.0, pane.x) * step(pane.x, 1.0) * step(0.0, pane.y) * step(pane.y, 1.0);
          float reach = smoothstep(uCrack * 1.5, uCrack * 1.5 - 0.16, length(at * vec2(0.9, 0.6))) * step(0.001, uCrack);
          color = mix(color * (1.0 - reach * 0.55), vec3(1.02, 0.92, 0.74), line * reach);
          gl_FragColor = vec4(color, 1.0);
        }`,
    });
  }

  wear({ mark, cape }: Dress): void {
    this.person.dress(0, { cape: CAPES[cape] ?? "#2E74F5" });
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

  /** What happens behind the helmet: a tower burns, people jump in front of it, sparks come over their heads. */
  private street(dt: number): void {
    const { time } = this, random = Math.random, at = AIR.uAirAt.value, colors = AIR.uAirColor.value;
    SHARED.uFire.value += (0.62 + Math.sin(time * 0.8) * 0.06 - SHARED.uFire.value) * Math.min(1, dt * 1.5);
    SHARED.uFireAt.value.set(3, 4, -30);
    SHARED.uFireColor.value.set("#FF7AD8");
    SHARED.uLamps.value = 1;
    AIR.uAirThick.value = 0.7;
    colors.forEach((color) => color.setRGB(0, 0, 0));
    at[0]!.set(3, 3, -30, 3.5); colors[0]!.setRGB(1.5, 0.75, 2.2).multiplyScalar(SHARED.uFire.value * 1.15);
    at[1]!.set(-15, 11, -36, 2); colors[1]!.setRGB(0.2, 0.7, 1.2).multiplyScalar(0.5);
    this.person.pose(0, { ...STILL, y: -HEAD * SIZE, yaw: Math.PI, time });
    const { count } = this.crowd.mesh;
    for (let index = 0; index < count; index += 1) {
      const row = index % 3, x = ((Math.floor(index / 3) + 0.5) / (count / 3) - 0.5) * 34 + Math.sin(index * 7) * 1.4, jump = Math.abs(Math.sin(time * 4.4 + index * 1.9)) * 1.6 * ((index * 0.37) % 1);
      this.crowd.pose(index, { ...STILL, x, y: -HEAD * SIZE - 1.2 + jump, z: -9 - row * 5.5, yaw: Math.sin(index * 3) * 0.5, arms: index % 4 === 0 ? "wave" : index % 4 === 1 ? "ears" : "rest", wear: 1.4, time: time * 0.6 + index });
    }
    if (random() < dt * 9) this.smoke.puff((random() - 0.5) * 34, -7 + random() * 10, -12 - random() * 16, random() - 0.5, 1.2 + random(), 0.8, 6 + random() * 5, 5, 0.5);
    if (random() < dt * 40) this.sparks.burst((random() - 0.5) * 24, -2 + random() * 6, -18, 6, 12, (random() - 0.5) * 1.4, 0.8, 1.4, [[0.5, 1.4, 1.9], [1.8, 0.7, 1.5], [1.8, 1.5, 0.6]][Math.floor(random() * 3)] as [number, number, number], 2);
  }

  update(dt: number, camera: THREE.PerspectiveCamera, height: number, calm: boolean): void {
    this.time += dt;
    SHARED.uTime.value += dt;
    this.street(dt);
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
    this.sparks.resize(height, camera.fov);
    this.sparks.update();
  }
}
