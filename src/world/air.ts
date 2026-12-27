import { BlendFunction, Effect, EffectAttribute } from "postprocessing";
import * as THREE from "three";
import { paperGrain, SHARED } from "./materials";

/** Lights that make the smoke in the air glow: the tower first, then the floodlight, then flying fire. */
export const AIR_LIGHTS = 5;

/** What the air of this moment looks like. The view of the town fills it in, the effect draws it. */
export const AIR = {
  uAirAt: { value: Array.from({ length: AIR_LIGHTS }, () => new THREE.Vector4(0, 0, 0, 1)) },
  uAirColor: { value: Array.from({ length: AIR_LIGHTS }, () => new THREE.Color(0)) },
  /** 0 is a clear night, 1 is the hottest moment of a tower. */
  uAirThick: { value: 0 },
};

/**
 * The last touch of the drawn look: ink lines around everything, and air that glows around every fire. For every pixel the light that a small lamp scatters along
 * the line of sight has an exact answer, so there is no marching: people in front of the fire turn into dark shapes, as on film.
 */
export class LitAir extends Effect {
  constructor(private readonly camera: THREE.PerspectiveCamera) {
    super("LitAir", `
      uniform vec4 uAirAt[${AIR_LIGHTS}]; uniform vec3 uAirColor[${AIR_LIGHTS}]; uniform float uAirThick, uTime, uPen; uniform vec3 uEye; uniform mat4 uBack; uniform sampler2D uGrain;
      float cloud(vec3 p) { return texture2D(uGrain, p.xz * 0.021 + vec2(uTime * 0.006, p.y * 0.03 - uTime * 0.012)).a * 0.62 + texture2D(uGrain, vec2(p.x + p.z * 0.6, p.y * 1.3) * 0.052 - vec2(uTime * 0.013, uTime * 0.02)).a * 0.5; }
      float deep(vec2 at) { return -getViewZ(readDepth(at)); }
      void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
        vec4 far4 = uBack * vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0); vec3 line = far4.xyz / far4.w - uEye; float reach = min(length(line), 110.0); vec3 way = normalize(line);
        // Ink: a dark line where the depth of the picture jumps, thinner with distance.
        float here = -getViewZ(depth), ink = 0.0; vec2 pen = texelSize * uPen;
        if (here < 90.0) { float bend = abs(deep(uv + vec2(pen.x, 0.0)) + deep(uv - vec2(pen.x, 0.0)) - 2.0 * here) + abs(deep(uv + vec2(0.0, pen.y)) + deep(uv - vec2(0.0, pen.y)) - 2.0 * here); ink = smoothstep(0.035, 0.09, bend / here) * smoothstep(90.0, 24.0, here) * 0.8; }
        vec3 color = mix(inputColor.rgb, inputColor.rgb * vec3(0.12, 0.13, 0.26), ink), light = vec3(0.0);
        for (int i = 0; i < ${AIR_LIGHTS}; i++) {
          vec3 from = uEye - uAirAt[i].xyz; float b = dot(way, from), c = dot(from, from) + uAirAt[i].w * uAirAt[i].w, s = 1.0 / sqrt(max(c - b * b, 0.01));
          float glow = s * (atan((reach + b) * s) - atan(b * s)), near = clamp(-b, 0.0, reach);
          vec3 lit = uEye + way * near; float dense = (0.35 + 0.95 * smoothstep(0.35, 0.8, cloud(lit))) * exp(-max(lit.y - 4.0, 0.0) * 0.07);
          light += uAirColor[i] * glow * dense;
        }
        light *= uAirThick; light /= 1.0 + dot(light, vec3(0.3)) * 0.9;
        outputColor = vec4(color + light, inputColor.a);
      }`, {
      blendFunction: BlendFunction.NORMAL, attributes: EffectAttribute.DEPTH,
      uniforms: new Map<string, THREE.Uniform>([
        ...Object.entries(AIR).map(([name, uniform]) => [name, uniform as THREE.Uniform] as const),
        ["uTime", SHARED.uTime as THREE.Uniform], ["uPen", new THREE.Uniform(1.2)], ["uEye", new THREE.Uniform(new THREE.Vector3())], ["uBack", new THREE.Uniform(new THREE.Matrix4())], ["uGrain", new THREE.Uniform(paperGrain())],
      ]),
    });
  }

  override update(): void {
    const { camera, uniforms } = this;
    (uniforms.get("uEye")!.value as THREE.Vector3).setFromMatrixPosition(camera.matrixWorld);
    (uniforms.get("uBack")!.value as THREE.Matrix4).multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
  }
}
