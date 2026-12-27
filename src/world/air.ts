import { BlendFunction, Effect, EffectAttribute } from "postprocessing";
import * as THREE from "three";
import { paperGrain, SHARED } from "./materials";

/** Lights that make the smoke in the air glow: the tower first, then the floodlight, then flying fire. */
export const AIR_LIGHTS = 5;

/** What the air of this moment looks like. The stage view fills it in, the effect draws it. */
export const AIR = {
  uAirAt: { value: Array.from({ length: AIR_LIGHTS }, () => new THREE.Vector4(0, 0, 0, 1)) },
  uAirColor: { value: Array.from({ length: AIR_LIGHTS }, () => new THREE.Color(0)) },
  /** 0 is a clear night, 1 is the middle of a barrage. */
  uAirThick: { value: 0 },
};

/**
 * Smoke between the eye and the street, lit by the fire inside it. For every pixel the light that a small lamp scatters along
 * the line of sight has an exact answer, so there is no marching: people in front of the fire turn into dark shapes, as on film.
 */
export class LitAir extends Effect {
  constructor(private readonly camera: THREE.PerspectiveCamera) {
    super("LitAir", `
      uniform vec4 uAirAt[${AIR_LIGHTS}]; uniform vec3 uAirColor[${AIR_LIGHTS}]; uniform float uAirThick, uTime; uniform vec3 uEye; uniform mat4 uBack; uniform sampler2D uGrain;
      float cloud(vec3 p) { return texture2D(uGrain, p.xz * 0.021 + vec2(uTime * 0.006, p.y * 0.03 - uTime * 0.012)).a * 0.62 + texture2D(uGrain, vec2(p.x + p.z * 0.6, p.y * 1.3) * 0.052 - vec2(uTime * 0.013, uTime * 0.02)).a * 0.5; }
      void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
        vec4 far4 = uBack * vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0); vec3 line = far4.xyz / far4.w - uEye; float reach = min(length(line), 90.0); vec3 way = normalize(line);
        vec3 light = vec3(0.0);
        for (int i = 0; i < ${AIR_LIGHTS}; i++) {
          vec3 from = uEye - uAirAt[i].xyz; float b = dot(way, from), c = dot(from, from) + uAirAt[i].w * uAirAt[i].w, s = 1.0 / sqrt(max(c - b * b, 0.01));
          float glow = s * (atan((reach + b) * s) - atan(b * s));
          float near = clamp(-b, 0.0, reach);
          // Smoke lies low, so the sky above the roofs stays black. Weak light is a deep orange, strong light nearly white.
          vec3 lit = uEye + way * near; float dense = (0.25 + 1.3 * smoothstep(0.3, 0.85, cloud(lit))) * exp(-max(lit.y - 3.0, 0.0) * 0.09);
          // Only fire turns orange at its edges. The floodlight keeps its own colour.
          vec3 tint = i == 1 ? vec3(0.8, 0.86, 1.0) : vec3(1.0, 0.56, 0.27);
          float strong = glow * dense; light += uAirColor[i] * strong * mix(tint, vec3(1.0), smoothstep(0.1, 1.3, strong));
        }
        float veil = 1.0 - exp(-reach * 0.012 * uAirThick * (0.5 + cloud(uEye + way * min(reach, 14.0))));
        light *= 0.25 + 0.75 * uAirThick; light /= 1.0 + dot(light, vec3(0.3)) * 0.75;
        outputColor = vec4(inputColor.rgb * (1.0 - veil * 0.6) + light, inputColor.a);
      }`, {
      blendFunction: BlendFunction.NORMAL, attributes: EffectAttribute.DEPTH,
      uniforms: new Map<string, THREE.Uniform>([
        ...Object.entries(AIR).map(([name, uniform]) => [name, uniform as THREE.Uniform] as const),
        ["uTime", SHARED.uTime as THREE.Uniform], ["uEye", new THREE.Uniform(new THREE.Vector3())], ["uBack", new THREE.Uniform(new THREE.Matrix4())], ["uGrain", new THREE.Uniform(paperGrain())],
      ]),
    });
  }

  override update(): void {
    const { camera, uniforms } = this;
    (uniforms.get("uEye")!.value as THREE.Vector3).setFromMatrixPosition(camera.matrixWorld);
    (uniforms.get("uBack")!.value as THREE.Matrix4).multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
  }
}
