import * as THREE from "three";
import { People, type Arms } from "../characters/people";
import { OUTFITS } from "../data/palettes";
import { POWER, TOWERS, type PowerId } from "../data/town";
import { distance } from "../rules/geometry";
import type { Night } from "../rules/night";
import type { Runner } from "../rules/runner";
import type { Blaze } from "./blaze";
import { auraMesh, crownMesh, orbMesh, sealMesh, swordMesh, wingsMesh } from "./heroGear";
import type { Lightning } from "./lightning";
import { SHARED } from "./materials";
import { Scarf } from "./scarf";
import type { SmokeField } from "./smoke";
import type { SparkField } from "./sparks";

export const colorOf = (power: PowerId): string => TOWERS.find((tower) => tower.power === power)!.color;

/** The player: white and blue armour, a crest, two long scarf ends, and everything the powers do to the body. */
export class Hero {
  readonly group = new THREE.Group();
  readonly light = new THREE.PointLight("#8FC4FF", 0, 11, 1.6);
  private readonly marks = { uMark: { value: new THREE.Color("#3FA9FF") }, uMarks: { value: 0 }, uHorns: { value: 0 }, uMight: { value: 0 }, uArmour: { value: 0 } };
  private readonly people = new People([{ ...OUTFITS[0], size: 1 }], 1.7, true, this.marks);
  private readonly scarves = [new Scarf("#FF4F6E", 0.075, 1), new Scarf("#FF4F6E", 0.06, -1)];
  private readonly aura = auraMesh(0.95, 3.1);
  private readonly seal = sealMesh();
  private readonly orb = orbMesh();
  private readonly wings = wingsMesh();
  private readonly sword = swordMesh();
  private readonly crown = crownMesh();
  private readonly head = new THREE.Matrix4();
  private readonly spot = new THREE.Vector3();
  private readonly hand = new THREE.Vector3();
  private readonly other = new THREE.Vector3();
  private readonly ghosts = new People(Array.from({ length: 5 }, () => ({ coat: "#9FD0FF", helmet: "#2E5BE8", cape: "#FFFFFF", size: 1.08 })), 0.6, true, { uMark: { value: new THREE.Color("#5CC8FF") }, uMarks: { value: 1 }, uHorns: { value: 0 } });
  private readonly trail: { x: number; y: number; z: number; yaw: number; walk: number; age: number }[] = [];
  private walk = 0;
  private stride = 0;
  private power = 0;
  private devil = 0;
  /** Powers the clothes already show, and how strong the body has become, 0 to 1. */
  private level = -1;
  private might = 0;
  /** 1 during the ceremony in which a power enters the body. */
  rite = 0;

  constructor() {
    this.group.add(this.people.mesh, this.ghosts.mesh, ...this.scarves.map(({ mesh }) => mesh), this.aura, this.seal, this.orb, this.wings, this.sword, this.crown, this.light);
  }

  /** A flash leaves pictures of the runner behind. */
  flash(runner: Runner): void { for (let ghost = 0; ghost < 3; ghost += 1) this.trail.push({ x: runner.x + runner.flashX * ghost * 2.4, y: runner.y, z: runner.z + runner.flashZ * ghost * 2.4, yaw: Math.atan2(-runner.flashX, -runner.flashZ), walk: ghost * 1.2, age: -ghost * 0.035 }); }

  hide(on: boolean): void { this.group.visible = !on; }

  update(night: Night, dt: number, camera: THREE.Vector3, blaze: Blaze, smoke: SmokeField, sparks: SparkField, lightning: Lightning): void {
    const { player } = night, time = SHARED.uTime.value, using = this.rite > 0 ? night.def.power : player.using, riding = player.bike >= 0, pace = Math.hypot(player.vx, player.vz), color = using ? colorOf(using) : player.powers.length > 0 ? colorOf(player.powers[player.chosen]!) : "#5CC8FF";
    this.power += ((using ? 1 : 0) - this.power) * Math.min(1, dt * 7);
    this.devil += ((using === "devil" || using === "crown" ? 1 : 0) - this.devil) * Math.min(1, dt * 5);
    this.stride += ((riding || player.y > 0.05 ? 0 : Math.min(1.2, pace / 6.2)) - this.stride) * Math.min(1, dt * 12);
    this.walk += dt * (2 + pace * 1.75);
    this.becomeStronger(player.powers.length, dt);
    const charged = night.charge > 0 ? Math.min(1, night.charge / 12) * 0.5 : 0;
    this.marks.uMark.value.lerp(new THREE.Color(color), Math.min(1, dt * 6));
    // Every power that was won leaves a faint mark on the body for the rest of the night.
    this.marks.uMarks.value = Math.max(this.power, Math.min(0.5, player.powers.length * 0.065), charged);
    this.marks.uHorns.value = this.devil;
    const arms: Arms = riding ? "ride" : this.rite > 0 ? "wave" : using === "devil" || using === "crown" ? "blade" : using === "orb" || using === "thunder" ? "charge" : using === "still" || using === "heal" ? "seal" : "rest";
    const lift = this.rite > 0 ? Math.sin(Math.min(1, this.rite) * Math.PI * 0.5) * 0.9 : 0, matrix = this.people.pose(0, { x: player.x, y: player.y + (riding ? 0.32 : 0) + lift, z: player.z, yaw: player.yaw, walk: this.walk, stride: this.stride, lean: riding ? 0.25 : this.stride * 0.26 + (player.flash > 0 ? 0.6 : 0), crouch: riding ? 0.85 : player.y > 0.05 ? 0.25 : 0, arms, wear: player.wear, burn: player.burn, time });
    this.head.copy(matrix); this.spot.setFromMatrixPosition(matrix);
    const { spot } = this, bodyX = player.x, bodyZ = player.z, y = player.y + lift, rightX = Math.cos(player.yaw), rightZ = -Math.sin(player.yaw), aheadX = -Math.sin(player.yaw), aheadZ = -Math.cos(player.yaw);
    this.other.set(spot.x, spot.y - 0.2, spot.z);
    for (const scarf of this.scarves) { scarf.color.set(this.devil > 0.5 ? "#231A38" : "#FF4F6E"); scarf.update(this.other, player.yaw, time, dt); }
    // The hand that holds the power, low and behind as in a sprint.
    this.hand.set(bodyX + rightX * 0.42 + aheadX * -0.3, y + 0.88, bodyZ + rightZ * 0.42 + aheadZ * -0.3);
    this.show(using, color, bodyX, y, bodyZ, dt);
    this.sword.visible = player.powers.includes("devil") || using === "devil";
    if (this.sword.visible) {
      if (this.devil > 0.4) { const swing = Math.sin(time * 9) * 0.5; this.sword.position.set(bodyX + aheadX * 0.38 + rightX * 0.1, y + 1.42, bodyZ + aheadZ * 0.38 + rightZ * 0.1); this.sword.rotation.set(-0.35 + swing, player.yaw, -0.5 - swing * 0.6, "YXZ"); }
      else { this.sword.position.set(bodyX - aheadX * 0.26 - rightX * 0.34, y + 0.72, bodyZ - aheadZ * 0.26 - rightZ * 0.34); this.sword.rotation.set(this.stride * -0.2, player.yaw, -0.62, "YXZ"); }
    }
    this.crown.visible = player.powers.includes("crown") || using === "crown";
    if (this.crown.visible) { this.crown.position.set(spot.x, spot.y + 0.17, spot.z); this.crown.rotation.y = player.yaw; }
    this.arcs(night, using, color, y, camera, lightning, time);
    this.flames(player, y, blaze, smoke, sparks, dt);
    this.ghostly(dt, using === "rush" && pace > 3, player);
    this.light.color.set(this.power > 0.3 ? color : "#A8CCFF"); this.light.position.set(bodyX - aheadX * 0.8, y + 2.1, bodyZ - aheadZ * 0.8); this.light.intensity = 4 + this.power * 7;
  }

  /** Every won level: new colours, broader shoulders, a bigger body, and armour from the first one on. */
  private becomeStronger(level: number, dt: number): void {
    const { marks, people } = this, first = this.level < 0, ease = first ? 1 : Math.min(1, dt * 1.4);
    if (level !== this.level) { this.level = level; people.dress(0, OUTFITS[level]!); }
    this.might += (Math.sqrt(level / TOWERS.length) - this.might) * ease;
    marks.uMight.value = this.might; marks.uArmour.value += ((level > 0 ? 1 + this.might * 0.12 : 0) - marks.uArmour.value) * ease;
    people.dress(0, { size: 1 + this.might * 0.36 });
    this.sword.scale.setScalar(1 + this.might * 0.2);
  }

  private show(using: PowerId | null, color: string, x: number, y: number, z: number, dt: number): void {
    const { aura, seal, orb, wings, power } = this, time = SHARED.uTime.value;
    aura.visible = seal.visible = power > 0.03;
    aura.position.set(x, y, z); aura.material.uniforms["uColor"]!.value.set(color); aura.material.uniforms["uPower"]!.value = power;
    seal.position.set(x, 0.12, z); seal.scale.setScalar((using === "still" ? 6 : using === "orb" ? 4.5 : 2.4) * (0.6 + power * 0.4)); seal.material.uniforms["uColor"]!.value.set(color); seal.material.uniforms["uPower"]!.value = power; seal.material.uniforms["uPoints"]!.value = using === "still" ? 12 : using === "devil" ? 5 : using === "heal" ? 8 : 6;
    orb.visible = using === "orb" || using === "heal";
    if (orb.visible) { orb.position.copy(this.hand); if (using === "heal") orb.position.set(x, y + 1.2, z); orb.scale.setScalar((using === "orb" ? 0.36 : 0.22) * (1 + Math.sin(time * 14) * 0.06)); orb.material.uniforms["uColor"]!.value.set(color); }
    const flying = using === "phoenix" || using === "crown", open = wings.material.uniforms["uPower"]!; open.value += ((flying ? 1 : 0) - open.value) * Math.min(1, dt * 6);
    wings.visible = open.value > 0.03; wings.position.set(x, y, z); wings.rotation.y = this.yaw; wings.material.uniforms["uColor"]!.value.set(flying && using === "crown" ? "#FFB43C" : "#FF6A1A");
  }

  private yaw = 0;

  /** Thunder jumps from the hand to every rocket it pulls. Red thunder runs along the legs. */
  private arcs(night: Night, using: PowerId | null, color: string, y: number, camera: THREE.Vector3, lightning: Lightning, time: number): void {
    const { player } = night, { hand, other } = this;
    this.yaw = player.yaw;
    if (using === "thunder" || using === "crown") {
      for (let arc = 0; arc < 5; arc += 1) lightning.arc(hand, other.set(hand.x + Math.sin(time * 31 + arc * 2.1) * 0.9, hand.y + Math.cos(time * 27 + arc) * 0.75, hand.z + Math.sin(time * 23 + arc * 1.3) * 0.9), color, 0.05, 0.26, 1, camera, time);
      let drawn = 0;
      for (const bolt of night.bolts.list) { if (drawn >= 7 || distance(bolt, player) > POWER.thunderReach) continue; drawn += 1; lightning.arc(hand, other.set(bolt.x, bolt.y, bolt.z), color, 0.075, 0.6, 0.9, camera, time); }
    }
    if (using === "rush" || using === "devil") for (let arc = 0; arc < 6; arc += 1) { const turn = time * 9 + arc * 1.05, r = 0.55; lightning.arc(this.spot.clone().set(player.x + Math.sin(turn) * r, y + 0.1 + (arc % 3) * 0.55, player.z + Math.cos(turn) * r), other.set(player.x + Math.sin(turn + 1.9) * r * 1.3, y + 0.5 + (arc % 3) * 0.55, player.z + Math.cos(turn + 1.9) * r * 1.3), color, 0.05, 0.3, 1, camera, time); }
    if (night.charge >= 6 && night.phase === "devil") for (let arc = 0; arc < 2; arc += 1) lightning.arc(hand, other.set(hand.x + Math.sin(time * 40 + arc * 3) * 0.6, hand.y + 0.5, hand.z + Math.cos(time * 33 + arc) * 0.6), color, 0.04, 0.2, 0.9, camera, time);
  }

  /** A burning coat, seen from every side. */
  private flames(player: Runner, y: number, blaze: Blaze, smoke: SmokeField, sparks: SparkField, dt: number): void {
    const { burn } = player;
    if (burn < 0.12) return;
    for (let tongue = 0; tongue < 4; tongue += 1) { const turn = tongue * 1.57 + 0.4; blaze.add(player.x + Math.sin(turn) * 0.2, y + 0.62 + (tongue % 2) * 0.35, player.z + Math.cos(turn) * 0.2, 0.5, 0.5 + burn * 0.55, burn * 0.8, tongue * 1.7, -player.vx * 0.05, -player.vz * 0.05); }
    if (Math.random() < dt * 9 * burn) smoke.puff(player.x, y + 1.5, player.z, 0, 0.9, 0, 0.45, 1.2, 0.3);
    if (Math.random() < dt * 24 * burn) sparks.burst(player.x, y + 1.2, player.z, 1, 1.8, 0, 1.2, 0, [1.8, 0.8, 0.2], 0.8);
  }

  private ghostly(dt: number, rush: boolean, player: Runner): void {
    const { trail } = this, last = trail.at(-1);
    if (rush && (!last || Math.hypot(last.x - player.x, last.z - player.z) > 1.5)) trail.push({ x: player.x, y: player.y, z: player.z, yaw: player.yaw, walk: this.walk, age: 0 });
    for (const ghost of trail) ghost.age += dt;
    while (trail.length > 0 && (trail[0]!.age > 0.26 || trail.length > 5)) trail.shift();
    for (let index = 0; index < 5; index += 1) { const ghost = trail[index]; if (!ghost || ghost.age < 0) { this.ghosts.hide(index); continue; } this.ghosts.pose(index, { x: ghost.x, y: ghost.y, z: ghost.z, yaw: ghost.yaw, walk: ghost.walk, stride: 1.1, lean: 0.5, crouch: ghost.age * 0.8, arms: "rest", wear: 0, burn: 0, time: 0 }); }
  }

}
