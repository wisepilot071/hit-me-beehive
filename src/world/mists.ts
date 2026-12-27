import * as THREE from "three";
import { COLOR } from "../data/palettes";
import type { RouteState } from "../rules/state";
import { FOG, paperGrain, SHARED } from "./materials";

const KIND = { wisp: 1, knot: 2, thin: 3, cloud: 4 } as const;
const MOST = 30;

/** The sickness: ink-dark mist with a thin green edge. It is drawn, never lit, because light is what it eats. */
export class Mists {
  readonly mesh: THREE.InstancedMesh;
  private readonly look: THREE.InstancedBufferAttribute;
  private readonly matrix = new THREE.Matrix4();
  private count = 0;
  private fever = 0;

  constructor() {
    const geometry = new THREE.PlaneGeometry(1, 1);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
    geometry.setAttribute("aLook", this.look);
    this.mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
      uniforms: { uTime: SHARED.uTime, uGrain: { value: paperGrain() }, uSick: { value: new THREE.Color(COLOR.sick) }, ...FOG.uniforms() }, fog: true, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 aLook; varying vec2 vAt; varying vec4 vLook; ${FOG.vertex}
        void main() { vAt = position.xy * 2.0; vLook = aLook; vec4 view = viewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); vec2 size = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz)); view.xy += position.xy * size; vDepth = -view.z; gl_Position = projectionMatrix * view; }`,
      fragmentShader: `${FOG.fragment} uniform float uTime; uniform sampler2D uGrain; uniform vec3 uSick; varying vec2 vAt; varying vec4 vLook;
        void main() {
          float kind = vLook.x, power = vLook.y, seed = vLook.z; vec2 p = vAt;
          float slow = uTime * (kind > 1.5 && kind < 2.5 ? 0.22 : 0.06);
          float n = texture2D(uGrain, p * 0.2 + vec2(seed, slow)).b * 0.6 + texture2D(uGrain, p * 0.55 - vec2(slow * 1.4, seed)).b * 0.4;
          float rim = length(p);
          if (kind < 1.5) rim = length(p * vec2(1.0, 0.8)) + 0.15;
          if (kind > 2.5 && kind < 3.5) {
            // A tall thin figure with one arm that points at the chair.
            vec2 q = p; q.x += sin(q.y * 3.0 + uTime * 0.8) * 0.07;
            float body = length(vec2(q.x * 5.5, q.y * 0.92 + 0.08)), head = length(vec2(q.x * 5.4, (q.y - 0.8) * 5.0)) * 0.9;
            float arm = max(abs(q.y - 0.36 + q.x * 0.25 * vLook.w) * 13.0, abs(q.x - 0.36 * vLook.w) * 2.6);
            rim = min(min(body, head), arm);
          }
          rim += (n - 0.5) * (kind > 3.5 ? 0.85 : 0.6);
          float shape = 1.0 - smoothstep(0.72, 0.84, rim), edge = smoothstep(0.58, 0.8, rim) * shape;
          vec3 color = mix(vec3(0.005, 0.011, 0.013), uSick * 1.2, edge * (kind > 3.5 ? 0.7 : 1.0));
          float alpha = shape * power * (kind > 3.5 ? 0.82 : 0.94);
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(mix(color, fogColor, fogShare() * (kind > 3.5 ? 0.12 : 0.4)), alpha);
        }`,
    }), MOST);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }

  private add(kind: number, x: number, y: number, z: number, width: number, height: number, power: number, seed: number, side = 1): void {
    if (this.count >= MOST) return;
    this.mesh.setMatrixAt(this.count, this.matrix.makeScale(width, height, 1).setPosition(x, y, z));
    this.look.setXYZW(this.count, kind, power, seed, side);
    this.count += 1;
  }

  update(state: RouteState, dt: number): void {
    const time = SHARED.uTime.value;
    this.count = 0;
    state.damps.forEach((damp, index) => {
      for (let wisp = 0; wisp < 3; wisp += 1) { const part = (time * 0.24 + wisp / 3 + index * 0.17) % 1, turn = wisp * 2.1 + index; this.add(KIND.wisp, damp.x + Math.sin(turn + time * 0.3) * 0.9, 0.35 + part * 1.3, damp.z + Math.cos(turn + time * 0.3) * 0.9, 1.1 + part, 0.9 + part * 0.6, (1 - part) * 0.75, turn); }
    });
    state.coughs.forEach((cough, index) => {
      // It jerks, and it hangs on to one bearer.
      const jerk = Math.floor(time * 7) * 1.7 + index, held = cough.bearer >= 0, side = cough.bearer % 2 === 0 ? -0.8 : 0.8, front = cough.bearer < 2 ? -1.6 : 1.6;
      const x = cough.x + (held ? side : 0) + Math.sin(jerk) * 0.12, z = cough.z + (held ? front : 0) + Math.cos(jerk * 1.3) * 0.12;
      this.add(KIND.knot, x, (held ? 2.1 : 1.7) + Math.sin(jerk * 2.1) * 0.1, z, 0.85, 0.85, 1, index * 0.3 + 0.2);
    });
    if (state.watcher) this.add(KIND.thin, state.watcher.x, state.watcher.y + 1.7, state.watcher.z, 2.6, 4.6, 1, 0.4, state.watcher.x > state.chair.x ? -1 : 1);
    this.fever += ((state.fever ? 1 : 0) - this.fever) * Math.min(1, dt * 1.5);
    if (state.fever) for (let part = 0; part < 9; part += 1) {
      const turn = part * 0.7 + time * 0.07, reach = state.fever.radius * (0.25 + (part % 3) * 0.28);
      this.add(KIND.cloud, state.fever.x + Math.sin(turn) * reach, 1.9 + (part % 4) * 0.8, state.fever.z + Math.cos(turn) * reach, 5.4, 3.8, this.fever * 0.95, part * 0.37);
    }
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.look.needsUpdate = true;
  }
}
