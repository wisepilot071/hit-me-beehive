import * as THREE from "three";
import { FOG, SHARED } from "./materials";

/** Glowing grains: hits, skids and ricochets. All of them are one mesh, and the graphics card moves them. */
export class SparkField {
  readonly points: THREE.Points;
  private readonly from: THREE.BufferAttribute;
  private readonly way: THREE.BufferAttribute;
  private readonly tint: THREE.BufferAttribute;
  private next = 0;
  private fresh = 0;

  constructor(readonly size: number) {
    const attribute = () => { const made = new THREE.BufferAttribute(new Float32Array(size * 4), 4); made.setUsage(THREE.DynamicDrawUsage); return made; };
    this.from = attribute(); this.way = attribute(); this.tint = attribute();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", this.from);
    geometry.setAttribute("aFrom", this.from);
    geometry.setAttribute("aWay", this.way);
    geometry.setAttribute("aTint", this.tint);
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: SHARED.uTime, uScale: { value: 500 }, ...FOG.uniforms() },
      fog: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec4 aFrom, aWay, aTint;
        uniform float uTime, uScale;
        varying vec4 vTint;
        ${FOG.vertex}
        void main() {
          float t = uTime - aFrom.w;
          if (t < 0.0 || t > aWay.w) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
          float drag = (1.0 - exp(-t * 2.2)) / 2.2;
          vec3 place = aFrom.xyz + aWay.xyz * drag - vec3(0.0, 4.6 * t * t, 0.0);
          // Grains bounce once and then lie still.
          if (place.y < 0.03) place.y = 0.03 + abs(sin(t * 14.0)) * 0.12 * (1.0 - t / aWay.w);
          vec4 view = viewMatrix * vec4(place, 1.0);
          gl_Position = projectionMatrix * view;
          vDepth = -view.z;
          float left = 1.0 - t / aWay.w;
          gl_PointSize = clamp(uScale * aTint.a * (0.35 + 0.65 * left) / vDepth, 1.0, 14.0);
          vTint = vec4(aTint.rgb, left);
        }`,
      fragmentShader: `${FOG.fragment}
        varying vec4 vTint;
        void main() {
          float round = 1.0 - smoothstep(0.1, 0.5, length(gl_PointCoord - 0.5));
          gl_FragColor = vec4(vTint.rgb * round * (0.35 + vTint.a * 1.5) * (1.0 - fogShare() * 0.7), 1.0);
        }`,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
  }

  private add(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, r: number, g: number, b: number, size: number): void {
    const at = this.next * 4;
    (this.from.array as Float32Array).set([x, y, z, SHARED.uTime.value], at);
    (this.way.array as Float32Array).set([vx, vy, vz, life], at);
    (this.tint.array as Float32Array).set([r, g, b, size], at);
    this.next = (this.next + 1) % this.size;
    this.fresh += 1;
  }

  /** A burst in all directions, stronger along `ax, ay, az`. */
  burst(x: number, y: number, z: number, count: number, speed: number, ax = 0, ay = 1, az = 0, color: readonly [number, number, number] = [1.5, 0.75, 0.22], life = 0.7): void {
    for (let made = 0; made < count; made += 1) {
      const turn = Math.random() * Math.PI * 2, up = Math.random() * 2 - 1, flat = Math.sqrt(1 - up * up), pace = speed * (0.25 + Math.random() * 0.9), hot = Math.random();
      this.add(x, y, z, Math.cos(turn) * flat * pace + ax * speed * 0.7, up * pace + ay * speed * 0.7, Math.sin(turn) * flat * pace + az * speed * 0.7, life * (0.4 + Math.random() * 0.9), color[0] + hot * 0.6, color[1] + hot * 0.5, color[2] + hot * 0.4, 0.035 + Math.random() * 0.05);
    }
  }

  resize(height: number, fov: number): void {
    (this.points.material as THREE.ShaderMaterial).uniforms["uScale"]!.value = height / (2 * Math.tan((fov * Math.PI) / 360));
  }

  update(): void {
    if (this.fresh === 0) return;
    const count = Math.min(this.fresh, this.size), wrapped = this.next - count < 0;
    for (const attribute of [this.from, this.way, this.tint]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange((wrapped ? 0 : this.next - count) * 4, (wrapped ? this.size : count) * 4);
      attribute.needsUpdate = true;
    }
    this.fresh = 0;
  }
}
