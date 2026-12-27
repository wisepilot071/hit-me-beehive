import * as THREE from "three";
import { paint, SHARED, surface } from "../world/materials";
import { JOINT } from "./human";

const f = (value: number) => value.toFixed(3);

/**
 * Bones without a skeleton: every point knows its bone, and the shader bends hips, knees, shoulders and elbows.
 * `move` is step phase, stride, lean and crouch. `arms` is left and right shoulder, elbow and how far the arms spread.
 */
export const BONES = `
  attribute vec2 aPart;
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

/** Canvas, towel, leather, lacquered shell and dark glass on one body, each with its own shine, dirt and burns. */
export function humanMaterial({ key, head, pose, uniforms = {} }: HumanOptions): THREE.Material {
  const material = paint(surface({}), {
    key: `human-${key}`, rim: 1.15, uniforms,
    vertexHead: `${BONES}\n${head}\nattribute vec3 aCoat, aHelmet, aTowel; attribute vec4 aWear; varying vec3 vCoat, vHelmet, vTowel, vLocal; varying vec4 vWear; varying float vPart;`,
    vertexNormal: `vec3 bent = position; vec4 move = vec4(0.0), arms = vec4(0.0); float lift = 0.0; ${pose} bend(bent, objectNormal, move, arms); bent.y += lift;`,
    vertexBody: "transformed = bent; vCoat = aCoat; vHelmet = aHelmet; vTowel = aTowel; vWear = aWear; vPart = aPart.x; vLocal = position;",
    fragmentHead: "varying vec3 vCoat, vHelmet, vTowel, vLocal; varying vec4 vWear; varying float vPart; float humanRough; float humanFlame;",
    fragmentBody: `
      float seed = vWear.z, angle = atan(vLocal.z, vLocal.x);
      vec2 cloth = vec2(angle * 0.42, vLocal.y) + seed * 3.7;
      float weave = texture2D(uGrain, cloth * 6.0).r, stain = texture2D(uGrain, cloth * 0.9).b * 0.65 + texture2D(uGrain, cloth * 2.6).g * 0.35;
      vec3 dress = vCoat; humanRough = 0.93; humanFlame = 0.0;
      if (vPart > 4.5) { dress = vTowel; dress *= 0.8 + weave * 0.35; }
      else if (vPart > 3.5) { dress = vec3(0.012, 0.012, 0.016); humanRough = 0.05; }
      else if (vPart > 2.5) {
        // Racing helmets: a stripe over the crown, a slash on each side or plain lacquer, all of them scratched and sooty.
        float style = fract(seed * 7.31), slash = vLocal.y - 1.6 - abs(vLocal.z) * 0.55; vec3 trim = mix(vec3(0.72, 0.7, 0.66), mix(vec3(0.5, 0.02, 0.015), vec3(0.6, 0.36, 0.02), step(0.5, fract(seed * 13.7))), step(0.4, fract(seed * 3.9)));
        float mark = style < 0.3 ? smoothstep(0.03, 0.026, abs(vLocal.x)) : style < 0.7 ? smoothstep(0.02, 0.015, abs(slash)) + smoothstep(0.006, 0.003, abs(slash - 0.034)) : 0.0;
        dress = mix(vHelmet, trim, clamp(mark, 0.0, 1.0)); dress = mix(dress, vec3(0.03, 0.025, 0.022), smoothstep(0.55, 0.85, stain) * 0.6);
        humanRough = 0.16 + smoothstep(0.45, 0.75, stain) * 0.4;
      }
      else if (vPart > 1.5) { dress = vec3(0.028, 0.022, 0.018); humanRough = 0.6; }
      else if (vPart > 0.5) { dress = vec3(0.028, 0.034, 0.05) * (0.7 + weave * 0.6); }
      else {
        // Nobody's coat is clean: ash and soot from other years, then the holes and burns of this night.
        dress *= 0.72 + weave * 0.4;
        float worn = vWear.x, soot = smoothstep(0.7 - worn * 0.1, 0.84 - worn * 0.08, stain);
        dress = mix(dress, vec3(0.03, 0.024, 0.02), soot * (0.55 + worn * 0.15));
        // Rockets burn ragged holes with a brown rim. On the worst coats the rim still glows.
        float ragged = texture2D(uGrain, cloth * 1.55 + 0.37).a * 0.8 + weave * 0.2, open3 = mix(1.02, 0.6, clamp((worn - 0.5) / 2.5, 0.0, 1.0));
        dress = mix(dress, vec3(0.11, 0.055, 0.025), smoothstep(open3 - 0.13, open3 - 0.02, ragged) * step(0.5, worn));
        dress = mix(dress, vec3(0.006, 0.005, 0.005), smoothstep(open3 - 0.02, open3 + 0.02, ragged) * step(0.5, worn));
        float ember = smoothstep(0.022, 0.0, abs(ragged - open3 + 0.008)) * smoothstep(0.55, 0.7, texture2D(uGrain, cloth * 0.8 + uTime * 0.02).a);
        paintGlow += vec3(1.7, 0.36, 0.04) * ember * smoothstep(1.4, 2.4, worn);
        // Burning cloth: the edge of the fire creeps upwards, and below it everything is black.
        float line = vWear.y * 1.25 + 0.42 + (stain - 0.5) * 0.7 + sin(uTime * 2.0 + angle * 3.0) * 0.04, burning = smoothstep(line, line - 0.14, vLocal.y) * step(0.02, vWear.y);
        dress = mix(dress, vec3(0.012, 0.009, 0.007), burning * 0.92);
        float front = smoothstep(line + 0.05, line, vLocal.y) * smoothstep(line - 0.16, line - 0.02, vLocal.y) * step(0.02, vWear.y);
        paintGlow += vec3(2.6, 0.8, 0.12) * front * (0.6 + 0.6 * texture2D(uGrain, vec2(angle, vLocal.y * 2.0 - uTime * 1.6)).r);
        paintGlow += vec3(1.5, 0.3, 0.03) * burning * smoothstep(0.62, 0.78, texture2D(uGrain, cloth * 3.0 + vec2(0.0, -uTime * 0.05)).r) * 0.8;
      }
      diffuseColor.rgb = dress;`,
    surface: `
      roughnessFactor = humanRough;`,
    normals: `
      // Folds and weave: the cloth catches light in small waves.
      if (vPart < 0.5 || vPart > 4.5) {
        float bumpA = texture2D(uGrain, vec2(atan(vLocal.z, vLocal.x) * 0.42, vLocal.y) * 1.6 + vWear.z).b * 0.03 + texture2D(uGrain, vec2(atan(vLocal.z, vLocal.x) * 0.42, vLocal.y) * 9.0).r * 0.0018;
        vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1);
        vec3 grad = sign(det) * (dFdx(bumpA) * r1 + dFdy(bumpA) * r2);
        normal = normalize(abs(det) * normal - grad);
      }
      if (vPart > 2.5 && vPart < 4.5) {
        // Dark glass and lacquer mirror the night: the fire, a row of lamps on each side, a dim sky.
        vec3 out3 = inverseTransformDirection(normal, viewMatrix), eye3 = normalize(vWorld - cameraPosition), way3 = reflect(eye3, out3); float glassy = vPart > 3.5 ? 1.0 : 0.35;
        float edge3 = 0.25 + 0.75 * pow(1.0 - abs(dot(out3, eye3)), 3.0);
        vec3 seen = uFireColor * uFire * (pow(max(dot(way3, normalize(uFireAt - vWorld)), 0.0), 14.0) * 2.6 + pow(max(dot(way3, normalize(uFireAt - vWorld)), 0.0), 90.0) * 7.0);
        for (float lampSide = -1.0; lampSide < 2.0; lampSide += 2.0) seen += vec3(1.0, 0.6, 0.2) * uLamps * (pow(max(dot(way3, normalize(vec3(lampSide * 0.85, 0.5, 0.25))), 0.0), 60.0) + pow(max(dot(way3, normalize(vec3(lampSide * 0.6, 0.4, -0.8))), 0.0), 120.0)) * 2.2;
        seen += vec3(0.04, 0.055, 0.1) * smoothstep(-0.1, 0.9, way3.y);
        paintGlow += seen * edge3 * glassy;
      }`,
  });
  return material;
}

/** Shadows need the same bones. */
export function humanDepth({ key, head, pose, uniforms = {} }: HumanOptions): THREE.MeshDepthMaterial {
  const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, SHARED, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nuniform float uTime;\n${BONES}\n${head}`)
      .replace("#include <begin_vertex>", `vec3 bent = position, objectNormal = vec3(0.0, 1.0, 0.0); vec4 move = vec4(0.0), arms = vec4(0.0); float lift = 0.0; ${pose} bend(bent, objectNormal, move, arms); bent.y += lift; vec3 transformed = bent;`);
  };
  material.customProgramCacheKey = () => `human-depth-${key}`;
  return material;
}
