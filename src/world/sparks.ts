import * as THREE from "three";
import { FOG, SHARED } from "./materials";

/** Glowing grains that leave streaks: hits, skids and ricochets. All of them are one mesh, and the graphics card moves them. */
export class SparkField {
  readonly mesh: THREE.Mesh;
  private readonly from: THREE.InstancedBufferAttribute;
  private readonly way: THREE.InstancedBufferAttribute;
  private readonly tint: THREE.InstancedBufferAttribute;
  private next = 0;
  private fresh = 0;

  constructor(readonly size: number) {
    const attribute = () => { const made = new THREE.InstancedBufferAttribute(new Float32Array(size * 4), 4); made.setUsage(THREE.DynamicDrawUsage); return made; };
    this.from = attribute(); this.way = attribute(); this.tint = attribute();
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.setAttribute("aFrom", this.from);
    geometry.setAttribute("aWay", this.way);
    geometry.setAttribute("aTint", this.tint);
    geometry.instanceCount = size;
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: SHARED.uTime, uPixel: { value: 0.002 }, ...FOG.uniforms() },
      fog: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `
        attribute vec4 aFrom, aWay, aTint;
        uniform float uTime, uPixel;
        varying vec4 vTint;
        varying vec2 vAt;
        ${FOG.vertex}
        /** Air slows a grain, weight pulls it down, and the road throws it up again, lower each time. */
        vec3 placeAt(float t) {
          float drag = (1.0 - exp(-t * 2.2)) / 2.2;
          vec3 place = aFrom.xyz + aWay.xyz * drag - vec3(0.0, 4.6 * t * t, 0.0);
          if (place.y < 0.03) { float below = 0.03 - place.y; place.y = 0.03 + abs(sin(below * 1.9)) * 0.55 * exp(-below * 0.55); }
          return place;
        }
        void main() {
          float t = uTime - aFrom.w;
          if (t < 0.0 || t > aWay.w) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vec3 tip = placeAt(t), end = placeAt(max(0.0, t - 0.05)), way = tip - end; float len = length(way);
          way = len > 0.0001 ? way / len : vec3(0.0, 1.0, 0.0);
          vec3 at = mix(tip, end, position.y), side = normalize(cross(way, cameraPosition - at) + vec3(0.00001));
          float left = 1.0 - t / aWay.w; vDepth = distance(cameraPosition, at);
          // Never thinner than about a pixel, never a bar across the picture.
          float thin = clamp(aTint.a * 0.32 * (0.4 + 0.6 * left), vDepth * uPixel, vDepth * 0.006);
          at += side * position.x * thin - way * (1.0 - position.y * 2.0) * -thin;
          gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
          vAt = position.xy;
          vTint = vec4(aTint.rgb, left * smoothstep(0.35, 1.2, vDepth));
        }`,
      fragmentShader: `${FOG.fragment}
        varying vec4 vTint; varying vec2 vAt;
        void main() {
          float across = 1.0 - vAt.x * vAt.x, along = 1.0 - vAt.y;
          vec3 color = mix(vTint.rgb, vec3(2.4, 1.9, 1.2), along * along * vTint.a * 0.55);
          gl_FragColor = vec4(color * across * along * (0.25 + vTint.a * 1.1) * smoothstep(0.0, 0.12, vTint.a) * (1.0 - fogShare() * 0.7), 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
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
  burst(x: number, y: number, z: number, count: number, speed: number, ax = 0, ay = 1, az = 0, color: readonly [number, number, number] = [1.5, 0.62, 0.14], life = 0.7): void {
    for (let made = 0; made < count; made += 1) {
      const turn = Math.random() * Math.PI * 2, up = Math.random() * 2 - 1, flat = Math.sqrt(1 - up * up), pace = speed * (0.25 + Math.random() * 0.9), hot = Math.random();
      this.add(x, y, z, Math.cos(turn) * flat * pace + ax * speed * 0.7, up * pace + ay * speed * 0.7, Math.sin(turn) * flat * pace + az * speed * 0.7, life * (0.4 + Math.random() * 0.9), color[0] + hot * 0.6, color[1] + hot * 0.4, color[2] + hot * 0.2, 0.035 + Math.random() * 0.05);
    }
  }

  /** `height` in pixels, for the thinnest line that does not flicker. */
  resize(height: number, fov: number): void {
    (this.mesh.material as THREE.ShaderMaterial).uniforms["uPixel"]!.value = (0.75 * 2 * Math.tan((fov * Math.PI) / 360)) / Math.max(1, height);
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
