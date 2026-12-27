import * as THREE from "three";
import { COLOR } from "../data/palettes";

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
  /** Middle of the chair. Streaks between it and the camera fade, so that the player always finds it. */
  uChair: { value: new THREE.Vector3() },
};

/** Paper fibres (red), brush strokes (green) and soft blotches (blue) in one small repeating picture. */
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
  const fine = lattice(128, 1), mid = lattice(48, 2), broad = lattice(9, 3), wide = lattice(5, 4), streak = lattice(64, 5);
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const u = x / size, v = y / size, at = (y * size + x) * 4;
    data[at] = 255 * (fine(u, v) * 0.55 + mid(u, v) * 0.45);
    data[at + 1] = 255 * (streak(u, v * 0.125) * 0.6 + broad(u, v) * 0.4);
    data[at + 2] = 255 * (broad(u, v) * 0.5 + wide(u, v) * 0.5);
    data[at + 3] = 255;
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
  /** Runs after `transformed` is set. */
  vertexBody?: string;
  fragmentHead?: string;
  /** May change `diffuseColor` and `paintGlow` (vec3). Has `vWorld`. */
  fragmentBody?: string;
  /** Strength of the fire's rim light. */
  rim?: number;
  key: string;
}

/**
 * Painted paper: fibre grain, brush strokes, dark feet, and a hot edge wherever the fire stands behind a shape.
 * Works on any lit three.js material.
 */
export function paint<T extends THREE.Material>(material: T, options: PaintOptions): T {
  paperGrain();
  material.userData["uniforms"] = options.uniforms;
  const { uniforms = {}, vertexHead = "", vertexBody = "", fragmentHead = "", fragmentBody = "", rim = 1 } = options;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, SHARED, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nattribute float glow;\nattribute vec3 baked;\nuniform float uTime;\nvarying vec3 vWorld, vBaked;\nvarying float vGlow;\n${vertexHead}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvGlow = glow;\nvBaked = baked;\n${vertexBody}`)
      .replace("#include <project_vertex>", `#include <project_vertex>
        vec4 paintWorld = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          paintWorld = instanceMatrix * paintWorld;
        #endif
        vWorld = (modelMatrix * paintWorld).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform float uTime, uFire, uLamps;
        uniform vec3 uFireAt, uFireColor;
        uniform sampler2D uGrain;
        varying vec3 vWorld, vBaked;
        varying float vGlow;
        ${fragmentHead}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 paintGlow = vec3(0.0);
        vec3 paintSide = abs(normalize(cross(dFdx(vWorld), dFdy(vWorld))));
        vec2 paintUv = paintSide.y > 0.6 ? vWorld.xz : (paintSide.x > paintSide.z ? vWorld.zy : vWorld.xy);
        vec3 paintGrain = texture2D(uGrain, paintUv * 0.43).rgb;
        float paintBlot = texture2D(uGrain, paintUv * 0.09).b;
        diffuseColor.rgb *= 0.72 + paintGrain.r * 0.26 + paintGrain.g * 0.22 + paintBlot * 0.16;
        diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(-0.1, 1.5, vWorld.y));
        ${fragmentBody}`)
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

export const paperMaterial = (): THREE.MeshLambertMaterial => paint(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), { key: "paper" });

/** Fog for shaders written by hand, so that they fade like everything else. */
export const FOG = {
  vertex: "varying float vDepth;",
  fragment: "varying float vDepth;\nuniform vec3 fogColor;\nuniform float fogNear;\nuniform float fogFar;\nfloat fogShare() { return smoothstep(fogNear, fogFar, vDepth); }",
  uniforms: () => ({ fogColor: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 100 } }),
};
