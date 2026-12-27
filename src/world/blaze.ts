import * as THREE from "three";
import { FOG, paperGrain, SHARED } from "./materials";

const MOST = 150;

/** Every flame of the night, from a singed sleeve to a burning awning. One draw call; the list is written new for each picture. */
export class Blaze {
  readonly mesh: THREE.Mesh;
  private readonly at: THREE.InstancedBufferAttribute;
  private readonly look: THREE.InstancedBufferAttribute;
  private readonly geometry = new THREE.InstancedBufferGeometry();
  private count = 0;

  constructor() {
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
    this.geometry.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
    this.geometry.setIndex([0, 1, 2, 0, 2, 3]);
    this.geometry.setAttribute("aAt", this.at);
    this.geometry.setAttribute("aLook", this.look);
    this.mesh = new THREE.Mesh(this.geometry, new THREE.ShaderMaterial({
      uniforms: { uTime: SHARED.uTime, uGrain: { value: paperGrain() }, ...FOG.uniforms() }, fog: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      // Flames stand upright and turn to the camera. When their owner runs, the tips stay behind.
      vertexShader: `attribute vec4 aAt, aLook; varying vec2 vAt; varying vec3 vLook; ${FOG.vertex}
        void main() {
          vec3 toEye = cameraPosition - aAt.xyz; vec3 side = normalize(vec3(toEye.z, 0.0, -toEye.x));
          vec3 place = aAt.xyz + side * position.x * aAt.w + vec3(aLook.z, 0.0, aLook.w) * position.y * position.y;
          place.y += position.y * aLook.x; place += normalize(toEye) * 0.3;
          vAt = vec2(position.x * 2.0, position.y); vLook = vec3(fract(aLook.y), floor(aLook.y) / 100.0, aLook.x / aAt.w);
          vec4 view = viewMatrix * vec4(place, 1.0); vDepth = -view.z; gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `${FOG.fragment} varying vec2 vAt; varying vec3 vLook; uniform float uTime; uniform sampler2D uGrain;
        void main() {
          float seed = vLook.x * 9.0, power = vLook.y, up = vAt.y, rise = uTime * 0.62;
          vec2 bend = vec2(texture2D(uGrain, vec2(vAt.x * 0.11 + seed, up * 0.16 * vLook.z - rise * 0.55)).a, texture2D(uGrain, vec2(vAt.x * 0.23 - seed, up * 0.3 * vLook.z - rise)).a) - 0.5;
          float x = vAt.x + bend.x * up * 1.7 + bend.y * 0.45 * up;
          float lick = texture2D(uGrain, vec2(x * 0.26 + seed * 1.7, up * 0.24 * vLook.z - rise * 1.15)).a, wisp = texture2D(uGrain, vec2(x * 0.7 - seed, up * 0.6 * vLook.z - rise * 2.1)).a;
          // A flame is round at the foot, widest a little above it, and torn at the tip.
          float wide = sqrt(smoothstep(0.0, 0.24, up)) * pow(1.0 - up, 0.8);
          float shape = wide * 0.86 - abs(x) + (lick - 0.5) * (0.35 + up * 1.3) + (wisp - 0.5) * 0.35;
          float body = smoothstep(0.0, 0.34, shape) * smoothstep(1.0, 0.75, up) * smoothstep(1.0, 0.75, abs(vAt.x)) * smoothstep(0.0, 0.07, up);
          vec3 color = mix(vec3(0.75, 0.085, 0.006), vec3(1.45, 0.4, 0.04), smoothstep(0.08, 0.45, shape)); color = mix(color, vec3(1.9, 1.02, 0.28), smoothstep(0.42, 0.85, shape) * (1.0 - up * 0.8));
          gl_FragColor = vec4(color * body * power * (1.0 - fogShare() * 0.7), 1.0);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  begin(): void { this.count = 0; }

  /** One flame with its foot at x, y, z. The tip hangs behind by `dx, dz`. */
  add(x: number, y: number, z: number, wide: number, tall: number, power: number, seed: number, dx = 0, dz = 0): void {
    if (this.count >= MOST || power < 0.03) return;
    this.at.setXYZW(this.count, x, y, z, wide);
    this.look.setXYZW(this.count, tall, Math.floor(Math.min(1.5, power) * 100) + (((seed * 0.61803) % 1) + 1) % 1 * 0.99, dx, dz);
    this.count += 1;
  }

  end(): void {
    this.geometry.instanceCount = this.count;
    this.at.needsUpdate = this.look.needsUpdate = true;
  }
}
