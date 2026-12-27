import * as THREE from "three";
import { FIREBALL } from "../data/patterns";
import type { RouteState } from "../rules/state";
import { SHARED } from "./materials";

const MOST = 8, FOOT = 1.15;

/** Pillars of light over the places to run to: warm over fires and dark windows, red where a fireball is about to land. */
export class Beacons {
  readonly mesh: THREE.InstancedMesh;
  private readonly look: THREE.InstancedBufferAttribute;
  private readonly matrix = new THREE.Matrix4();
  private count = 0;

  constructor() {
    const geometry = new THREE.CylinderGeometry(0.75, FOOT, 11, 18, 1, true).translate(0, 5.5, 0);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2);
    geometry.setAttribute("aLook", this.look);
    this.mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
      uniforms: { uTime: SHARED.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: "attribute vec2 aLook; varying vec2 vAt, vLook; varying float vEdge; void main() { vAt = uv; vLook = aLook; vec4 world = instanceMatrix * vec4(position, 1.0); vEdge = abs(dot(normalize(normal), normalize(cameraPosition - world.xyz))); gl_Position = projectionMatrix * viewMatrix * world; }",
      fragmentShader: `varying vec2 vAt, vLook; varying float vEdge; uniform float uTime;
        void main() {
          float rise = 0.72 + 0.28 * sin(vAt.y * 26.0 - uTime * 5.0), light = pow(1.0 - vAt.y, 1.7) * rise;
          // A landing place shows its walls, so that the way out of the smoke is clear. The others are soft all through.
          light *= mix(smoothstep(0.0, 0.7, vEdge), 0.35 + pow(1.0 - vEdge, 2.0) * 1.6, vLook.x);
          gl_FragColor = vec4(mix(vec3(1.5, 0.92, 0.28), vec3(1.5, 0.13, 0.012), vLook.x) * light * 0.62 * vLook.y, 1.0);
        }`,
    }), MOST);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }

  private add(x: number, z: number, wide: number, tall: number, red: number, power: number): void {
    if (this.count >= MOST) return;
    this.mesh.setMatrixAt(this.count, this.matrix.makeScale(wide, tall, wide).setPosition(x, 0.1, z));
    this.look.setXY(this.count, red, power);
    this.count += 1;
  }

  update(state: RouteState): void {
    this.count = 0;
    const last = state.layout.stations[state.done - 1];
    if (state.phase === "walk" && last) {
      if (!state.banked) this.add(last.fire.x, last.fire.z, 1, 1, 0, 1);
      else for (const window of state.open) if (!window.lit && (window.price <= state.purse.banked || state.stage.kind !== "street")) { const slot = last.slots[window.slot]!; this.add(slot.x, slot.z, 1, 1, 0, 1); }
    }
    for (const ball of state.fireballs) { const part = ball.age / ball.flight; this.add(ball.x, ball.z, FIREBALL.reach / FOOT, 0.36, 1, Math.min(1, part * 3) * (0.55 + part * 0.6)); }
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.look.needsUpdate = true;
  }
}
