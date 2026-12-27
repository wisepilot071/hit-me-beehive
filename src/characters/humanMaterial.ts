import * as THREE from "three";
import { drawn } from "../world/look";
import { SHARED } from "../world/materials";
import { JOINT } from "./human";

const f = (value: number) => value.toFixed(3);

/**
 * Bones without a skeleton: every point knows its bone, and the shader bends hips, knees, shoulders and elbows.
 * `move` is step phase, stride, lean and crouch. `arms` is left and right shoulder, elbow and how far the arms spread.
 */
export const BONES = `
  attribute vec2 aPart; uniform float uMight, uArmour;
  /** Broad shoulders and strong arms. Without armour the plates sink into the coat. */
  void grow(inout vec3 p) {
    float bone = aPart.y, side = sign(p.x);
    if (aPart.x > 5.5 && aPart.x < 6.5) p = mix(vec3(p.x * 0.5, p.y - 0.04, p.z * 0.35), p, uArmour);
    if (bone > 4.5 && bone < 8.5) { p.x = side * (${f(JOINT.shoulder[0])} * (1.0 + 0.3 * uMight) + (abs(p.x) - ${f(JOINT.shoulder[0])}) * (1.0 + 0.6 * uMight)); p.z *= 1.0 + 0.6 * uMight; }
    else if (bone > 0.5 && bone < 4.5) { p.x *= 1.0 + 0.14 * uMight; p.z *= 1.0 + 0.3 * uMight; }
    else if (bone < 0.5) { float up = smoothstep(0.92, 1.32, p.y); p.x *= 1.0 + 0.36 * uMight * up; p.z *= 1.0 + 0.26 * uMight * up; }
  }
  void turnX(inout vec3 p, inout vec3 n, vec2 pivot, float angle) { float c = cos(angle), s = sin(angle); p.yz -= pivot; p.yz = vec2(p.y * c - p.z * s, p.y * s + p.z * c) + pivot; n.yz = vec2(n.y * c - n.z * s, n.y * s + n.z * c); }
  void turnZ(inout vec3 p, inout vec3 n, vec2 pivot, float angle) { float c = cos(angle), s = sin(angle); p.xy -= pivot; p.xy = vec2(p.x * c - p.y * s, p.x * s + p.y * c) + pivot; n.xy = vec2(n.x * c - n.y * s, n.x * s + n.y * c); }
  void bend(inout vec3 p, inout vec3 n, vec4 move, vec4 arms) {
    float bone = aPart.y, pace = move.x, stride = move.y, sit = move.w;
    float left = sin(pace) * stride, right = -left, drop = sit * 0.34;
    if (bone > 0.5 && bone < 4.5) {
      float isLeft = 1.0 - floor((bone - 0.5) / 2.0), swing = mix(right, left, isLeft), phase = mix(pace + 3.14159, pace, isLeft);
      // The knee folds while the leg comes forward and is nearly straight when the foot lands.
      float knee = 0.12 + max(0.0, cos(phase + 0.35)) * 1.35 * stride + sit * 1.5;
      if (mod(bone + 0.5, 2.0) < 1.0) turnX(p, n, vec2(${f(JOINT.knee)}, 0.0), -knee);
      turnX(p, n, vec2(${f(JOINT.hip[1])}, 0.0), swing * 0.92 + sit * 0.85 + stride * 0.12);
    } else {
      if (bone > 4.5 && bone < 8.5) {
        float isLeft = 1.0 - floor((bone - 4.5) / 2.0), side = isLeft * -2.0 + 1.0, raise = mix(arms.y, arms.x, isLeft);
        if (mod(bone, 2.0) < 0.5) turnX(p, n, vec2(${f(JOINT.elbow)}, 0.0), arms.z);
        turnZ(p, n, vec2(side * ${f(JOINT.shoulder[0])}, ${f(JOINT.shoulder[1])}), side * arms.w);
        turnX(p, n, vec2(${f(JOINT.shoulder[1])}, 0.0), raise);
      }
      // The hem of the coat follows the knees and flaps behind.
      if (bone < 0.5 && p.y < ${f(JOINT.hip[1])}) { float low = (${f(JOINT.hip[1])} - p.y) / 0.42, part = smoothstep(-0.22, 0.22, p.x); p.z -= low * mix(left, right, part) * 0.2 * (p.z < 0.0 ? 1.0 : 0.55) - low * stride * 0.07; p.x *= 1.0 + low * abs(left) * 0.12; }
      if (bone > 8.5) turnX(p, n, vec2(${f(JOINT.neck)}, 0.0), move.z * 0.55);
      turnX(p, n, vec2(${f(JOINT.hip[1])}, 0.0), -move.z - sit * 0.5);
      turnZ(p, n, vec2(0.0, ${f(JOINT.hip[1])}), left * 0.05);
    }
    p.y += abs(cos(pace)) * 0.05 * stride - drop - 0.03 * stride;
  }`;

export interface HumanOptions {
  key: string;
  /** Attributes and uniforms, then code that sets `move` and `arms` (vec4) and may change `lift` (float). */
  head: string;
  pose: string;
  uniforms?: Record<string, THREE.IUniform>;
}

/** Marks that only the player and the devils carry: their colour, how strongly they burn, how far the horns have grown, muscles and armour. */
export const noMarks = (): Record<string, THREE.IUniform> => ({ uMark: { value: new THREE.Color("#3FA9FF") }, uMarks: { value: 0 }, uHorns: { value: 0 }, uMight: { value: 0 }, uArmour: { value: 1 } });

/** Cloth, plates, lacquer and dark glass in clear drawn colours, with real burns on top. */
export function humanMaterial({ key, head, pose, uniforms = {} }: HumanOptions): THREE.Material {
  return drawn({
    key: `human-${key}`, rim: 1, uniforms: { ...noMarks(), ...uniforms },
    vertexHead: `${BONES}\n${head}\nattribute vec3 aCoat, aHelmet, aTowel; attribute vec4 aWear; uniform float uHorns; varying vec3 vCoat, vHelmet, vTowel, vLocal; varying vec4 vWear; varying float vPart;`,
    vertexNormal: `vec3 bent = position; if (aPart.x > 6.5 && aPart.x < 7.5) bent = mix(vec3(0.0, 1.66, 0.0), bent, uHorns); vec4 move = vec4(0.0), arms = vec4(0.0); float lift = 0.0; ${pose} grow(bent); bend(bent, objectNormal, move, arms); bent.y += lift;`,
    vertexBody: "transformed = bent; vCoat = aCoat; vHelmet = aHelmet; vTowel = aTowel; vWear = aWear; vPart = aPart.x; vLocal = position;",
    fragmentHead: "varying vec3 vCoat, vHelmet, vTowel, vLocal; varying vec4 vWear; varying float vPart; uniform vec3 uMark; uniform float uMarks, uHorns;",
    fragmentBody: `
      float seed = vWear.z, angle = atan(vLocal.z, vLocal.x);
      vec2 cloth = vec2(angle * 0.42, vLocal.y) + seed * 3.7;
      float stain = texture2D(uGrain, cloth * 0.9).b * 0.65 + texture2D(uGrain, cloth * 2.6).g * 0.35;
      // Bright cracks that run over cloth and plates while a power burns.
      float vein = abs(texture2D(uGrain, vLocal.xy * vec2(1.5, 0.8) + vec2(vLocal.z * 0.9, seed)).a - 0.5), crack = smoothstep(0.05, 0.012, vein) * smoothstep(0.36, 0.62, texture2D(uGrain, vLocal.yz * 0.7 + 0.3).a + 0.08);
      vec3 dress = vCoat;
      if (vPart > 7.5) { dress = vec3(1.0, 0.68, 0.12); paintGlow += dress * 0.12; }
      else if (vPart > 6.5) { dress = vec3(0.05, 0.045, 0.08); paintGlow += uMark * smoothstep(0.3, 0.0, abs(fract(vLocal.y * 26.0) - 0.5)) * 0.35; }
      else if (vPart > 5.5) { dress = vHelmet; }
      else if (vPart > 4.5) { dress = vTowel * (0.92 + 0.08 * step(0.5, stain)); }
      else if (vPart > 3.5) {
        dress = vec3(0.02, 0.03, 0.07);
        // Two slanted eyes in the glass.
        float side = abs(vLocal.x), eye = smoothstep(0.011, 0.004, abs(vLocal.y - 1.652 - (side - 0.05) * 0.42)) * smoothstep(0.1, 0.085, side) * smoothstep(0.018, 0.03, side) * step(vLocal.z, 0.0);
        paintGlow += uMark * eye * uMarks * 3.0;
      }
      else if (vPart > 2.5) {
        // A stripe over the crown, a slash on each side or plain lacquer.
        float style = fract(seed * 7.31), slash = vLocal.y - 1.6 - abs(vLocal.z) * 0.55; vec3 trim = mix(vec3(0.95), vTowel, 0.75);
        float mark = style < 0.4 ? smoothstep(0.03, 0.026, abs(vLocal.x)) : style < 0.8 ? smoothstep(0.02, 0.016, abs(slash)) : 0.0;
        dress = mix(vHelmet, trim, clamp(mark, 0.0, 1.0));
      }
      else if (vPart > 1.5) { dress = vec3(0.09, 0.08, 0.12); }
      else if (vPart > 0.5) { dress = vec3(0.09, 0.12, 0.22); }
      if (vPart < 0.5 || (vPart > 4.5 && vPart < 5.5)) {
        float worn = vWear.x, soot = smoothstep(0.74 - worn * 0.1, 0.8 - worn * 0.08, stain);
        dress = mix(dress, dress * 0.34, soot * (0.25 + worn * 0.2));
        // Rockets burn ragged holes with a brown rim. On the worst coats the rim still glows.
        float ragged = texture2D(uGrain, cloth * 1.55 + 0.37).a * 0.9 + stain * 0.1, open3 = mix(1.02, 0.6, clamp((worn - 0.4) / 2.6, 0.0, 1.0));
        dress = mix(dress, vec3(0.24, 0.12, 0.05), smoothstep(open3 - 0.09, open3 - 0.05, ragged) * step(0.4, worn));
        dress = mix(dress, vec3(0.02, 0.018, 0.03), smoothstep(open3 - 0.01, open3 + 0.01, ragged) * step(0.4, worn));
        paintGlow += vec3(1.9, 0.5, 0.06) * smoothstep(0.022, 0.0, abs(ragged - open3 + 0.008)) * smoothstep(1.0, 2.0, worn);
        // Burning cloth: the edge of the fire creeps upwards, and below it everything is black.
        float line = vWear.y * 0.95 + 0.5 + (stain - 0.5) * 0.7 + sin(uTime * 2.0 + angle * 3.0) * 0.04, front = smoothstep(line + 0.05, line, vLocal.y) * smoothstep(line - 0.15, line - 0.02, vLocal.y) * step(0.03, vWear.y);
        dress = mix(dress, vec3(0.03, 0.02, 0.02), smoothstep(line, line - 0.14, vLocal.y) * step(0.03, vWear.y) * 0.85);
        paintGlow += vec3(2.4, 0.85, 0.12) * front;
      }
      // The devil power turns everything black before the cracks open.
      dress = mix(dress, dress * vec3(0.1, 0.07, 0.14) + vec3(0.012, 0.008, 0.025), uHorns * 0.94);
      if (vPart < 0.5 || vPart > 5.5) { dress = mix(dress, vec3(0.02, 0.015, 0.04), crack * uMarks); paintGlow += uMark * crack * uMarks * (1.7 + 0.5 * sin(uTime * 7.0 + vLocal.y * 9.0)); }
      diffuseColor.rgb = dress;`,
    normals: `
      vec3 out3 = inverseTransformDirection(normal, viewMatrix), eye3 = normalize(vWorld - cameraPosition), way3 = reflect(eye3, out3);
      if (vPart > 2.5 && vPart < 4.5 || vPart > 5.5 && vPart < 6.5) {
        // Lacquer, steel and glass: one hard highlight from the sky, one from the fire.
        float hard = vPart < 3.5 ? 0.5 : vPart < 4.5 ? 0.85 : 0.42;
        paintGlow += vec3(0.75, 0.85, 1.0) * step(0.93, dot(way3, normalize(vec3(-0.35, 0.8, 0.45)))) * hard;
        paintGlow += uFireColor * uFire * smoothstep(0.8, 0.86, dot(way3, normalize(uFireAt - vWorld))) * hard * 1.3;
        paintGlow += vec3(0.1, 0.16, 0.34) * smoothstep(-0.1, 0.2, way3.y) * hard * 0.5;
      }
      // A clean bright edge, as animators paint it.
      paintGlow += diffuseColor.rgb * vec3(0.7, 0.85, 1.25) * step(0.72, 1.0 - abs(dot(out3, eye3))) * smoothstep(-0.2, 0.5, out3.y) * 0.55 + uMark * uMarks * step(0.66, 1.0 - abs(dot(out3, eye3))) * 0.5;`,
  }, false);
}

/** Shadows need the same bones. */
export function humanDepth({ key, head, pose, uniforms = {} }: HumanOptions): THREE.MeshDepthMaterial {
  const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, SHARED, noMarks(), uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nuniform float uTime, uHorns;\n${BONES}\n${head}`)
      .replace("#include <begin_vertex>", `vec3 bent = position, objectNormal = vec3(0.0, 1.0, 0.0); if (aPart.x > 6.5 && aPart.x < 7.5) bent = mix(vec3(0.0, 1.66, 0.0), bent, uHorns); vec4 move = vec4(0.0), arms = vec4(0.0); float lift = 0.0; ${pose} grow(bent); bend(bent, objectNormal, move, arms); bent.y += lift; vec3 transformed = bent;`);
  };
  material.customProgramCacheKey = () => `human-depth-${key}`;
  return material;
}
