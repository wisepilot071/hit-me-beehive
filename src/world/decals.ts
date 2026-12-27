import * as THREE from "three";

const MOST = 90;

/** Where rockets will land: a ring of light in the colour of the tower, and a second one that closes on it until the moment of the hit. */
export class Decals {
  readonly mesh: THREE.InstancedMesh;
  private readonly look: THREE.InstancedBufferAttribute;
  private readonly matrix = new THREE.Matrix4();
  private count = 0;

  constructor() {
    const geometry = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
    geometry.setAttribute("aLook", this.look);
    this.mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      vertexShader: "attribute vec4 aLook; varying vec2 vAt; varying vec4 vLook; void main() { vAt = position.xz; vLook = aLook; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }",
      fragmentShader: `varying vec2 vAt; varying vec4 vLook;
        void main() {
          float far = length(vAt), part = vLook.a, home = smoothstep(0.045, 0.02, abs(far - 0.62)), closing = smoothstep(0.035, 0.015, abs(far - mix(0.97, 0.62, part)));
          float fill = step(far, 0.62) * (0.16 + 0.4 * part), cross2 = step(min(abs(vAt.x), abs(vAt.y)), 0.018) * step(far, 0.2);
          gl_FragColor = vec4(vLook.rgb * (home * 1.2 + closing * 1.1 + fill * 0.55) + vec3(1.0) * (home * part * 0.7 + cross2 * 0.6), 1.0) * smoothstep(0.0, 0.12, part);
        }`,
    }), MOST);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  begin(): void { this.count = 0; }

  /** `part` runs from 0, just fired, to 1, landing now. */
  add(x: number, z: number, size: number, color: THREE.Color, part: number): void {
    if (this.count >= MOST) return;
    this.mesh.setMatrixAt(this.count, this.matrix.makeScale(size, 1, size).setPosition(x, 0.13, z));
    this.look.setXYZW(this.count, color.r, color.g, color.b, part);
    this.count += 1;
  }

  end(): void {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.look.needsUpdate = true;
  }
}
