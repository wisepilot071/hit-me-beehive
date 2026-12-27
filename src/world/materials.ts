import * as THREE from "three";
import { COLOR } from "../data/palettes";

/** How many burnt places the street remembers. */
export const SCORCHES = 10;

/** Values that every surface shares: one clock, one fire, one set of lamps. */
export const SHARED = {
  uTime: { value: 0 },
  /** Rocket fire, 0 to 1, already eased by the flash guard. */
  uFire: { value: 0 },
  uFireAt: { value: new THREE.Vector3(0, 3, -10) },
  uFireColor: { value: new THREE.Color(COLOR.tracer) },
  uHaze: { value: new THREE.Color("#B4471A") },
  /** Power of lanterns and stall lights. Falls to 0 when every light fails. */
  uLamps: { value: 1 },
  uGrain: { value: null as THREE.Texture | null },
  /** Middle of the player. Streaks between it and the camera fade, so that they are always easy to find. */
  uHero: { value: new THREE.Vector3() },
  /** Burnt places: middle and reach, and when they caught fire. */
  uScorch: { value: Array.from({ length: SCORCHES }, () => new THREE.Vector4(0, -99, 0, 0)) },
  uScorchAt: { value: new Array<number>(SCORCHES).fill(0) },
};

/** Weak devices shade every surface in the simple way. Set before the town is built. */
export const FINISH = { fine: true };
export const surface = (options: THREE.MeshLambertMaterialParameters): THREE.Material => (FINISH.fine ? new THREE.MeshStandardMaterial({ ...options, roughness: 0.88, metalness: 0 }) : new THREE.MeshLambertMaterial(options));

/** Fibres (red), streaks (green), soft blotches (blue) and billowing cloud (alpha) in one small repeating picture. */
export function paperGrain(): THREE.Texture {
  if (SHARED.uGrain.value) return SHARED.uGrain.value;
  const size = 256, data = new Uint8Array(size * size * 4);
  const lattice = (cells: number, seed: number) => {
    const values = Array.from({ length: cells * cells }, (_, index) => { const v = Math.sin(index * 12.9898 + seed * 78.233) * 43758.5453; return v - Math.floor(v); });
    return (u: number, v: number) => {
      const x = u * cells, y = v * cells, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const at = (i: number, j: number) => values[((j % cells) + cells) % cells * cells + (((i % cells) + cells) % cells)]!;
      return (at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx) * (1 - sy) + (at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx) * sy;
    };
  };
  const fine = lattice(128, 1), mid = lattice(48, 2), broad = lattice(9, 3), wide = lattice(5, 4), streak = lattice(64, 5), clouds = [4, 8, 16, 32, 64].map((cells, index) => lattice(cells, 6 + index));
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const u = x / size, v = y / size, at = (y * size + x) * 4;
    data[at] = 255 * (fine(u, v) * 0.55 + mid(u, v) * 0.45);
    data[at + 1] = 255 * (streak(u, v * 0.125) * 0.6 + broad(u, v) * 0.4);
    data[at + 2] = 255 * (broad(u, v) * 0.5 + wide(u, v) * 0.5);
    data[at + 3] = 255 * Math.min(1, Math.max(0, (clouds.reduce((sum, layer, index) => sum + layer(u, v) * 0.5 ** (index + 1), 0) - 0.22) * 1.9));
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  SHARED.uGrain.value = texture;
  return texture;
}

export interface PaintOptions {
  /** Extra uniforms and code for one kind of surface. */
  uniforms?: Record<string, THREE.IUniform>;
  vertexHead?: string;
  /** Runs while `objectNormal` is set, before the normal is turned into view space. */
  vertexNormal?: string;
  /** Runs after `transformed` is set. */
  vertexBody?: string;
  fragmentHead?: string;
  /** May change `diffuseColor` and `paintGlow` (vec3). Has `vWorld`. */
  fragmentBody?: string;
  /** Standard materials only: may change `roughnessFactor`, and then `normal`. */
  surface?: string;
  normals?: string;
  /** Strength of the fire's rim light. */
  rim?: number;
  /** Shows burnt places. */
  scorch?: boolean;
  /** Drawn look: no grain, no dark feet, clear colours. */
  clean?: boolean;
  key: string;
}

/** Soot around burnt places, with embers that glow for a while. */
const SCORCH = `
  for (int i = 0; i < ${SCORCHES}; i++) {
    vec4 burnt = uScorch[i]; vec3 off = vWorld - burnt.xyz; off.y *= 0.72;
    float far = length(off) / max(burnt.w, 0.01) + (paintGrain.r - 0.5) * 0.7 + (paintBlot - 0.5) * 0.8, soot = 1.0 - smoothstep(0.55, 1.25, far), age = uTime - uScorchAt[i];
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.008, 0.006, 0.005), soot * 0.9);
    paintGlow += vec3(1.9, 0.42, 0.05) * smoothstep(0.62, 0.8, paintGrain.g * 0.5 + paintGrain.r * 0.5) * soot * smoothstep(16.0, 1.0, age) * (0.6 + 0.4 * sin(uTime * 4.0 + vWorld.x * 9.0));
  }`;

/**
 * Dirt and grain on every surface, dark feet, baked lamp light, and a hot edge wherever the fire stands behind a shape.
 * Works on any lit three.js material.
 */
export function paint<T extends THREE.Material>(material: T, options: PaintOptions): T {
  paperGrain();
  material.userData["uniforms"] = options.uniforms;
  const { uniforms = {}, vertexHead = "", vertexNormal = "", vertexBody = "", fragmentHead = "", fragmentBody = "", surface: finish = "", normals = "", rim = 1, scorch = false, clean = false } = options;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, SHARED, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nattribute float glow;\nattribute vec3 baked;\nuniform float uTime;\nvarying vec3 vWorld, vBaked;\nvarying float vGlow;\n${vertexHead}`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n${vertexNormal}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvGlow = glow;\nvBaked = baked;\n${vertexBody}`)
      .replace("#include <project_vertex>", `#include <project_vertex>
        vec4 paintWorld = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          paintWorld = instanceMatrix * paintWorld;
        #endif
        vWorld = (modelMatrix * paintWorld).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform float uTime, uFire, uLamps, uScorchAt[${SCORCHES}];
        uniform vec4 uScorch[${SCORCHES}];
        uniform vec3 uFireAt, uFireColor;
        uniform sampler2D uGrain;
        varying vec3 vWorld, vBaked;
        varying float vGlow;
        /** Tilts a normal by the slope of a height given in metres. */
        vec3 roughen(vec3 n, float high) {
          vec3 px = dFdx(vWorld), py = dFdy(vWorld), up = normalize(cross(px, py)), r1 = cross(py, up), r2 = cross(up, px); float det = dot(px, r1);
          // Far away the bumps are smaller than a pixel and would only sparkle.
          high *= clamp(0.006 / max(length(px), length(py)), 0.0, 1.0);
          vec3 slope = (dFdx(high) * r1 + dFdy(high) * r2) / (abs(det) < 1e-9 ? 1e-9 : det);
          return normalize(n - (viewMatrix * vec4(clamp(slope, -0.45, 0.45), 0.0)).xyz);
        }
        ${fragmentHead}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 paintGlow = vec3(0.0);
        vec3 paintSide = abs(normalize(cross(dFdx(vWorld), dFdy(vWorld))));
        vec2 paintUv = paintSide.y > 0.6 ? vWorld.xz : (paintSide.x > paintSide.z ? vWorld.zy : vWorld.xy);
        vec3 paintGrain = texture2D(uGrain, paintUv * 0.43).rgb;
        float paintBlot = texture2D(uGrain, paintUv * 0.09).b;
        ${clean ? "diffuseColor.rgb *= 0.94 + paintBlot * 0.12;" : `diffuseColor.rgb *= 0.72 + paintGrain.r * 0.26 + paintGrain.g * 0.22 + paintBlot * 0.16;
        diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(-0.1, 1.5, vWorld.y));`}
        ${fragmentBody}
        ${scorch ? SCORCH : ""}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${finish}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${normals}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        vec3 paintView = normalize(cameraPosition - vWorld);
        vec3 paintNormal = inverseTransformDirection(normal, viewMatrix);
        vec3 paintFire = normalize(uFireAt - vWorld);
        float paintEdge = pow(1.0 - clamp(abs(dot(paintNormal, paintView)), 0.0, 1.0), 2.6);
        float paintBehind = smoothstep(-0.5, 0.9, dot(paintFire, -paintView));
        totalEmissiveRadiance += uFireColor * paintEdge * paintBehind * uFire * ${rim.toFixed(2)};
        totalEmissiveRadiance += diffuseColor.rgb * (vGlow + vBaked) * uLamps + paintGlow;`);
  };
  material.customProgramCacheKey = () => `paint-${options.key}`;
  return material;
}

/**
 * Everything that is built: plaster with rain stains and small tiles, metal shutters, wood. `stuff` 1 is a house wall, 2 is sheet metal, 3 is glass.
 */
export const paperMaterial = (): THREE.Material => paint(surface({ vertexColors: true, flatShading: true }), {
  key: "built", scorch: true, vertexHead: "attribute float stuff; varying float vStuff;", vertexBody: "vStuff = stuff;", fragmentHead: "varying float vStuff; float builtRough; float builtBump;",
  fragmentBody: `
    builtRough = 0.9 - paintGrain.g * 0.16; builtBump = paintGrain.r * 0.0022;
    if (vStuff > 2.5) { diffuseColor.rgb *= 0.5; builtRough = 0.12; builtBump = paintBlot * 0.01; }
    else if (vStuff > 1.5) { float ridge = sin(vWorld.y * 62.0); builtBump = ridge * 0.0035; builtRough = 0.42 + paintGrain.r * 0.3; diffuseColor.rgb *= 0.8 + ridge * 0.14; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.11, 0.045, 0.02), smoothstep(0.62, 0.8, paintBlot * 0.6 + paintGrain.b * 0.5) * 0.7); }
    else if (vStuff > 0.5 && paintSide.y < 0.5) {
      // Small glazed tiles with dark joints, and streaks where the rain runs down.
      vec2 tile = paintUv * vec2(8.0, 16.0), inside = abs(fract(tile) - 0.5); float fade = smoothstep(0.9, 0.2, max(fwidth(tile.x), fwidth(tile.y)));
      float joint = smoothstep(0.4, 0.47, max(inside.x * 0.985, inside.y * 0.96)); float tone = fract(sin(dot(floor(tile), vec2(12.98, 78.23))) * 43758.5);
      diffuseColor.rgb *= mix(1.0, (0.86 + tone * 0.28) * (1.0 - joint * 0.45), fade); builtBump -= joint * 0.0025 * fade; builtRough = mix(builtRough, 0.55 + tone * 0.2 + joint * 0.25, fade);
      float drip = texture2D(uGrain, vec2(paintUv.x * 0.55, paintUv.y * 0.035)).a, damp = texture2D(uGrain, paintUv * 0.11).a;
      diffuseColor.rgb *= 1.0 - smoothstep(0.42, 0.75, drip) * 0.5 - smoothstep(0.5, 0.8, damp) * 0.25;
    }`,
  surface: "roughnessFactor = builtRough;",
  normals: `normal = roughen(normal, builtBump);
    if (vStuff > 2.5) { vec3 seen = reflect(normalize(vWorld - cameraPosition), inverseTransformDirection(normal, viewMatrix)); paintGlow += uFireColor * uFire * (pow(max(dot(seen, normalize(uFireAt - vWorld)), 0.0), 9.0) * 1.5 + 0.05) + vec3(0.012, 0.016, 0.028); }`,
});

/** Fog for shaders written by hand, so that they fade like everything else. */
export const FOG = {
  vertex: "varying float vDepth;",
  fragment: "varying float vDepth;\nuniform vec3 fogColor;\nuniform float fogNear;\nuniform float fogFar;\nfloat fogShare() { return smoothstep(fogNear, fogFar, vDepth); }",
  uniforms: () => ({ fogColor: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 100 } }),
};
