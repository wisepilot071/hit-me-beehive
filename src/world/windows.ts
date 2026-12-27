import * as THREE from "three";
import type { WindowSlot } from "../rules/layout";
import { COLOR } from "../data/palettes";
import { FOG, paperGrain, SHARED } from "./materials";

export const PANE = { width: 1.2, height: 1.4 };

export interface PanePlace { x: number; y: number; z: number; yaw: number; size: number }

/**
 * The panes of all windows that can be woken. Dark ones glow grey-green with a still shape inside, lit ones are warm yellow and
 * someone waves. A pane that is lit never goes dark again.
 */
export class WindowPanes {
  readonly group = new THREE.Group();
  private readonly state: THREE.InstancedBufferAttribute;
  private readonly goals: Float32Array;
  private readonly pools: THREE.InstancedMesh;

  constructor(readonly places: readonly PanePlace[], fog = true) {
    const count = Math.max(1, places.length), geometry = new THREE.PlaneGeometry(PANE.width, PANE.height), states = new Float32Array(count * 2);
    this.goals = new Float32Array(count);
    places.forEach((_, index) => { states[index * 2 + 1] = (index * 0.377) % 1; });
    this.state = new THREE.InstancedBufferAttribute(states, 2);
    geometry.setAttribute("aState", this.state);
    const panes = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
      uniforms: { uTime: SHARED.uTime, uGrain: { value: paperGrain() }, uWarm: { value: new THREE.Color(COLOR.lantern) }, uSick: { value: new THREE.Color(COLOR.sick) }, ...FOG.uniforms() }, fog: true,
      vertexShader: `attribute vec2 aState; varying vec2 vUv2, vState; ${FOG.vertex}
        void main() { vUv2 = uv; vState = aState; vec4 view = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); vDepth = -view.z; gl_Position = projectionMatrix * view; }`,
      fragmentShader: `${FOG.fragment} uniform float uTime; uniform vec3 uWarm, uSick; uniform sampler2D uGrain; varying vec2 vUv2, vState;
        float blob(vec2 p, vec2 at, vec2 size) { return 1.0 - smoothstep(0.85, 1.05, length((p - at) / size)); }
        void main() {
          vec2 p = vUv2; float lit = vState.x, seed = vState.y, wave = sin(uTime * (3.0 + seed * 2.0) + seed * 40.0) * lit;
          vec2 q = p - vec2(0.42 + seed * 0.16 + wave * 0.015, 0.0);
          float person = max(blob(q, vec2(0.0, 0.47 + lit * 0.05), vec2(0.1, 0.1)), blob(q, vec2(0.0, 0.12 + lit * 0.05), vec2(0.19, 0.26)));
          vec2 hand = q - vec2(0.17, 0.34); float turn = wave * 0.5 - 0.35;
          hand = vec2(hand.x * cos(turn) - hand.y * sin(turn), hand.x * sin(turn) + hand.y * cos(turn));
          person = max(person, lit * step(abs(hand.x), 0.035) * step(-0.02, hand.y) * step(hand.y, 0.3));
          float small = blob(p, vec2(0.76 - seed * 0.1, 0.2 + abs(wave) * 0.03), vec2(0.09, 0.14)) * step(0.45, seed); person = max(person, small);
          float bars = step(0.475, abs(p.x - 0.5)) + step(0.48, abs(p.y - 0.5)) + step(abs(p.x - 0.5), 0.014) + step(abs(p.y - 0.62), 0.012);
          float cloth = texture2D(uGrain, p * vec2(0.5, 0.14) + seed).g;
          vec3 dark = mix(vec3(0.035, 0.05, 0.05), uSick * 0.26, smoothstep(1.0, 0.0, length(p - vec2(0.5, 0.35)))) * (0.75 + 0.25 * sin(uTime * 0.7 + seed * 9.0)) * (0.7 + cloth * 0.5);
          dark *= 1.0 - person * 0.8;
          vec3 warm = mix(uWarm * 1.05, vec3(1.7, 1.15, 0.5), smoothstep(0.8, 0.0, length(p - vec2(0.5, 0.6)))) * (0.9 + cloth * 0.4);
          warm = mix(warm, vec3(0.2, 0.06, 0.02), person * 0.94);
          vec3 color = mix(dark, warm, lit);
          color = mix(color, vec3(0.05, 0.025, 0.015), clamp(bars, 0.0, 1.0));
          gl_FragColor = vec4(mix(color, fogColor, fogShare() * ${fog ? "0.55" : "0.0"}), 1.0);
        }`,
    }), count);
    const poolShape = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    poolShape.setAttribute("aState", this.state);
    this.pools = new THREE.InstancedMesh(poolShape, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uWarm: { value: new THREE.Color("#FFB24A") } },
      vertexShader: "attribute vec2 aState; varying vec2 vUv2; varying float vLit; void main() { vUv2 = uv; vLit = aState.x; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying vec2 vUv2; varying float vLit; uniform vec3 uWarm; void main() { vec2 p = vUv2 * 2.0 - 1.0; float fade = 1.0 - smoothstep(0.0, 1.0, length(p * vec2(0.9, 1.0))); gl_FragColor = vec4(uWarm * fade * fade * vLit * 0.55, 1.0); }",
    }), count);
    const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    places.forEach((place, index) => {
      turn.setFromAxisAngle(up, place.yaw);
      const out = new THREE.Vector3(0, 0, 1).applyQuaternion(turn);
      panes.setMatrixAt(index, matrix.compose(new THREE.Vector3(place.x + out.x * 0.02, place.y, place.z + out.z * 0.02), turn, new THREE.Vector3(place.size, place.size, 1)));
      this.pools.setMatrixAt(index, matrix.compose(new THREE.Vector3(place.x + out.x * 1.9, 0.3, place.z + out.z * 1.9), turn, new THREE.Vector3(4.4 * place.size, 1, 5 * place.size)));
    });
    panes.count = this.pools.count = places.length;
    panes.frustumCulled = this.pools.frustumCulled = false;
    this.pools.renderOrder = 3;
    this.group.add(panes, this.pools);
  }

  static from(slots: readonly WindowSlot[]): PanePlace[] {
    return slots.map((slot) => ({ x: slot.wallX, y: slot.y, z: slot.wallZ, yaw: slot.yaw, size: 1 }));
  }

  light(index: number, atOnce = false): void {
    this.goals[index] = 1;
    if (atOnce) { this.state.setX(index, 1); this.state.needsUpdate = true; }
  }

  isLit(index: number): boolean { return this.goals[index] === 1; }

  update(dt: number): void {
    for (let index = 0; index < this.goals.length; index += 1) {
      const now = this.state.getX(index), goal = this.goals[index]!;
      if (Math.abs(goal - now) < 0.002) continue;
      this.state.setX(index, now + (goal - now) * Math.min(1, dt * 1.7));
      this.state.needsUpdate = true;
    }
  }
}
