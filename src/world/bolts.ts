import * as THREE from "three";
import { BOLT, MOST_BOLTS, type Bolt } from "../rules/bolts";
import { SHARED } from "./materials";

const TAIL = 16, PERIOD = 0.022;
/** Head size and tail width of each kind, in metres. */
const SIZE: Record<number, [number, number]> = { [BOLT.lob]: [0.62, 0.17], [BOLT.dart]: [0.56, 0.15], [BOLT.hunter]: [0.78, 0.22], [BOLT.roamer]: [1.25, 0.42] };

/**
 * Every rocket that can hit someone: a white-hot head, a halo in the colour of its tower and a curved ribbon behind it, so that
 * everybody can read where it comes from and where it goes. The ribbon follows the real path.
 */
export class BoltField {
  readonly group = new THREE.Group();
  private readonly paths = new Map<Bolt, { at: Float32Array; count: number; since: number }>();
  private readonly spots = new Float32Array(MOST_BOLTS * TAIL * 2 * 3);
  private readonly looks = new Float32Array(MOST_BOLTS * TAIL * 2 * 4);
  private readonly ribbon = new THREE.BufferGeometry();
  private readonly heads: THREE.InstancedMesh;
  private readonly headLook: THREE.InstancedBufferAttribute;
  private readonly color = new THREE.Color();
  private readonly matrix = new THREE.Matrix4();

  constructor() {
    const index: number[] = [];
    for (let bolt = 0; bolt < MOST_BOLTS; bolt += 1) for (let step = 0; step < TAIL - 1; step += 1) { const a = (bolt * TAIL + step) * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.ribbon.setAttribute("position", new THREE.BufferAttribute(this.spots, 3).setUsage(THREE.DynamicDrawUsage));
    this.ribbon.setAttribute("aLook", new THREE.BufferAttribute(this.looks, 4).setUsage(THREE.DynamicDrawUsage));
    this.ribbon.setIndex(index);
    const tails = new THREE.Mesh(this.ribbon, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: "attribute vec4 aLook; varying vec4 vLook; varying float vSide; void main() { vLook = aLook; vSide = float(gl_VertexID % 2) * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
      // Clean bands of light: white in the middle, colour outside, broken into sparks at the end.
      fragmentShader: "varying vec4 vLook; varying float vSide; void main() { float edge = abs(vSide), on = vLook.a; float body = smoothstep(1.0, 0.72, edge); vec3 color = mix(vLook.rgb * 1.5, vec3(1.7), smoothstep(0.5, 0.2, edge) * smoothstep(0.35, 0.9, on)); gl_FragColor = vec4(color * body * on * on * 1.25, 1.0); }",
    }));
    tails.frustumCulled = false; tails.renderOrder = 6;
    const quad = new THREE.PlaneGeometry(2, 2);
    this.headLook = new THREE.InstancedBufferAttribute(new Float32Array(MOST_BOLTS * 4), 4);
    quad.setAttribute("aLook", this.headLook);
    this.heads = new THREE.InstancedMesh(quad, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: SHARED.uTime },
      vertexShader: "attribute vec4 aLook; varying vec2 vAt; varying vec4 vLook; void main() { vAt = position.xy; vLook = aLook; vec4 view = viewMatrix * vec4(instanceMatrix[3].xyz, 1.0); view.xy += position.xy * instanceMatrix[0].x * 2.1; view.z += 0.3; gl_Position = projectionMatrix * view; }",
      fragmentShader: `varying vec2 vAt; varying vec4 vLook; uniform float uTime;
        void main() {
          float far = length(vAt), angle = atan(vAt.y, vAt.x) + uTime * 3.0, star = pow(abs(cos(angle * 2.0)), 18.0) * smoothstep(0.95, 0.1, far);
          vec3 color = vec3(2.3) * smoothstep(0.3, 0.2, far) + vLook.rgb * (1.5 * smoothstep(0.46, 0.36, far) + 0.75 * pow(max(0.0, 1.0 - far), 2.2)) + mix(vLook.rgb, vec3(1.0), 0.5) * star * 0.9;
          gl_FragColor = vec4(color * vLook.a, 1.0);
        }`,
    }), MOST_BOLTS);
    this.heads.frustumCulled = false; this.heads.renderOrder = 7;
    this.group.add(tails, this.heads);
  }

  update(bolts: readonly Bolt[], camera: THREE.Vector3, time: number): void {
    const { paths, spots, looks, color } = this;
    for (const bolt of paths.keys()) if (!bolts.includes(bolt)) paths.delete(bolt);
    const count = Math.min(bolts.length, MOST_BOLTS);
    for (let index = 0; index < count; index += 1) {
      const bolt = bolts[index]!, [head, wide] = SIZE[bolt.kind] ?? [0.5, 0.15];
      let path = paths.get(bolt);
      if (!path) { path = { at: new Float32Array(TAIL * 3), count: 0, since: 0 }; paths.set(bolt, path); }
      const step = PERIOD * (bolt.kind === BOLT.roamer ? 2 : 1);
      if (path.count === 0 || time - path.since > step) { path.since = time; path.at.copyWithin(3, 0, (TAIL - 1) * 3); path.count = Math.min(TAIL, path.count + 1); if (path.count === 1) for (let fill = 0; fill < TAIL; fill += 1) path.at.set([bolt.x, bolt.y, bolt.z], fill * 3); }
      path.at.set([bolt.x, bolt.y, bolt.z], 0);
      color.set(bolt.color);
      const pulse = bolt.hold > 0 ? 0.55 + 0.45 * Math.sin(time * 40) : 1;
      this.heads.setMatrixAt(index, this.matrix.makeScale(head, head, head).setPosition(bolt.x, bolt.y, bolt.z));
      this.headLook.setXYZW(index, color.r, color.g, color.b, pulse);
      for (let part = 0; part < TAIL; part += 1) {
        const a = part * 3, b = Math.min(TAIL - 1, part + 1) * 3, z = Math.max(0, part - 1) * 3, x0 = path.at[a]!, y0 = path.at[a + 1]!, z0 = path.at[a + 2]!;
        let dx = path.at[z]! - path.at[b]!, dy = path.at[z + 1]! - path.at[b + 1]!, dz = path.at[z + 2]! - path.at[b + 2]!;
        const ex = camera.x - x0, ey = camera.y - y0, ez = camera.z - z0, sx = dy * ez - dz * ey, sy = dz * ex - dx * ez, sz = dx * ey - dy * ex, long = Math.hypot(sx, sy, sz) || 1, left = 1 - part / (TAIL - 1), half = (wide * (0.35 + left * 0.65)) / long;
        dx = sx * half; dy = sy * half; dz = sz * half;
        const to = (index * TAIL + part) * 6, look = (index * TAIL + part) * 8, on = part >= path.count ? 0 : left * pulse;
        spots[to] = x0 - dx; spots[to + 1] = y0 - dy; spots[to + 2] = z0 - dz; spots[to + 3] = x0 + dx; spots[to + 4] = y0 + dy; spots[to + 5] = z0 + dz;
        for (const side of [0, 4]) { looks[look + side] = color.r; looks[look + side + 1] = color.g; looks[look + side + 2] = color.b; looks[look + side + 3] = on; }
      }
    }
    this.heads.count = count;
    this.heads.instanceMatrix.needsUpdate = true;
    this.headLook.needsUpdate = true;
    this.ribbon.setDrawRange(0, count * (TAIL - 1) * 6);
    this.ribbon.getAttribute("position").needsUpdate = true;
    this.ribbon.getAttribute("aLook").needsUpdate = true;
  }
}
