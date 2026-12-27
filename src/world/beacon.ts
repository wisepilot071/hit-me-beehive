import * as THREE from "three";
import { SHARED } from "./materials";

/** A pillar of light above the tower that calls next. It can be seen from every street. */
export class Beam {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private power = 0;

  constructor() {
    this.mesh = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.6, 130, 24, 1, true).translate(0, 65, 0), new THREE.ShaderMaterial({
      uniforms: { uTime: SHARED.uTime, uColor: { value: new THREE.Color() }, uPower: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: "varying vec2 vAt; varying float vEdge; void main() { vAt = uv; vec4 view = modelViewMatrix * vec4(position, 1.0); vEdge = abs(dot(normalize(normalMatrix * normal), normalize(-view.xyz))); gl_Position = projectionMatrix * view; }",
      fragmentShader: "varying vec2 vAt; varying float vEdge; uniform float uTime, uPower; uniform vec3 uColor; void main() { float rise = 0.75 + 0.25 * step(0.5, fract(vAt.y * 16.0 - uTime * 0.9)); gl_FragColor = vec4((uColor * 0.55 + 0.1 * vEdge) * smoothstep(0.1, 0.9, vEdge) * pow(1.0 - vAt.y, 0.7) * rise * uPower, 1.0); }",
    }));
    this.mesh.renderOrder = 4; this.mesh.frustumCulled = false;
  }

  update(at: { x: number; z: number; color: string } | null, dt: number): void {
    this.power += ((at ? 1 : 0) - this.power) * Math.min(1, dt * 3);
    if (at) { this.mesh.position.set(at.x, 0, at.z); this.mesh.material.uniforms["uColor"]!.value.set(at.color); }
    this.mesh.material.uniforms["uPower"]!.value = this.power;
    this.mesh.visible = this.power > 0.02;
  }
}
