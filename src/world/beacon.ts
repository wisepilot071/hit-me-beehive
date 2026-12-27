import * as THREE from "three";
import type { RouteState } from "../rules/state";
import { SHARED } from "./materials";

const MOST = 3;

/** Pillars of warm light over the places to run to: the paper-money fire, then the dark windows. */
export class Beacons {
  readonly mesh: THREE.InstancedMesh;
  private readonly matrix = new THREE.Matrix4();

  constructor() {
    this.mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.75, 1.15, 11, 18, 1, true).translate(0, 5.5, 0), new THREE.ShaderMaterial({
      uniforms: { uTime: SHARED.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: "varying vec2 vAt; varying float vEdge; void main() { vAt = uv; vec4 world = instanceMatrix * vec4(position, 1.0); vEdge = abs(dot(normalize(normal), normalize(cameraPosition - world.xyz))); gl_Position = projectionMatrix * viewMatrix * world; }",
      fragmentShader: "varying vec2 vAt; varying float vEdge; uniform float uTime; void main() { float rise = 0.72 + 0.28 * sin(vAt.y * 26.0 - uTime * 5.0); float light = pow(1.0 - vAt.y, 1.7) * smoothstep(0.0, 0.7, vEdge) * rise; gl_FragColor = vec4(vec3(1.5, 0.92, 0.28) * light * 0.62, 1.0); }",
    }), MOST);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }

  update(state: RouteState): void {
    const last = state.layout.stations[state.done - 1], spots: { x: number; z: number }[] = [];
    if (state.phase === "walk" && last) {
      if (!state.banked) spots.push(last.fire);
      else for (const window of state.open) if (!window.lit && (window.price <= state.purse.banked || state.stage.kind !== "street")) spots.push(last.slots[window.slot]!);
    }
    spots.slice(0, MOST).forEach((spot, index) => this.mesh.setMatrixAt(index, this.matrix.makeTranslation(spot.x, 0.1, spot.z)));
    this.mesh.count = Math.min(MOST, spots.length);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
