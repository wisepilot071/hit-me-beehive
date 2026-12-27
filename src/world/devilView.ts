import * as THREE from "three";
import { People } from "../characters/people";
import { TOWERS } from "../data/town";
import type { Night } from "../rules/night";
import { auraMesh, crownMesh, sealMesh, wingsMesh } from "./heroGear";
import type { Lightning } from "./lightning";
import { SHARED } from "./materials";
import type { SmokeField } from "./smoke";
import { Scarf } from "./scarf";
import type { SparkField } from "./sparks";

/** Each devil is larger than the one before. */
const SIZES = [1.75, 1.85, 1.95, 2.05, 2.2, 2.25, 2.35, 2.7];

/** A sickness devil: horned, black as ink, with burning cracks in the colour of its tower. It bursts out of the fire and falls back into light. */
export class DevilView {
  readonly group = new THREE.Group();
  private readonly marks = { uMark: { value: new THREE.Color() }, uMarks: { value: 1 }, uHorns: { value: 1 } };
  private readonly people = new People([{ coat: "#1C1830", helmet: "#15122A", cape: "#241D42", size: 2 }], 1.4, true, this.marks);
  private readonly aura = auraMesh(1.9, 5.6);
  private readonly seal = sealMesh();
  private readonly wings = wingsMesh();
  private readonly crown = crownMesh();
  private readonly tails = [-1, 1].map((side) => new Scarf("#1C1830", 0.22, side * 2.2));
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private seen = 0;
  private last = { x: 0, z: 0, yaw: 0 };
  /** 1 to 0 after the last blow. */
  private falling = 0;

  constructor() {
    this.group.add(this.people.mesh, this.aura, this.seal, this.wings, this.crown, ...this.tails.map(({ mesh }) => mesh));
    this.group.visible = false;
  }

  /** The last blow: it breaks into light. */
  fall(sparks: SparkField, smoke: SmokeField): void {
    this.falling = 1;
    const { x, z } = this.last, { r, g, b } = this.marks.uMark.value;
    sparks.burst(x, 2.4, z, 340, 15, 0, 0.7, 0, [r * 1.6 + 0.3, g * 1.6 + 0.3, b * 1.6 + 0.3], 2.2);
    for (let puff = 0; puff < 12; puff += 1) smoke.puff(x + Math.sin(puff) * 1.4, 1 + (puff % 4) * 0.8, z + Math.cos(puff) * 1.4, Math.sin(puff) * 2, 1.4, Math.cos(puff) * 2, 2.4, 1.8, 0.5);
  }

  update(night: Night, dt: number, camera: THREE.Vector3, lightning: Lightning, sparks: SparkField): void {
    const { devil, tower } = night, time = SHARED.uTime.value, color = TOWERS[tower]!.color, size = SIZES[tower]!;
    this.falling = Math.max(0, this.falling - dt * 0.9);
    const wanted = devil ? 1 : this.falling;
    this.seen += (wanted - this.seen) * Math.min(1, dt * 3.2);
    // A beaten devil never stands in front of the picture of the winner.
    if (!devil && Math.hypot(camera.x - this.last.x, camera.z - this.last.z) < 4) this.seen = 0;
    this.group.visible = this.seen > 0.02;
    if (!this.group.visible) return;
    if (devil) { this.last = { x: devil.x, z: devil.z, yaw: devil.yaw }; this.marks.uMark.value.set(color); this.people.dress(0, { size }); }
    const { x, z, yaw } = this.last, rising = night.phase === "wake" ? Math.min(1, night.phaseTime / 2) : 1, float = 0.35 + Math.sin(time * 1.9) * 0.18, dizzy = devil && devil.dizzy > 0 ? 1 : 0, y = float * rising + (this.falling > 0 && !devil ? -1.6 * (1 - this.falling) : 0), hurt = devil ? 1 - devil.life / devil.full : 1;
    this.marks.uMarks.value = 0.75 + hurt * 0.5 + dizzy * 0.8;
    this.people.pose(0, { x: x + (dizzy ? Math.sin(time * 50) * 0.08 : 0), y, z, yaw, walk: time * 2, stride: 0.12, lean: dizzy ? -0.35 : 0.12, crouch: dizzy ? 0.6 : 0.18, arms: dizzy ? "ears" : (devil?.cast ?? 1) < 0.5 || night.phase === "wake" ? "panic" : "shield", wear: 0, burn: 0, time });
    const high = y + 1.62 * size, ahead = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
    this.aura.visible = this.seal.visible = true;
    this.aura.position.set(x, 0, z); this.aura.scale.setScalar(size / 2.1); this.aura.material.uniforms["uColor"]!.value.set(color); this.aura.material.uniforms["uPower"]!.value = this.seen * (0.7 + hurt * 0.4);
    this.seal.position.set(x, 0.14, z); this.seal.scale.setScalar(3.4 * this.seen * (night.phase === "wake" ? 1 + (1 - rising) : 1)); this.seal.material.uniforms["uColor"]!.value.set(color); this.seal.material.uniforms["uPower"]!.value = this.seen; this.seal.material.uniforms["uPoints"]!.value = 5 + (tower % 4);
    // The later devils have wings, and the last one wears the crown.
    this.wings.visible = tower === 5 || tower === 7; this.wings.position.set(x, y + 0.4, z); this.wings.scale.setScalar(size * 0.95); this.wings.rotation.y = yaw; this.wings.material.uniforms["uColor"]!.value.set(color); this.wings.material.uniforms["uPower"]!.value = this.seen;
    this.crown.visible = tower === 7 && devil !== null; this.crown.position.set(x, high + 0.33, z); this.crown.scale.setScalar(size); this.crown.rotation.y = yaw;
    this.from.set(x - ahead.x * 0.2, y + 1.36 * size, z - ahead.z * 0.2);
    for (const tail of this.tails) { tail.color.set("#1C1830"); tail.update(this.from, yaw, time, dt); }
    for (let arc = 0; arc < (dizzy ? 8 : 3); arc += 1) { const a = time * 11 + arc * 2, r = 0.9 * size * 0.6; lightning.arc(this.from.set(x + Math.sin(a) * r, y + 0.4 + (arc % 4) * 0.8, z + Math.cos(a) * r), this.to.set(x + Math.sin(a + 2) * r * 1.4, y + 1.2 + (arc % 4) * 0.8, z + Math.cos(a + 2) * r * 1.4), color, 0.07, 0.5, this.seen, camera, time); }
    if (night.phase === "wake" && Math.random() < dt * 60) sparks.burst(x + (Math.random() - 0.5) * 4, 0.2, z + (Math.random() - 0.5) * 4, 3, 7, 0, 1.6, 0, [this.marks.uMark.value.r * 1.8, this.marks.uMark.value.g * 1.8, this.marks.uMark.value.b * 1.8], 1);
  }
}
