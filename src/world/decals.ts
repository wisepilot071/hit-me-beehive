import * as THREE from "three";
import { COLOR } from "../data/palettes";
import { FOG, paperGrain, SHARED } from "./materials";

export const DECAL = { focus: 1, shadow: 2, ring: 3, gold: 4, damp: 5, board: 6, dud: 7, fireball: 8 } as const;
const MOST = 26;

/** Marks on the ground: where rockets will land, shadows of falling things, rings to stand in, puddles of sickness. */
export class Decals {
  readonly mesh: THREE.InstancedMesh;
  private readonly look: THREE.InstancedBufferAttribute;
  private readonly matrix = new THREE.Matrix4();
  private readonly place = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly size = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private count = 0;

  constructor() {
    const geometry = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
    geometry.setAttribute("aLook", this.look);
    this.mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
      uniforms: { uTime: SHARED.uTime, uGrain: { value: paperGrain() }, uGold: { value: new THREE.Color(COLOR.gold) }, uSick: { value: new THREE.Color(COLOR.sick) }, uFlame: { value: new THREE.Color(COLOR.tracer) }, ...FOG.uniforms() },
      fog: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      vertexShader: `attribute vec3 aLook; varying vec2 vAt; varying vec3 vLook; ${FOG.vertex} void main() { vAt = position.xz; vLook = aLook; vec4 view = viewMatrix * instanceMatrix * vec4(position, 1.0); vDepth = -view.z; gl_Position = projectionMatrix * view; }`,
      fragmentShader: `${FOG.fragment} uniform float uTime; uniform sampler2D uGrain; uniform vec3 uGold, uSick, uFlame; varying vec2 vAt; varying vec3 vLook;
        void main() {
          float kind = vLook.x, power = vLook.y, part = vLook.z, far = length(vAt), angle = atan(vAt.y, vAt.x);
          float rough = texture2D(uGrain, vAt * 0.35 + part).b - 0.5, soft = 1.0 - smoothstep(0.0, 1.0, far);
          vec3 color = vec3(0.0); float alpha = 0.0;
          if (kind < 1.5) { float ticks = step(0.5, fract(angle * 2.546 + uTime * 0.6)); float ring = smoothstep(0.05, 0.0, abs(far - 0.86 + rough * 0.05)) * ticks; color = uFlame * (1.5 * soft + 1.7 * ring); alpha = (soft * soft * 0.6 + ring * 0.85) * power; }
          else if (kind < 2.5) { color = vec3(0.02, 0.008, 0.008); float edge = smoothstep(1.0, 0.55, far + rough * 0.25); alpha = edge * 0.72 * power; color += uFlame * 0.5 * smoothstep(0.07, 0.0, abs(far - 0.88)) ; }
          else if (kind < 3.5) { float ring = smoothstep(0.06, 0.0, abs(far - 0.9 + rough * 0.04)); float fill = step(far, 0.86) * step((angle + 3.14159) / 6.28318, part); color = mix(uGold * 1.6, vec3(1.8, 1.2, 0.5), fill); alpha = (ring * 0.95 + fill * 0.35 + soft * 0.14) * power; }
          else if (kind < 4.5) { float wave = fract(uTime * 0.9); float ring = smoothstep(0.08, 0.0, abs(far - wave)) * (1.0 - wave) + smoothstep(0.04, 0.0, abs(far - 0.3)); color = uGold * 2.4; alpha = ring * power; }
          else if (kind < 5.5) { float swirl = texture2D(uGrain, vAt * 0.28 + vec2(uTime * 0.03, -uTime * 0.02)).b * 0.6 + texture2D(uGrain, vAt * 0.7 - uTime * 0.05).r * 0.4; float rim = far + (swirl - 0.5) * 0.62; float body = 1.0 - smoothstep(0.7, 0.8, rim), edge = smoothstep(0.62, 0.76, rim) * body; color = mix(vec3(0.006, 0.012, 0.014), uSick * 1.25, edge); alpha = body * (0.88 + edge * 0.12) * power; }
          else if (kind < 6.5) { vec2 box = abs(vAt) + rough * 0.06; float body = 1.0 - smoothstep(0.9, 0.98, max(box.x, box.y)); color = vec3(0.015, 0.005, 0.005) + vec3(1.3, 0.2, 0.05) * smoothstep(0.86, 0.94, max(box.x, box.y)) * part; alpha = body * power * 0.85; }
          else if (kind > 7.5) {
            // Stand in the inner ring. The outer one closes on it at the moment the fire lands.
            float home = smoothstep(0.05, 0.0, abs(far - 0.5 + rough * 0.03)), closing = smoothstep(0.045, 0.0, abs(far - mix(0.97, 0.5, part)));
            float fill = step(far, 0.5) * (0.22 + 0.4 * part), arrows = step(0.62, fract(angle * 1.2732)) * smoothstep(0.52, 0.56, far) * step(far, 0.56 + (1.0 - part) * 0.3);
            color = mix(vec3(0.95, 0.2, 0.02), vec3(1.15, 0.46, 0.05), part); alpha = clamp(home + closing + fill + arrows * 0.3, 0.0, 1.0) * power;
          }
          else { float ring = smoothstep(0.05, 0.0, abs(far - 0.9)); color = vec3(0.3, 0.55, 1.5); alpha = (ring * (0.5 + 0.5 * sin(uTime * 18.0)) + soft * 0.4) * power; }
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(mix(color, fogColor, fogShare() * 0.8), alpha);
        }`,
    }), MOST);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  begin(): void { this.count = 0; }

  add(kind: number, x: number, z: number, width: number, depth: number, power: number, part = 0, yaw = 0, y = 0.3): void {
    if (this.count >= MOST || power <= 0.01) return;
    this.mesh.setMatrixAt(this.count, this.matrix.compose(this.place.set(x, y, z), this.turn.setFromAxisAngle(this.up, yaw), this.size.set(width, 1, depth)));
    this.look.setXYZ(this.count, kind, power, part);
    this.count += 1;
  }

  end(): void {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.look.needsUpdate = true;
  }
}

/** The beat: a ring of light on the ground that closes on every drumbeat. */
export class BeatRing {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private flash = 0;
  private bad = 0;

  constructor() {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 8.4).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6,
      uniforms: { uPhase: { value: 0 }, uShow: { value: 1 }, uFlash: { value: 0 }, uBad: { value: 0 }, uWindow: { value: 0.18 }, uChain: { value: 0 } },
      vertexShader: "varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `varying vec2 vAt; uniform float uPhase, uShow, uFlash, uBad, uWindow, uChain;
        float line(float far, float at, float wide) { return smoothstep(wide, 0.0, abs(far - at)); }
        void main() {
          float far = length(vAt), until = 1.0 - uPhase, near = min(until, uPhase);
          float home = line(far, 2.25, 0.07), closing = line(far, 2.25 + until * 1.8, 0.06 + until * 0.05) * smoothstep(1.0, 0.75, until);
          float ready = smoothstep(uWindow, uWindow * 0.4, near);
          vec3 gold = vec3(1.05, 0.58, 0.14), color = gold * (home * (0.18 + ready * 0.6 + uChain * 0.15) + closing * 0.6);
          color += gold * uFlash * line(far, 2.25 + (1.0 - uFlash) * 1.2, 0.18) * 0.9;
          color = mix(color, vec3(0.85, 0.12, 0.08) * (home + closing), uBad);
          float ticks = step(0.5, fract(atan(vAt.y, vAt.x) * 4.7746)) * line(far, 2.52, 0.05) * uChain;
          gl_FragColor = vec4((color + gold * ticks) * uShow, 1.0);
        }`,
    }));
    this.mesh.renderOrder = 3;
  }

  tap(good: boolean): void { if (good) { this.flash = 1; this.bad = 0; } else { this.bad = 1; } }

  update(dt: number, phase: number, show: number, window: number, chain: number): void {
    this.flash = Math.max(0, this.flash - dt * 3.2);
    this.bad = Math.max(0, this.bad - dt * 2.6);
    const uniforms = this.mesh.material.uniforms, shown = uniforms["uShow"]!;
    shown.value += (show - shown.value) * Math.min(1, dt * 6);
    uniforms["uPhase"]!.value = phase;
    uniforms["uFlash"]!.value = this.flash;
    uniforms["uBad"]!.value = this.bad;
    uniforms["uWindow"]!.value = window;
    uniforms["uChain"]!.value = chain;
  }
}
