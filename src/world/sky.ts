import * as THREE from "three";
import { paperGrain, SHARED } from "./materials";

/** The sky of a clear summer night: deep blue above, a last band of pink, drawn clouds with bright edges, stars and a large moon. */
export class Sky {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor() {
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(330, 40, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { uTime: SHARED.uTime, uGrain: { value: paperGrain() }, uFire: SHARED.uFire, uTint: SHARED.uFireColor },
      vertexShader: "varying vec3 vWay; void main() { vWay = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `varying vec3 vWay; uniform float uTime, uFire; uniform vec3 uTint; uniform sampler2D uGrain;
        float puff(vec2 p) { return texture2D(uGrain, p).a * 0.6 + texture2D(uGrain, p * 2.7 + 0.3).a * 0.28 + texture2D(uGrain, p * 6.1).a * 0.12; }
        void main() {
          float up = vWay.y; vec3 color = mix(vec3(0.96, 0.5, 0.62), vec3(0.4, 0.42, 0.92), smoothstep(-0.02, 0.17, up)); color = mix(color, vec3(0.1, 0.2, 0.66), smoothstep(0.12, 0.42, up)); color = mix(color, vec3(0.035, 0.07, 0.34), smoothstep(0.36, 0.95, up));
          vec2 cell = vWay.xz / (abs(up) + 0.25) * 60.0, id = floor(cell), q = fract(cell) - 0.5; float lot = fract(sin(dot(id, vec2(12.98, 78.23))) * 43758.5);
          color += step(0.985, lot) * smoothstep(0.16 * lot, 0.02, length(q)) * smoothstep(0.18, 0.4, up) * (0.7 + 0.3 * sin(uTime * 2.0 + lot * 90.0)) * 1.2;
          vec3 moon = normalize(vec3(-0.45, 0.42, -0.78)); float near = dot(vWay, moon); color += vec3(0.5, 0.62, 1.0) * pow(max(near, 0.0), 60.0) * 0.5; float disc = smoothstep(0.9968, 0.9972, near); color = mix(color, vec3(1.0, 0.97, 0.86) * (1.02 - 0.12 * step(0.55, puff(vWay.xy * 3.0))), disc);
          // Heaps of cloud: a flat shade, a flat light and a bright rim.
          float angle = atan(vWay.x, vWay.z); vec2 sky = vec2(angle * 0.32 + uTime * 0.0012, up * 0.95); float heap = puff(sky) + 0.22 - abs(up - 0.17) * 2.1, lit = puff(sky + vec2(0.012, -0.02)) + 0.22 - abs(up - 0.19) * 2.1;
          float body = smoothstep(0.5, 0.515, heap); vec3 cloud = mix(vec3(0.42, 0.36, 0.82), vec3(0.98, 0.66, 0.84), step(lit, heap - 0.012)); cloud = mix(cloud, vec3(1.0, 0.9, 0.93), step(lit, heap - 0.045)); color = mix(color, cloud, body * smoothstep(-0.01, 0.05, up) * 0.95);
          color += uTint * uFire * 0.12 * smoothstep(0.5, 0.0, up);
          gl_FragColor = vec4(color, 1.0);
        }`,
    }));
    this.mesh.renderOrder = -10;
    this.mesh.frustumCulled = false;
  }
}
