import * as THREE from "three";

const ARCS = 26, JOINTS = 7;

/** Crackling light: jagged white cores in a coloured glow. The list is written new for every picture, the shape changes 18 times a second. */
export class Lightning {
  readonly mesh: THREE.Mesh;
  private readonly spots = new Float32Array(ARCS * JOINTS * 2 * 3);
  private readonly looks = new Float32Array(ARCS * JOINTS * 2 * 4);
  private readonly geometry = new THREE.BufferGeometry();
  private count = 0;
  private readonly color = new THREE.Color();

  constructor() {
    const index: number[] = [];
    for (let arc = 0; arc < ARCS; arc += 1) for (let joint = 0; joint < JOINTS - 1; joint += 1) { const a = (arc * JOINTS + joint) * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.spots, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute("aLook", new THREE.BufferAttribute(this.looks, 4).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setIndex(index);
    this.mesh = new THREE.Mesh(this.geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: "attribute vec4 aLook; varying vec4 vLook; varying float vSide; void main() { vLook = aLook; vSide = float(gl_VertexID % 2) * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying vec4 vLook; varying float vSide; void main() { float edge = abs(vSide); gl_FragColor = vec4((vec3(2.2) * smoothstep(0.34, 0.2, edge) + vLook.rgb * 1.5 * pow(1.0 - edge, 1.3)) * vLook.a, 1.0); }",
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
  }

  begin(): void { this.count = 0; }

  arc(from: THREE.Vector3, to: THREE.Vector3, color: THREE.ColorRepresentation, wide: number, wild: number, power: number, camera: THREE.Vector3, time: number): void {
    if (this.count >= ARCS || power < 0.05) return;
    const at = this.count, seed = Math.floor(time * 18) * 7.13 + at * 3.7, lot = (n: number) => { const v = Math.sin(seed + n * 12.9898) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
    this.count += 1;
    this.color.set(color);
    let lastX = from.x, lastY = from.y, lastZ = from.z;
    for (let joint = 0; joint < JOINTS; joint += 1) {
      const t = joint / (JOINTS - 1), bend = Math.sin(t * Math.PI) * wild, x = from.x + (to.x - from.x) * t + lot(joint) * bend, y = from.y + (to.y - from.y) * t + lot(joint + 20) * bend, z = from.z + (to.z - from.z) * t + lot(joint + 40) * bend;
      const dx = x - lastX || 0.001, dy = y - lastY || 0.001, dz = z - lastZ, ex = camera.x - x, ey = camera.y - y, ez = camera.z - z, sx = dy * ez - dz * ey, sy = dz * ex - dx * ez, sz = dx * ey - dy * ex, half = (wide * (1 - t * 0.7)) / (Math.hypot(sx, sy, sz) || 1), to3 = (at * JOINTS + joint) * 6, look = (at * JOINTS + joint) * 8;
      this.spots.set([x - sx * half, y - sy * half, z - sz * half, x + sx * half, y + sy * half, z + sz * half], to3);
      this.looks.set([this.color.r, this.color.g, this.color.b, power, this.color.r, this.color.g, this.color.b, power], look);
      lastX = x; lastY = y; lastZ = z;
    }
  }

  end(): void {
    this.geometry.setDrawRange(0, this.count * (JOINTS - 1) * 6);
    this.geometry.getAttribute("position").needsUpdate = true;
    this.geometry.getAttribute("aLook").needsUpdate = true;
  }
}
