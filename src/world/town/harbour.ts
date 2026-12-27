import * as THREE from "three";
import type { Random } from "../../core/random";
import { EDGE, type ProjectId } from "../../data/town";
import type { TownMap } from "../../rules/townMap";
import { humanShape } from "../../characters/human";
import { Folder } from "../folder";
import { townMaterial } from "../look";
import { paperGrain, SHARED } from "../materials";

/** The sea in the south: flat drawn waves, a road of moonlight and the colours of the fire. */
function water(): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(620, 260).rotateX(-Math.PI / 2).translate(0, -1.1, EDGE.south + 136), new THREE.ShaderMaterial({
    uniforms: { uTime: SHARED.uTime, uGrain: { value: paperGrain() }, uFire: SHARED.uFire, uTint: SHARED.uFireColor },
    vertexShader: "varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vAt; uniform float uTime, uFire; uniform vec3 uTint; uniform sampler2D uGrain;
      void main() {
        vec2 p = vAt.xz; float far = clamp((p.y - 97.0) / 150.0, 0.0, 1.0); vec3 color = mix(vec3(0.05, 0.3, 0.52), vec3(0.36, 0.36, 0.78), far);
        float wave = texture2D(uGrain, vec2(p.x * 0.02 + uTime * 0.01, p.y * 0.07 - uTime * 0.03)).a * 0.6 + texture2D(uGrain, vec2(p.x * 0.05 - uTime * 0.02, p.y * 0.16)).a * 0.4;
        color = mix(color, vec3(0.2, 0.62, 0.82), step(0.56, wave) * (1.0 - far * 0.6)); color = mix(color, vec3(0.85, 0.96, 1.0), step(0.71, wave) * 0.8);
        color += vec3(1.0, 0.92, 0.75) * step(0.5, wave) * smoothstep(9.0 + far * 20.0, 0.0, abs(p.x + 60.0 - far * 60.0)) * 0.5 + uTint * uFire * step(0.58, wave) * 0.3 * (1.0 - far);
        gl_FragColor = vec4(color, 1.0);
      }`,
  }));
  return mesh;
}

const bulb = (color: string, glow = 1.8) => ({ color, glow });
const LIGHTS = ["#5CE0FF", "#FFD45A", "#FF8AC0", "#8AF0A8", "#B79CFF", "#FFFFFF"] as const;

/** Things the player can build. They grow out of the ground when their light is paid. */
export class Projects {
  readonly group = new THREE.Group();
  private readonly parts = new Map<ProjectId, { object: THREE.Object3D; grown: number; wanted: number }>();
  private readonly wheel = new THREE.Group();
  private readonly boats: THREE.Object3D[] = [];
  private readonly drops: THREE.Points;

  constructor(map: TownMap, random: Random) {
    const material = townMaterial(), add = (id: ProjectId, object: THREE.Object3D) => { object.visible = false; this.group.add(object); this.parts.set(id, { object, grown: 0, wanted: 0 }); };
    this.group.add(water());
    // Fountain in the park.
    const park = map.blocks.find(({ kind }) => kind === "park")!, fountain = new THREE.Group(), stone = new Folder();
    stone.post(0, 0, 0, 2.6, 0.55, 26, "#DCE6F6"); stone.post(0, 0.5, 0, 2.35, 0.1, 26, "#4FC3E8", { glow: 0.5 }); stone.post(0, 0.5, 0, 0.35, 1.3, 14, "#DCE6F6"); stone.post(0, 1.7, 0, 1.2, 0.2, 20, "#DCE6F6"); stone.post(0, 1.86, 0, 1.05, 0.06, 20, "#4FC3E8", { glow: 0.7 }); stone.ball(0, 2.3, 0, 0.22, "#F2C94C", { glow: 0.6 });
    for (let light = 0; light < 10; light += 1) { const angle = (light / 10) * 6.283, { color, glow } = bulb(LIGHTS[light % 6]!); stone.ball(Math.sin(angle) * 2.45, 0.62, Math.cos(angle) * 2.45, 0.1, color, { glow }); }
    this.drops = this.spray(); fountain.add(stone.mesh(material), this.drops); fountain.position.set(park.x - 10.5, 0, park.z + 11); add("fountain", fountain);
    // Boats with lanterns.
    const fleet = new THREE.Group();
    for (let boat = 0; boat < 11; boat += 1) {
      const shape = new Folder(), hull = ["#E8618C", "#3D7DD8", "#F2B632", "#3FB8A8", "#F4F7FF"][boat % 5]!;
      shape.box(0, -0.5, 0, 2.2, 1.1, 6.4, hull, { taper: 1.16 }); shape.box(0, 0.5, 0, 2.3, 0.12, 6.2, "#C98A52"); shape.box(0, 0.6, 1.1, 1.6, 1.5, 2, "#F4F7FF"); shape.box(0, 2.1, 1.1, 2, 0.14, 2.5, hull); shape.box(0, 1.15, 0.07, 1.2, 0.6, 0.05, "#ffffff", { stuff: 4.02 }); shape.post(0, 0.6, -1.2, 0.07, 4.6, 7, "#8A6248");
      for (let light = 0; light < 9; light += 1) { const t = light / 8, { color, glow } = bulb(LIGHTS[(light + boat) % 6]!); shape.ball(0, 5.1 - Math.abs(t - 0.45) * 5.6, -3 + t * 6, 0.16, color, { glow }); }
      const mesh = shape.mesh(material); mesh.position.set(-74 + boat * 14.5 + random.range(-3, 3), -0.7, EDGE.south + 8 + random.range(0, 13)); mesh.rotation.y = random.range(-0.5, 0.5) + 1.57; fleet.add(mesh); this.boats.push(mesh);
    }
    add("boats", fleet);
    // The great wheel on its own pier.
    const pier = new THREE.Group(), stand = new Folder(), rim = new Folder(), R = 15;
    stand.box(0, -1.4, 0, 16, 1.5, 9, "#B0926E"); for (const side of [-1.5, 1.5]) for (const lean of [-6, 6]) stand.bar([lean, 0, side * 1.6], [0, R + 2.4, side], 0.5, "#F4F7FF");
    for (let spoke = 0; spoke < 16; spoke += 1) {
      const angle = (spoke / 16) * Math.PI * 2, next = ((spoke + 1) / 16) * Math.PI * 2, x = Math.sin(angle) * R, y = Math.cos(angle) * R, color = LIGHTS[spoke % 6]!;
      for (const z of [-1, 1]) { rim.bar([0, 0, z], [x, y, z], 0.12, "#DCE6F6"); rim.bar([x, y, z], [Math.sin(next) * R, Math.cos(next) * R, z], 0.24, "#7CD8FF", { glow: 0.6 }); }
      for (let light = 1; light < 6; light += 1) rim.ball((x * light) / 6, (y * light) / 6, 1.1, 0.17, LIGHTS[(spoke + light) % 6]!, { glow: 1.7 });
      rim.box(x, y - 1.9, 0, 1.7, 1.5, 1.6, color); rim.box(x, y - 1.3, 0, 1.75, 0.6, 1.65, "#ffffff", { stuff: 4.05 });
    }
    this.wheel.add(rim.mesh(material)); this.wheel.position.y = R + 2.4; pier.add(stand.mesh(material), this.wheel); pier.position.set(67, 0, EDGE.south + 12); add("wheel", pier);
    // The statue in front of the town hall: the player, in gold.
    const hall = map.blocks.find(({ kind }) => kind === "hall")!, statue = new THREE.Group(), base = new Folder(), body = new THREE.Mesh(humanShape(1, true), new THREE.MeshToonMaterial({ color: "#FFC84A", emissive: "#7A4A10" }));
    base.post(0, 0, 0, 1.3, 0.4, 8, "#DCE6F6"); base.post(0, 0.4, 0, 0.95, 1.7, 8, "#F4F7FF"); base.post(0, 2.1, 0, 1.1, 0.2, 8, "#F2C94C", { glow: 0.2 });
    body.scale.setScalar(1.5); body.position.y = 2.3; body.rotation.y = Math.PI; statue.add(base.mesh(material), body); statue.position.set(hall.x + 13.4, 0, hall.z + 11.5); add("statue", statue);
  }

  private spray(): THREE.Points {
    const count = 420, seeds = new Float32Array(count * 3); for (let index = 0; index < seeds.length; index += 1) seeds[index] = Math.random();
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.BufferAttribute(seeds, 3));
    const points = new THREE.Points(geometry, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: SHARED.uTime },
      vertexShader: "uniform float uTime; varying vec3 vTone; void main() { float t = fract(position.x + uTime * 0.55), a = position.y * 6.283, r = (0.35 + position.z * 0.65) * t * 2.1; vec3 p = vec3(sin(a) * r, 2.3 + t * 5.4 - t * t * 7.4, cos(a) * r); vTone = mix(vec3(0.4, 0.8, 1.0), vec3(1.0, 0.7, 0.95), step(0.6, position.z)) * (1.0 - t * 0.6); vec4 view = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * view; gl_PointSize = 90.0 / -view.z; }",
      fragmentShader: "varying vec3 vTone; void main() { gl_FragColor = vec4(vTone * step(length(gl_PointCoord - 0.5), 0.45), 1.0); }" }));
    points.frustumCulled = false;
    return points;
  }

  /** `now` places something without letting it grow, for a town that was built before. */
  show(id: ProjectId, now = false): void { const part = this.parts.get(id); if (!part) return; part.wanted = 1; part.object.visible = true; if (now) part.grown = 1; }

  update(dt: number): void {
    for (const part of this.parts.values()) {
      if (part.wanted === 0 || part.object.scale.x >= 1) { if (part.wanted && part.grown >= 1) part.object.scale.setScalar(1); if (part.grown >= 1) continue; }
      part.grown = Math.min(1, part.grown + dt * 0.8);
      const t = part.grown; part.object.scale.setScalar(Math.max(0.001, 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2)));
    }
    this.wheel.rotation.z -= dt * 0.12;
    this.boats.forEach((boat, index) => { boat.position.y = -0.7 + Math.sin(SHARED.uTime.value * 1.1 + index) * 0.16; boat.rotation.z = Math.sin(SHARED.uTime.value * 0.9 + index * 2) * 0.04; });
  }
}
