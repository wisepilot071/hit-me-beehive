import * as THREE from "three";
import { COLOR } from "../data/palettes";
import { Folder } from "./folder";
import { FOG, paint, paperGrain, SHARED } from "./materials";

export const FOCI = 6;
const SHELF = { height: 0.36, depth: 0.5, tilt: 0.26 };

/** Values one tower shares between its parts. */
export interface TowerUniforms {
  [name: string]: THREE.IUniform;
  /** World x, world z, reach, power of each glowing spot. */
  uFoci: THREE.IUniform<THREE.Vector4[]>;
  /** Which axes count for the glow: walls glow along z only. */
  uAxis: THREE.IUniform<THREE.Vector2>;
  /** Share of rockets that already flew, and how burnt the wood is. */
  uUsed: THREE.IUniform<number>;
  uBurn: THREE.IUniform<number>;
  /** Red paper wrapping, 0 whole to 1 torn off. */
  uTorn: THREE.IUniform<number>;
  /** The colour of this tower. */
  uTint: THREE.IUniform<THREE.Color>;
}

export const towerUniforms = (): TowerUniforms => ({
  uFoci: { value: Array.from({ length: FOCI }, () => new THREE.Vector4(0, 0, 1, 0)) },
  uAxis: { value: new THREE.Vector2(1, 1) }, uUsed: { value: 0 }, uBurn: { value: 0 }, uTorn: { value: 0 }, uTint: { value: new THREE.Color("#3FA9FF") },
});

const GLOW = `
  uniform vec4 uFoci[${FOCI}]; uniform vec2 uAxis; uniform float uUsed, uBurn; uniform vec3 uTint;
  float warned(vec3 p) {
    float sum = 0.0;
    for (int i = 0; i < ${FOCI}; i++) { vec2 way = (p.xz - uFoci[i].xy) * uAxis; sum += uFoci[i].w * exp(-dot(way, way) / (uFoci[i].z * uFoci[i].z)); }
    return min(sum, 1.4);
  }`;

/** The front of all shelves: a honeycomb of paper tubes, drawn in one go. Empty holes stay when the rockets are gone. */
export function honeycombMaterial(uniforms: TowerUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...SHARED, uGrain: { value: paperGrain() }, ...uniforms, ...FOG.uniforms() }, fog: true, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 cell; varying vec3 vCell, vPlace, vNorm; ${FOG.vertex}
      void main() {
        vCell = cell; vNorm = normalize(mat3(modelMatrix) * normal);
        vec4 world = modelMatrix * vec4(position, 1.0); vPlace = world.xyz;
        vec4 view = viewMatrix * world; vDepth = -view.z; gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `${FOG.fragment}
      uniform float uTime, uFire, uLamps; uniform vec3 uFireAt, uFireColor; uniform sampler2D uGrain; ${GLOW}
      varying vec3 vCell, vPlace, vNorm;
      float lot(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + vCell.z * 3.7) * 43758.5453); }
      void main() {
        vec2 p = vCell.xy / 0.088; p.x += step(1.0, mod(p.y, 2.0)) * 0.5;
        vec2 id = floor(p), q = fract(p) - 0.5;
        float far = length(q), blur = clamp(fwidth(p.y) * 1.3, 0.02, 1.0), seed = lot(id);
        float gone = step(seed, uUsed), glow = warned(vPlace);
        vec3 paper = (seed < 0.74 ? uTint * 0.62 : seed < 0.87 ? vec3(0.34, 0.27, 0.18) : seed < 0.94 ? vec3(0.05, 0.07, 0.17) : vec3(0.36, 0.2, 0.04)) * (0.6 + lot(id + 7.3) * 0.7);
        float tube = 1.0 - smoothstep(0.36, 0.36 + blur, far), rim = tube * smoothstep(0.24 - blur, 0.27, far), core = 1.0 - smoothstep(0.1, 0.1 + blur, far);
        vec3 full = mix(vec3(0.03, 0.01, 0.008), paper * (0.55 + 0.45 * rim), tube) * (1.0 - smoothstep(0.3, 0.0, far) * 0.35) + vec3(0.3, 0.2, 0.11) * core * 0.55 * step(0.25, lot(id + 3.1));
        vec3 empty = vec3(0.028, 0.016, 0.012) + vec3(0.09, 0.05, 0.03) * rim;
        vec3 color = mix(full, empty, gone);
        color = mix(color, mix(paper * 0.26 + vec3(0.03, 0.0, 0.0), vec3(0.035, 0.018, 0.013), gone), smoothstep(0.35, 1.0, blur));
        vec3 toFire = normalize(uFireAt - vPlace);
        float lit = 0.8 + 0.8 * max(dot(vNorm, vec3(0.15, 0.5, 0.85)), 0.0);
        color *= lit * (1.0 - uBurn * 0.55);
        color += color * uFireColor * uFire * (0.6 + max(dot(vNorm, toFire), 0.0)) * 1.3;
        // The glow is the warning: these shelves fire next.
        float flick = 0.75 + 0.25 * sin(uTime * 23.0 + seed * 40.0);
        color += (vec3(2.2, 0.95, 0.24) * core * flick + vec3(0.95, 0.26, 0.05) * tube * 0.55 + vec3(0.5, 0.1, 0.02) * 0.35) * glow * (1.0 - gone * 0.55);
        float ember = step(0.985, seed) * gone * uBurn * (0.5 + 0.5 * sin(uTime * 2.0 + seed * 900.0));
        color += vec3(1.4, 0.35, 0.05) * ember;
        gl_FragColor = vec4(mix(color, fogColor, fogShare()), 1.0);
      }`,
  });
}

/** Red paper that hides the rockets until the silence, then tears off in strips. */
export function wrapMaterial(uniforms: TowerUniforms): THREE.Material {
  return paint(new THREE.MeshLambertMaterial({ color: COLOR.ash, side: THREE.DoubleSide }), {
    key: "wrap", uniforms, vertexHead: "uniform float uTorn;", vertexBody: "transformed.y -= uTorn * uTorn * 2.4 * (0.4 + fract(position.x * 1.7 + position.z)); transformed.z += uTorn * 0.7;",
    fragmentHead: "uniform float uTorn; uniform vec3 uTint;",
    fragmentBody: `
      float strips = texture2D(uGrain, vec2(paintUv.x * 0.35, paintUv.y * 0.06)).g * 0.65 + paintGrain.r * 0.35;
      if (strips < uTorn * 1.12 - 0.04) discard;
      float band = step(0.9, fract(paintUv.y * 0.55)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.36, 0.05), band * 0.7);
      diffuseColor.rgb = uTint * (0.35 + 0.5 * step(0.12, fract(paintUv.y * 0.55 + paintUv.x * 0.2))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.85, 0.35), band * 0.8);
      paintGlow += diffuseColor.rgb * (0.16 + uLamps * 0.2);
      paintGlow += vec3(1.8, 0.6, 0.1) * step(strips, uTorn * 1.12) * step(0.02, uTorn);`,
  });
}

export function frameMaterial(uniforms: TowerUniforms): THREE.Material {
  return paint(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), {
    key: "frame", uniforms, fragmentHead: "uniform float uBurn; uniform vec3 uTint;",
    fragmentBody: "float redness = diffuseColor.r - max(diffuseColor.g, diffuseColor.b); diffuseColor.rgb = mix(diffuseColor.rgb, uTint * (0.12 + diffuseColor.r * 1.1), smoothstep(0.02, 0.12, redness)); float char = smoothstep(1.0 - uBurn * 1.05, 1.15 - uBurn * 0.8, paintBlot * 0.75 + paintGrain.g * 0.35); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.022, 0.017, 0.015), char * step(0.01, uBurn)); paintGlow += diffuseColor.rgb * 0.16;",
  });
}

/** Builds towers out of one piece: a tilted red shelf with a honeycomb of rocket ends. */
export class ShelfStack {
  readonly frame = new Folder();
  private readonly spots: number[] = [];
  private readonly normals: number[] = [];
  private readonly cells: number[] = [];
  private readonly wraps: number[] = [];
  private readonly wrapNormals: number[] = [];
  private count = 0;

  /** x, y, z is the middle of the lower front edge. The front looks along +z before turning by `yaw`. */
  shelf(x: number, y: number, z: number, width: number, yaw = 0, wood = true): void {
    const { height, depth, tilt } = SHELF, seed = this.count++;
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(-tilt, yaw, 0, "YXZ")), at = new THREE.Vector3(x, y, z), normal = new THREE.Vector3(0, 0, 1).applyQuaternion(turn);
    this.quad(this.spots, this.normals, at, turn, width, height, normal, seed);
    if (!wood) return;
    this.frame.at(x, y, z, { yaw, pitch: -tilt }, () => {
      this.frame.box(0, -0.05, -depth / 2 + 0.05, width + 0.06, 0.05, depth, COLOR.ash, { crook: 0.01 });
      this.frame.box(0, -0.055, 0.045, width + 0.08, 0.07, 0.035, "#8E1C14", { crook: 0.008 });
      const sticks = Math.max(1, Math.round(width * 1.6));
      for (let index = 0; index < sticks; index += 1) {
        const across = ((index + 0.5) / sticks - 0.5) * width, high = 0.06 + ((index * 7 + seed * 3) % 5) * 0.06;
        this.frame.box(across, high, 0.07, 0.05, 0.05, 0.16, index % 3 ? "#A8241A" : "#CDBE9C");
      }
    });
  }

  /** A sheet of wrapping paper in front of the shelves. */
  wrap(x: number, y: number, z: number, width: number, height: number, yaw = 0): void {
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), normal = new THREE.Vector3(0, 0, 1).applyQuaternion(turn);
    for (let part = 0; part < 4; part += 1) this.quad(this.wraps, this.wrapNormals, new THREE.Vector3(x, y + (part * height) / 4, z), turn, width, height / 4, normal, 0);
  }

  private quad(spots: number[], normals: number[], at: THREE.Vector3, turn: THREE.Quaternion, width: number, height: number, normal: THREE.Vector3, seed: number): void {
    for (const [a, b] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 0], [0.5, 1], [-0.5, 1]] as const) {
      const corner = new THREE.Vector3(a * width, b * height, 0).applyQuaternion(turn).add(at);
      spots.push(corner.x, corner.y, corner.z);
      normals.push(normal.x, normal.y, normal.z);
      if (spots === this.spots) this.cells.push((a + 0.5) * width, b * height, seed % 61);
    }
  }

  /** Wood, rockets and wrapping as up to three meshes in one group. */
  build(uniforms: TowerUniforms): THREE.Group {
    const group = new THREE.Group();
    if (!this.frame.empty) group.add(this.frame.mesh(frameMaterial(uniforms)));
    if (this.spots.length > 0) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.spots, 3));
      geometry.setAttribute("normal", new THREE.Float32BufferAttribute(this.normals, 3));
      geometry.setAttribute("cell", new THREE.Float32BufferAttribute(this.cells, 3));
      group.add(new THREE.Mesh(geometry, honeycombMaterial(uniforms)));
    }
    if (this.wraps.length > 0) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.wraps, 3));
      geometry.setAttribute("normal", new THREE.Float32BufferAttribute(this.wrapNormals, 3));
      const mesh = new THREE.Mesh(geometry, wrapMaterial(uniforms));
      mesh.name = "wrap";
      group.add(mesh);
    }
    return group;
  }
}
