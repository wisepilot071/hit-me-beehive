import * as THREE from "three";
import { paperGrain, SHARED } from "./materials";

const MOST = 160;

/** Chalk-white scars that rockets leave on the walls of the Gorge. The oldest ones are used again. */
export class Scars {
  readonly mesh: THREE.InstancedMesh;
  private next = 0;
  private readonly matrix = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly euler = new THREE.Euler(0, 0, 0, "YXZ");

  constructor() {
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, uniforms: { uGrain: { value: paperGrain() }, uFire: SHARED.uFire },
      vertexShader: "varying vec2 vAt; varying float vSeed; void main() { vAt = uv - 0.5; vSeed = fract(instanceMatrix[3].y * 7.3 + instanceMatrix[3].z); gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying vec2 vAt; varying float vSeed; uniform sampler2D uGrain; uniform float uFire; void main() { float angle = atan(vAt.y, vAt.x), rays = 0.5 + 0.5 * sin(angle * 9.0 + vSeed * 30.0); float edge = length(vAt) * 2.0 + texture2D(uGrain, vAt * 0.6 + vSeed).b * 0.5; float mark = 1.0 - smoothstep(0.35 + rays * 0.3, 0.75 + rays * 0.35, edge); gl_FragColor = vec4(vec3(0.72, 0.74, 0.74) * (0.5 + uFire * 0.6), mark * 0.85); }",
    }), MOST);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
  }

  /** `side` is -1 for the left wall and 1 for the right one. */
  add(x: number, y: number, z: number, side: number): void {
    const size = 0.35 + Math.random() * 0.45;
    this.turn.setFromEuler(this.euler.set(0, (-side * Math.PI) / 2, Math.random() * 6));
    this.mesh.setMatrixAt(this.next, this.matrix.compose(new THREE.Vector3(x + side * 0.24, y, z), this.turn, new THREE.Vector3(size, size, size)));
    this.mesh.instanceMatrix.needsUpdate = true;
    this.next = (this.next + 1) % MOST;
    this.mesh.count = Math.max(this.mesh.count, this.next);
  }
}
