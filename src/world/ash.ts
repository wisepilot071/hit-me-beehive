import * as THREE from "three";
import { COLOR } from "../data/palettes";
import type { Quality } from "../core/quality";
import { FOG, paint, SHARED, surface } from "./materials";

export type Floor = "brick" | "asphalt" | "tiles" | "concrete" | "planks" | "track";
const FLOORS: Floor[] = ["brick", "asphalt", "tiles", "concrete", "planks", "track"];

export interface GroundArea { x: number; z: number; width: number; depth: number }
export interface Mirrored { x: number; y: number; z: number; color: THREE.Color }

const COLS = 96, ROWS = 768;
export const DRIFT = 0.25;

const FLOOR_CODE = `
  float inkLine(float v, float w) { float f = fract(v); return smoothstep(0.0, w, f) * smoothstep(0.0, w, 1.0 - f); }
  vec3 floorPaint(vec2 p, vec3 base) {
    vec3 color = base;
    if (uFloor < 0.5) { p *= 2.6; p.x += step(1.0, mod(p.y, 2.0)) * 0.5; float gap = inkLine(p.x, 0.07) * inkLine(p.y, 0.12); float tone = texture2D(uGrain, floor(p) * 0.137).r; color = base * mix(0.5, 0.78 + tone * 0.5, gap); }
    else if (uFloor < 1.5) { float seam = inkLine(p.y * 0.11, 0.006) * inkLine(p.x * 0.25 + 0.5, 0.01); color = base * mix(0.62, 1.0, seam) * (0.85 + texture2D(uGrain, p * 1.7).r * 0.35); }
    else if (uFloor < 2.5) { p *= 1.35; float gap = inkLine(p.x, 0.03) * inkLine(p.y, 0.03); float tone = texture2D(uGrain, floor(p) * 0.171).r; color = base * mix(0.55, 0.8 + tone * 0.6, gap); }
    else if (uFloor < 3.5) { float gap = inkLine(p.y * 0.33, 0.012); float crack = smoothstep(0.02, 0.05, abs(texture2D(uGrain, p * 0.05).b - 0.5)); color = base * mix(0.6, 1.0, gap) * mix(0.72, 1.0, crack); }
    else if (uFloor < 4.5) { float gap = inkLine(p.y * 3.4, 0.09); float tone = texture2D(uGrain, vec2(floor(p.y * 3.4) * 0.093, p.x * 0.03)).r; color = base * mix(0.3, 0.62 + tone * 0.8, gap); }
    else {
      // The school field: a red oval with white lanes around cut grass.
      vec2 q = vec2(max(abs(p.x) - 13.0, 0.0), p.y); float ring = abs(length(q) - 13.0);
      float lanes = (1.0 - smoothstep(0.03, 0.07, abs(fract(ring + 0.5) - 0.5))) * step(ring, 3.05);
      vec3 grass = vec3(0.075, 0.12, 0.055) * (0.7 + texture2D(uGrain, p * 0.6).r * 0.8) * (0.85 + 0.3 * step(0.5, fract(p.x * 0.12)));
      vec3 clay = base * (0.75 + texture2D(uGrain, p * 1.2).r * 0.45);
      color = mix(grass, mix(clay, vec3(0.85, 0.83, 0.76), lanes), step(ring, 3.1));
    }
    return color;
  }`;

/** The road. Every rocket leaves burnt red paper on it, up to a quarter of a metre deep, and the chair leaves a track. */
export class AshGround {
  readonly mesh: THREE.Mesh;
  readonly scraps: THREE.Mesh;
  private readonly data = new Float32Array(COLS * ROWS);
  private readonly map: THREE.DataTexture;
  private readonly uniforms: Record<string, THREE.IUniform>;
  private dirty = true;
  /** 0 lies on the ground, 1 hangs in the air. */
  lift = 0;
  /** Red paper falling like snow, 0 to 1. */
  snow = 0;

  constructor(readonly area: GroundArea, floor: Floor, color: THREE.ColorRepresentation, wet: number, quality: Quality, holes = false) {
    this.map = new THREE.DataTexture(this.data, COLS, ROWS, THREE.RedFormat, THREE.FloatType);
    this.map.magFilter = this.map.minFilter = THREE.NearestFilter;
    this.map.needsUpdate = true;
    const mirrors = quality.mirrors;
    this.uniforms = {
      uAsh: { value: this.map }, uArea: { value: new THREE.Vector4(area.x - area.width / 2, area.z - area.depth / 2, area.width, area.depth) },
      uFloor: { value: FLOORS.indexOf(floor) }, uWet: { value: wet }, uAshRed: { value: new THREE.Color(COLOR.ash) }, uAshDark: { value: new THREE.Color(COLOR.lacquer) },
      uMirrorAt: { value: Array.from({ length: mirrors }, () => new THREE.Vector3(0, -99, 0)) }, uMirrorColor: { value: Array.from({ length: mirrors }, () => new THREE.Color(0)) },
    };
    const columns = Math.min(120, Math.round(area.width * 3)), rows = Math.min(420, Math.round(area.depth * 2));
    const geometry = new THREE.PlaneGeometry(area.width, area.depth, columns, rows).rotateX(-Math.PI / 2).translate(area.x, 0, area.z);
    const sample = `
      uniform sampler2D uAsh; uniform vec4 uArea;
      float ashCell(vec2 c) { return texture2D(uAsh, (c + 0.5) / vec2(${COLS}.0, ${ROWS}.0)).r; }
      float ashAt(vec2 p) {
        vec2 g = clamp((p - uArea.xy) / uArea.zw, 0.0, 0.9999) * vec2(${COLS}.0, ${ROWS}.0) - 0.5, i = floor(g), f = g - i;
        return mix(mix(ashCell(i), ashCell(i + vec2(1.0, 0.0)), f.x), mix(ashCell(i + vec2(0.0, 1.0)), ashCell(i + vec2(1.0, 1.0)), f.x), f.y);
      }`;
    const material = paint(surface({ color }), {
      key: `ground-${mirrors}-${holes}`, rim: 0.15, scorch: true, uniforms: this.uniforms,
      vertexHead: `${sample}\nvarying float vAsh;`,
      vertexBody: `vAsh = ashAt(transformed.xz); transformed.y += vAsh * ${DRIFT.toFixed(2)};`,
      fragmentHead: `${sample}
        uniform float uFloor, uWet; uniform vec3 uAshRed, uAshDark, uMirrorAt[${mirrors}], uMirrorColor[${mirrors}]; varying float vAsh; float roadRough; float roadBump; ${FLOOR_CODE}`,
      surface: "roughnessFactor = roadRough;",
      normals: "normal = roughen(normal, roadBump);",
      fragmentBody: `
        vec2 spot = vWorld.xz;
        diffuseColor.rgb = floorPaint(spot, diffuse);
        vec3 flecks = texture2D(uGrain, spot * 1.9).rgb, fine = texture2D(uGrain, spot * 5.3 + 0.4).rgb;
        vec2 scrapCell = floor(spot * 15.0 + (flecks.rg - 0.5) * 1.6); float scrap = fract(sin(dot(scrapCell, vec2(12.9898, 78.233))) * 43758.5453);
        float depth = ashAt(spot), cover = clamp(smoothstep(0.1, 0.65, depth + (flecks.r - 0.6) * 0.5) * 0.8 + step(1.0 - depth * 1.15, scrap) * 0.9, 0.0, 1.0);
        float slope = ashAt(spot + vec2(0.12, 0.05)) - ashAt(spot - vec2(0.12, 0.05));
        vec3 paperRed = mix(uAshDark * 0.55, uAshRed * 0.82, smoothstep(0.1, 0.95, scrap * 0.7 + fine.r * 0.4));
        paperRed = mix(paperRed, vec3(0.5, 0.4, 0.31), step(0.93, scrap)); paperRed = mix(paperRed, vec3(0.03, 0.02, 0.02), step(scrap, 0.13) * 0.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, paperRed * (1.0 + slope * 1.6), cover);
        // Damp patches shine, dry stone and paper do not.
        float puddle = smoothstep(0.5, 0.72, texture2D(uGrain, spot * 0.07 + 0.31).a) * uWet;
        roadRough = mix(mix(0.92, 0.5, uWet * 0.7) + fine.r * 0.1, 0.13, puddle * (1.0 - cover)); roadRough = mix(roadRough, 0.95, cover);
        roadBump = (flecks.r * 0.004 + fine.r * 0.0025) * (1.0 - puddle * 0.9) + cover * scrap * 0.008; diffuseColor.rgb *= 1.0 - puddle * 0.4 * (1.0 - cover);
        vec3 toEye = normalize(cameraPosition - vWorld);
        vec3 ripple = normalize(vec3((flecks.r - 0.5) * 0.16 * (1.0 - puddle * 0.8), 1.0, (flecks.g - 0.5) * 0.16 * (1.0 - puddle * 0.8)));
        vec3 bounceWay = reflect(-toEye, ripple);
        vec3 shine = vec3(0.0);
        for (int i = 0; i < ${mirrors}; i++) {
          vec3 way = uMirrorAt[i] - vWorld; float far = length(way); way /= far;
          // Lights smear into long strips towards the eye, as on wet asphalt.
          vec3 squeezed = normalize(vec3(way.x, way.y * 0.32 + bounceWay.y * 0.68, way.z));
          shine += uMirrorColor[i] * pow(max(dot(squeezed, bounceWay), 0.0), 90.0) * 1.5 / (1.0 + far * 0.09);
        }
        float glance = 0.25 + 0.75 * pow(1.0 - max(toEye.y, 0.0), 3.0);
        paintGlow += shine * uWet * glance * uLamps * (1.0 - cover * 0.85) * (0.55 + paintBlot * 0.8);
        vec3 fireWay = normalize(uFireAt - vWorld);
        paintGlow += uFireColor * uFire * pow(max(dot(normalize(vec3(fireWay.x, fireWay.y * 0.4 + bounceWay.y * 0.6, fireWay.z)), bounceWay), 0.0), 40.0) * (0.12 + uWet * 0.6) * (1.0 - cover * 0.8);`,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.receiveShadow = true;
    this.scraps = this.makeScraps(quality.scraps, sample);
  }

  /** Loose paper: lies on the drifts, falls like snow, or lifts off when the last volley shakes the street. */
  private makeScraps(count: number, sample: string): THREE.Mesh {
    const geometry = new THREE.InstancedBufferGeometry(), seeds = new Float32Array(count * 4);
    for (let index = 0; index < seeds.length; index += 1) seeds[index] = Math.random();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, -0.6, 0, 1, -0.6, 0, 0.8, 0.6, 0, -0.9, 0.5, 0], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.setAttribute("seed", new THREE.InstancedBufferAttribute(seeds, 4));
    geometry.instanceCount = count;
    const material = new THREE.ShaderMaterial({
      uniforms: { ...SHARED, ...this.uniforms, uCenter: { value: new THREE.Vector3() }, uLift: { value: 0 }, uSnow: { value: 0 }, ...FOG.uniforms() },
      fog: true, side: THREE.DoubleSide,
      vertexShader: `
        ${sample}
        attribute vec4 seed;
        uniform float uTime, uLift, uSnow, uFire;
        uniform vec3 uCenter, uFireAt;
        varying vec3 vColor;
        ${FOG.vertex}
        void main() {
          vec2 box = vec2(30.0, 44.0);
          vec2 place = uCenter.xz + mod(seed.xy * box - uCenter.xz, box) - box * 0.5;
          float ash = ashAt(place), falls = step(seed.w, 0.34);
          float drop = fract(seed.z * 7.0 + uTime * (0.07 + seed.y * 0.06));
          float rest = ash * ${DRIFT.toFixed(2)} + 0.012, high = mix(rest, 11.0 * (1.0 - drop), falls);
          high = mix(high, rest + 0.4 + seed.z * 5.5, uLift);
          float air = clamp(falls + uLift, 0.0, 1.0);
          float turn = seed.x * 6.28 + uTime * (1.4 + seed.z * 2.0) * air * (1.0 - uLift * 0.96);
          place += vec2(sin(uTime * 0.9 + seed.z * 20.0), cos(uTime * 0.7 + seed.x * 20.0)) * 0.5 * falls * (1.0 - uLift);
          float show = mix(smoothstep(0.04, 0.35, ash - seed.z * 0.55), uSnow, falls * (1.0 - uLift));
          show = mix(show, step(0.04, ash), uLift);
          float size = (0.028 + 0.035 * seed.y) * step(0.02, show) * (0.4 + 0.6 * show);
          vec3 flat3 = vec3(position.x, 0.0, position.y) * size;
          float tilt = (seed.w - 0.5) * 0.9 + air * turn;
          flat3 = vec3(flat3.x * cos(turn) - flat3.z * sin(turn), 0.0, flat3.x * sin(turn) + flat3.z * cos(turn));
          flat3 = vec3(flat3.x, flat3.z * sin(tilt), flat3.z * cos(tilt));
          vec3 world = vec3(place.x, high, place.y) + flat3;
          vec4 view = viewMatrix * vec4(world, 1.0);
          gl_Position = projectionMatrix * view;
          vDepth = -view.z;
          float near = exp(-distance(world, uFireAt) * 0.11) * uFire;
          vColor = mix(vec3(0.36, 0.035, 0.022), vec3(0.6, 0.09, 0.05), seed.y) * (0.45 + near * 3.2) * (seed.x > 0.93 ? vec3(1.7, 3.0, 3.4) : vec3(1.0));
        }`,
      fragmentShader: `${FOG.fragment} varying vec3 vColor; void main() { gl_FragColor = vec4(mix(vColor, fogColor, fogShare()), 1.0); }`,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    return mesh;
  }

  /** Lets ash fall on a round spot. Drifts grow deeper at the edges of the road, where nobody walks. */
  add(x: number, z: number, amount: number, radius = 0.7): void {
    this.each(x, z, radius, (index, near) => { this.data[index] = Math.min(1, this.data[index]! + amount * near); });
  }

  /** The chair and its bearers press a track into the ash. */
  press(x: number, z: number, share: number): void {
    this.each(x, z, 0.95, (index, near) => { this.data[index] = this.data[index]! * (1 - near * share); });
  }

  /** Covers a whole stretch at once, for streets that already burned. */
  cover(fromZ: number, toZ: number, amount: number): void {
    const { area } = this;
    for (let row = 0; row < ROWS; row += 1) {
      const z = area.z - area.depth / 2 + ((row + 0.5) / ROWS) * area.depth;
      if (z > Math.max(fromZ, toZ) || z < Math.min(fromZ, toZ)) continue;
      for (let col = 0; col < COLS; col += 1) this.data[row * COLS + col] = Math.max(this.data[row * COLS + col]!, amount * (0.55 + 0.45 * Math.abs(Math.sin(row * 0.31 + col * 0.23))));
    }
    this.dirty = true;
  }

  private each(x: number, z: number, radius: number, change: (index: number, near: number) => void): void {
    const { area } = this, cx = ((x - area.x) / area.width + 0.5) * COLS, cz = ((z - area.z) / area.depth + 0.5) * ROWS;
    const rx = (radius / area.width) * COLS + 0.5, rz = (radius / area.depth) * ROWS + 0.5;
    for (let row = Math.max(0, Math.floor(cz - rz)); row <= Math.min(ROWS - 1, cz + rz); row += 1) for (let col = Math.max(0, Math.floor(cx - rx)); col <= Math.min(COLS - 1, cx + rx); col += 1) {
      const far = Math.hypot((col + 0.5 - cx) / rx, (row + 0.5 - cz) / rz);
      if (far < 1) change(row * COLS + col, 1 - far * far);
    }
    this.dirty = true;
  }

  /** The strongest lights near the player, for the wet floor. */
  mirror(lights: readonly Mirrored[]): void {
    const at = this.uniforms["uMirrorAt"]!.value as THREE.Vector3[], colors = this.uniforms["uMirrorColor"]!.value as THREE.Color[];
    at.forEach((spot, index) => {
      const light = lights[index];
      if (light) { spot.set(light.x, light.y, light.z); colors[index]!.copy(light.color); } else colors[index]!.setRGB(0, 0, 0);
    });
  }

  update(center: THREE.Vector3): void {
    if (this.dirty) { this.map.needsUpdate = true; this.dirty = false; }
    const uniforms = (this.scraps.material as THREE.ShaderMaterial).uniforms;
    uniforms["uCenter"]!.value.copy(center);
    uniforms["uLift"]!.value = this.lift;
    uniforms["uSnow"]!.value = this.snow;
  }
}
