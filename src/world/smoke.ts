import * as THREE from "three";
import { FOG, paperGrain, SHARED } from "./materials";

/** Smoke that borrows its colour from whatever burns or shines behind it. */
export class SmokeField {
  readonly mesh: THREE.Mesh;
  private readonly from: THREE.InstancedBufferAttribute;
  private readonly way: THREE.InstancedBufferAttribute;
  private readonly look: THREE.InstancedBufferAttribute;
  private next = 0;

  constructor(readonly size: number, cold: THREE.ColorRepresentation) {
    const attribute = () => new THREE.InstancedBufferAttribute(new Float32Array(size * 4), 4);
    this.from = attribute(); this.way = attribute(); this.look = attribute();
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.setAttribute("aFrom", this.from);
    geometry.setAttribute("aWay", this.way);
    geometry.setAttribute("aLook", this.look);
    geometry.instanceCount = size;
    const material = new THREE.ShaderMaterial({
      uniforms: { ...SHARED, uGrain: { value: paperGrain() }, uCold: { value: new THREE.Color(cold) }, ...FOG.uniforms() },
      fog: true, transparent: true, depthWrite: false,
      vertexShader: `
        attribute vec4 aFrom, aWay, aLook;
        uniform float uTime, uFire;
        uniform vec3 uFireAt, uHero;
        varying vec2 vPoint;
        varying vec3 vLight;
        varying float vSeed;
        ${FOG.vertex}
        void main() {
          float t = uTime - aFrom.w;
          if (t < 0.0 || t > aWay.w) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float part = t / aWay.w, size = aLook.x * (0.35 + 1.15 * sqrt(part));
          vec3 middle = aFrom.xyz + aWay.xyz * t;
          float turn = aLook.y * 6.28 + t * (aLook.y - 0.5) * 0.7;
          vec2 corner = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * position.xy;
          vec4 view = viewMatrix * vec4(middle, 1.0);
          view.xy += corner * size;
          gl_Position = projectionMatrix * view;
          vDepth = -view.z;
          vPoint = position.xy;
          vSeed = aLook.y;
          float near = exp(-distance(middle, uFireAt) * 0.075);
          vec3 line = uHero - cameraPosition; float on = dot(middle - cameraPosition, line) / dot(line, line);
          float clear = max(smoothstep(1.0, 3.6, length(middle - cameraPosition - line * clamp(on, 0.0, 1.0))), smoothstep(0.95, 1.2, on));
          vLight = vec3(sin(part * 3.14159) * aLook.z * mix(0.15, 1.0, clear) * smoothstep(1.2, 4.5, vDepth), near, part);
        }`,
      fragmentShader: `${FOG.fragment}
        uniform sampler2D uGrain;
        uniform vec3 uCold, uFireColor, uHaze;
        uniform float uFire;
        varying vec2 vPoint;
        varying vec3 vLight;
        varying float vSeed;
        void main() {
          float round = 1.0 - smoothstep(0.1, 1.0, length(vPoint));
          float cloud = texture2D(uGrain, vPoint * 0.13 + vSeed * 7.0 + vLight.z * 0.05).a * 0.75 + texture2D(uGrain, vPoint * 0.31 + vSeed * 3.0 - vLight.z * 0.08).a * 0.45;
          // The rim takes more than the thickest cloud can have, so that a puff never shows the edge of its square.
          float puffy = cloud - (1.0 - round) * 0.95, alpha = smoothstep(0.3, 0.38, puffy) * vLight.x;
          // Close to the fire smoke is nearly white, farther off it is amber, and in the dark it is grey. Thick parts shade themselves.
          vec3 hot = mix(mix(uHaze, uFireColor, smoothstep(0.1, 0.5, vLight.y)), vec3(1.15), smoothstep(0.5, 0.95, vLight.y));
          vec3 color = mix(uCold * 1.9 + 0.012, hot * (0.3 + vLight.y * 0.95), clamp(uFire * 1.25, 0.0, 1.0) * (0.25 + vLight.y * 0.75)) * (0.8 + 0.3 * step(0.5, puffy) + 0.25 * step(0.66, puffy));
          gl_FragColor = vec4(mix(color, fogColor, fogShare() * 0.6), alpha);
        }`,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }

  puff(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, strength = 0.5): void {
    const at = this.next * 4;
    (this.from.array as Float32Array).set([x, y, z, SHARED.uTime.value], at);
    (this.way.array as Float32Array).set([vx, vy, vz, life], at);
    (this.look.array as Float32Array).set([size, Math.random(), strength, 0], at);
    this.next = (this.next + 1) % this.size;
    for (const attribute of [this.from, this.way, this.look]) attribute.needsUpdate = true;
  }

  set cold(color: THREE.Color) { (this.mesh.material as THREE.ShaderMaterial).uniforms["uCold"]!.value.copy(color); }
}
