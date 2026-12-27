import * as THREE from "three";
import type { Spot } from "../rules/geometry";
import { COLOR } from "../data/palettes";
import { Folder } from "./folder";
import { paperGrain, paperMaterial, SHARED } from "./materials";

/** Paper-money fires: a ring of bricks, a low orange fire. A banked fire burns lower. */
export class MoneyFires {
  readonly group = new THREE.Group();
  private readonly power: THREE.InstancedBufferAttribute;

  constructor(readonly spots: readonly Spot[]) {
    const folder = new Folder(), sheets = 3;
    for (const { x, z } of spots) {
      for (let brick = 0; brick < 13; brick += 1) { const angle = (brick / 13) * Math.PI * 2; folder.box(x + Math.sin(angle) * 0.72, 0, z + Math.cos(angle) * 0.72, 0.3, 0.17, 0.16, brick % 3 ? "#7A3A2A" : "#5C2A20", { yaw: angle, crook: 0.025 }); }
      for (let note = 0; note < 16; note += 1) folder.box(x + (Math.random() - 0.5) * 0.9, 0.03 + Math.random() * 0.12, z + (Math.random() - 0.5) * 0.9, 0.2, 0.012, 0.14, note % 2 ? COLOR.gold : "#D9B45A", { yaw: Math.random() * 6, pitch: Math.random() - 0.5, glow: 0.7 });
    }
    if (spots.length > 0) this.group.add(folder.mesh(paperMaterial(), false));
    const geometry = new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0), count = Math.max(1, spots.length * sheets), powers = new Float32Array(count * 2);
    this.power = new THREE.InstancedBufferAttribute(powers, 2);
    geometry.setAttribute("aPower", this.power);
    const flames = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
      uniforms: { uTime: SHARED.uTime, uGrain: { value: paperGrain() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: "attribute vec2 aPower; varying vec2 vUv2, vPower; void main() { vUv2 = uv; vPower = aPower; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform float uTime; uniform sampler2D uGrain; varying vec2 vUv2, vPower;
        void main() {
          vec2 p = vUv2; float up = p.y, wob = texture2D(uGrain, vec2(p.x * 0.35 + vPower.y, up * 0.3 - uTime * 0.55)).b - 0.5;
          float across = abs(p.x - 0.5 + wob * up * 0.75) * 2.0, tall = 0.45 + vPower.x * 0.55;
          float tongue = texture2D(uGrain, vec2(p.x * 0.8 + vPower.y * 3.0, up * 0.42 - uTime * 0.8)).b;
          float body = smoothstep(0.0, 0.42, (1.0 - across) - up / tall * 0.9 + (tongue - 0.45) * 0.85) * smoothstep(0.0, 0.06, up);
          vec3 color = mix(vec3(1.7, 0.36, 0.05), vec3(2.0, 1.25, 0.42), smoothstep(0.25, 1.0, body) * (1.0 - up));
          gl_FragColor = vec4(color * body * (0.4 + vPower.x * 0.7), 1.0);
        }`,
    }), count);
    const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    spots.forEach((spot, index) => {
      for (let sheet = 0; sheet < sheets; sheet += 1) {
        flames.setMatrixAt(index * sheets + sheet, matrix.compose(new THREE.Vector3(spot.x, 0.06, spot.z), turn.setFromAxisAngle(up, (sheet * Math.PI) / sheets + 0.3), new THREE.Vector3(1.5, 1.75, 1)));
        powers.set([1, sheet * 0.37 + index * 0.21], (index * sheets + sheet) * 2);
      }
    });
    flames.count = spots.length * sheets;
    flames.frustumCulled = false;
    flames.renderOrder = 4;
    this.group.add(flames);
  }

  /** `power` 0 is embers, 1 a full fire. */
  set(index: number, power: number): void {
    for (let sheet = 0; sheet < 3; sheet += 1) this.power.setX(index * 3 + sheet, power);
    this.power.needsUpdate = true;
  }
}
