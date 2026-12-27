import * as THREE from "three";
import type { Palette } from "../data/palettes";
import { SHARED } from "./materials";

/** The dome of the sky, painted in two colours. Rocket smoke warms it from below. */
export class Sky {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  readonly top: THREE.Color;
  readonly low: THREE.Color;

  constructor(palette: Palette) {
    this.top = new THREE.Color(palette.skyTop);
    this.low = new THREE.Color(palette.skyLow);
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 14), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { uTop: { value: this.top }, uLow: { value: this.low }, uFire: SHARED.uFire, uHaze: SHARED.uHaze, uStars: { value: 1 } },
      vertexShader: "varying vec3 vWay; void main() { vWay = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `varying vec3 vWay; uniform vec3 uTop, uLow, uHaze; uniform float uFire, uStars;
        void main() {
          float up = clamp(vWay.y, 0.0, 1.0);
          vec3 color = mix(uLow, uTop, smoothstep(0.0, 0.48, up + 0.03));
          vec2 cell = floor(vWay.xz / (abs(vWay.y) + 0.2) * 110.0); vec2 inCell = fract(vWay.xz / (abs(vWay.y) + 0.2) * 110.0) - 0.5; float star = step(0.9975, fract(sin(dot(cell, vec2(12.98, 78.23))) * 43758.5)) * (1.0 - smoothstep(0.1, 0.3, length(inCell)));
          color += star * uStars * 0.7 * smoothstep(0.2, 0.6, up) * (1.0 - uFire);
          color = mix(color, uHaze * (0.35 + 0.5 * uFire), uFire * (0.75 - up * 0.45));
          gl_FragColor = vec4(color, 1.0);
        }`,
    }));
    this.mesh.renderOrder = -10;
    this.mesh.frustumCulled = false;
  }

  set stars(value: number) { this.mesh.material.uniforms["uStars"]!.value = value; }
}
