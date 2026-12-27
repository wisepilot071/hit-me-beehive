import * as THREE from "three";
import { FIREBALL } from "../data/patterns";
import { fireballAt } from "../rules/fireballs";
import type { RouteState } from "../rules/state";
import { DECAL, type Decals } from "./decals";
import { paperGrain, SHARED } from "./materials";
import type { SmokeField } from "./smoke";
import type { SparkField } from "./sparks";

const MOST = 12;

/** Draws the big balls of fire: a burning core, a long torn tail, and a ring on the ground that closes until they land. */
export class FireballView {
  readonly mesh: THREE.InstancedMesh;
  private readonly look: THREE.InstancedBufferAttribute;
  private readonly matrix = new THREE.Matrix4();
  private readonly behind = new THREE.Vector3();
  private owed = 0;

  constructor() {
    const geometry = new THREE.PlaneGeometry(1, 1);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
    geometry.setAttribute("aTail", this.look);
    this.mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
      uniforms: { uTime: SHARED.uTime, uGrain: { value: paperGrain() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      // The quad lies along the flight and turns its flat side to the camera.
      vertexShader: `attribute vec4 aTail; varying vec2 vAt; varying float vSeed;
        void main() {
          vec3 head = instanceMatrix[3].xyz, way = aTail.xyz; float len = length(way); way /= max(len, 0.001);
          vec3 side = normalize(cross(way, normalize(cameraPosition - head)));
          vAt = vec2(position.x * 2.0, position.y + 0.5); vSeed = aTail.w;
          float along = mix(3.0, -len * 1.25, 1.0 - vAt.y);
          vec3 place = head + way * along + side * position.x * 7.4;
          gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
        }`,
      fragmentShader: `varying vec2 vAt; varying float vSeed; uniform float uTime; uniform sampler2D uGrain;
        void main() {
          // y runs from the end of the tail (0) to the tip (1).
          float tail = 1.0 - vAt.y, wide = mix(0.42, 0.06, pow(tail, 0.7));
          float torn = texture2D(uGrain, vec2(vAt.x * 0.22 + vSeed, vAt.y * 0.55 + uTime * 1.5)).b * 0.7 + texture2D(uGrain, vec2(vAt.x * 0.6 - vSeed, vAt.y * 1.4 + uTime * 2.4)).r * 0.3;
          float across = abs(vAt.x) / wide, flame = smoothstep(1.0, 0.15, across + (torn - 0.5) * (0.6 + tail * 2.2)) * (1.0 - pow(tail, 1.5));
          float core = smoothstep(0.34, 0.0, length(vec2(vAt.x, (vAt.y - 0.84) * 2.1)));
          float halo = smoothstep(1.0, 0.0, length(vec2(vAt.x, (vAt.y - 0.84) * 2.3))) * 0.28;
          vec3 color = mix(vec3(1.9, 0.26, 0.03), vec3(2.2, 0.95, 0.16), flame * (1.0 - tail)) * flame * 1.6 + vec3(2.8, 2.1, 1.1) * core + vec3(1.7, 0.42, 0.06) * halo;
          // Nothing may reach the border of the picture, or its edge would show.
          float border = smoothstep(1.0, 0.62, abs(vAt.x)) * smoothstep(0.0, 0.2, vAt.y) * smoothstep(1.0, 0.94, vAt.y);
          gl_FragColor = vec4(color * border * 0.72, 1.0);
        }`,
    }), MOST);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
  }

  update(state: RouteState, decals: Decals, sparks: SparkField, smoke: SmokeField, dt: number): void {
    const { fireballs } = state;
    this.owed += dt * 70;
    const drops = Math.floor(this.owed);
    this.owed -= drops;
    this.mesh.count = Math.min(MOST, fireballs.length);
    fireballs.slice(0, MOST).forEach((ball, index) => {
      const now = fireballAt(ball), earlier = fireballAt({ ...ball, age: Math.max(0, ball.age - 0.42) }), part = ball.age / ball.flight;
      this.mesh.setMatrixAt(index, this.matrix.makeTranslation(now.x, now.y, now.z));
      this.behind.set(now.x - earlier.x, now.y - earlier.y, now.z - earlier.z);
      if (this.behind.length() < 0.6) this.behind.set(0, 0.6, 0);
      this.look.setXYZW(index, this.behind.x, this.behind.y, this.behind.z, (ball.fromX * 0.37 + ball.x * 0.11) % 1);
      for (let drop = 0; drop < drops; drop += 1) sparks.burst(now.x, now.y, now.z, 1, 2.6, 0, 0.1, 0, [1.9, 0.6, 0.1], 0.9);
      if (Math.random() < dt * 14) smoke.puff(earlier.x, earlier.y, earlier.z, 0, 0.5, 0, 1.3, 1.5, 0.4);
      decals.add(DECAL.fireball, ball.x, ball.z, FIREBALL.reach * 1.9, FIREBALL.reach * 1.9, 0.55 + part * 0.45, part);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.look.needsUpdate = true;
  }
}
