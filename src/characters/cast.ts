import * as THREE from "three";
import { CAPES, COLOR } from "../data/palettes";
import { forward, right, type Spot } from "../rules/geometry";
import { hasGift, type RouteState } from "../rules/state";
import type { Blaze } from "../world/blaze";
import { Folder } from "../world/folder";
import { paperMaterial, SHARED } from "../world/materials";
import type { SmokeField } from "../world/smoke";
import type { SparkField } from "../world/sparks";
import { drawMark, type MarkId } from "./marks";
import { People, type Arms, type Look, type Pose } from "./people";

export interface Dress { mark: MarkId; cape: number; number: number }

const WHO = { bearer: 0, spare: 4, mei: 5, drummer: 6, lighterA: 7, lighterB: 8, volunteer: 9 } as const;
const LOOKS: Look[] = [
  { coat: "#E6D9BC", helmet: "#F4F0E6", cape: CAPES[0], size: 1 },
  { coat: "#DCCDA8", helmet: "#24262C", cape: "#2F5DA8", size: 1.03 },
  { coat: "#EADFC6", helmet: "#B4BAC2", cape: "#3E9A72", size: 0.95 },
  { coat: "#CDBD98", helmet: "#D0A62C", cape: "#7A5230", size: 0.98 },
  { coat: "#E6D9BC", helmet: "#F2EEE4", cape: "#C4281C", size: 1 },
  { coat: "#3F7A4C", helmet: "#C9C4BA", cape: "#2E5A38", size: 0.84 },
  { coat: "#A83426", helmet: "#3A2A22", cape: "#C4281C", size: 1.1 },
  { coat: "#B8A884", helmet: "#C4281C", cape: "#7A120E", size: 1 },
  { coat: "#C9B892", helmet: "#2F5DA8", cape: "#1E3A6A", size: 0.97 },
  { coat: "#E6D9BC", helmet: "#F2EEE4", cape: "#FFC21A", size: 1 },
];
/** How each bearer moves: how high they bounce, how early, how much they swing. */
const HABITS = [{ hop: 1, early: 0, swing: 1, lean: 0.12 }, { hop: 1.45, early: 0.07, swing: 1.15, lean: 0.04 }, { hop: 0.75, early: 0, swing: 0.8, lean: 0.02 }, { hop: 0.85, early: 0, swing: 0.7, lean: 0.06 }];
const POLES: [number, number][] = [[-0.74, -1.72], [0.74, -1.72], [-0.74, 1.72], [0.74, 1.72]];

/** Everybody with a name, and what they do in each moment of the night. */
export class Cast {
  readonly group = new THREE.Group();
  private readonly people = new People(LOOKS);
  private readonly drum: THREE.Object3D;
  private readonly badge: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly stick: THREE.Object3D;
  private readonly flag: THREE.Object3D;
  private readonly walk = [0, 0.7, Math.PI, 3.6];
  private readonly spare = { x: 0, z: 0 };
  private turn = 0;
  private crouch = 0;
  private inside = false;
  /** Fire that still licks at the coats after a hit, 1 to 0, and where each coat is. */
  private hot = 0;
  private heat = 0;
  private readonly coats = POLES.map(() => ({ x: 0, y: 0, z: 0, fire: 0, smoke: 0, dx: 0, dz: 0 }));
  private owed = 0;

  constructor(dress: Dress) {
    this.drum = this.buildDrum();
    const stick = new Folder(), flag = new Folder();
    stick.box(0, 0, 0, 0.045, 0.92, 0.045, "#5A3A22", { crook: 0.02 });
    flag.box(0, 0, 0, 0.03, 0.9, 0.03, "#5A3A22"); flag.box(0.24, 0.55, 0, 0.46, 0.32, 0.015, COLOR.lantern, { glow: 0.9, crook: 0.04, parts: 2 });
    this.stick = stick.mesh(paperMaterial(), false);
    this.flag = flag.mesh(paperMaterial(), false);
    this.badge = new THREE.Mesh(new THREE.CircleGeometry(0.085, 18), new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.4 }));
    this.badge.matrixAutoUpdate = false;
    this.group.add(this.people.mesh, this.drum, this.stick, this.flag, this.badge);
    this.wear(dress);
  }

  wear({ mark, cape }: Dress): void {
    const canvas = document.createElement("canvas"), pen = canvas.getContext("2d")!;
    canvas.width = canvas.height = 128;
    drawMark(pen, mark, 10, 10, 108, "#C4281C");
    this.badge.material.map?.dispose();
    this.badge.material.map = new THREE.CanvasTexture(canvas);
    this.badge.material.map.colorSpace = THREE.SRGBColorSpace;
    this.badge.material.needsUpdate = true;
    this.people.dress(WHO.bearer, { cape: CAPES[cape] ?? CAPES[0] });
  }

  /** A fireball hit: every coat catches fire for a moment. */
  singe(): void { this.heat = 1; }

  /** Flames, smoke and embers on the bearers' backs. */
  burn(blaze: Blaze, smoke: SmokeField, sparks: SparkField, dt: number): void {
    this.heat = Math.max(0, this.heat - dt * 0.34);
    this.hot += (this.heat - this.hot) * Math.min(1, dt * 5);
    this.owed += dt * 7;
    const puff = this.owed >= 1;
    if (puff) this.owed -= 1;
    this.coats.forEach((coat, index) => {
      if (coat.fire > 0.04) for (let tongue = 0; tongue < 3; tongue += 1) blaze.add(coat.x + (tongue - 1) * 0.15, coat.y + 0.45 + tongue * 0.24, coat.z, 0.62, (0.55 + tongue * 0.2) * (0.5 + coat.fire * 0.9), 0.3 + coat.fire * 0.7, index * 3 + tongue, coat.dx, coat.dz);
      if (!puff || coat.smoke < 0.05) return;
      if (Math.random() < coat.smoke) smoke.puff(coat.x, coat.y + 1.1, coat.z, coat.dx, 0.7, coat.dz, 0.55, 1.5, 0.42 * coat.smoke);
      if (coat.fire > 0.1) sparks.burst(coat.x, coat.y + 0.9, coat.z, 2, 1.5, coat.dx, 1, coat.dz, [1.7, 0.55, 0.09], 0.9);
    });
  }

  /** Hides Hao's own head while the player looks through his visor. */
  first(inside: boolean): void { this.inside = inside; }

  private buildDrum(): THREE.Object3D {
    const folder = new Folder();
    for (const x of [-0.4, 0.4]) for (const z of [-0.4, 0.4]) folder.box(x, 0, z, 0.09, 0.62, 0.09, "#4A2A1A", { roll: -x * 0.3, pitch: z * 0.3 });
    folder.post(0, 0.55, 0, 0.55, 0.36, 12, COLOR.ash, { taper: 1.14 }); folder.post(0, 0.9, 0, 0.63, 0.36, 12, COLOR.ash, { taper: 0.88 }); folder.post(0, 1.24, 0, 0.55, 0.04, 12, "#E8DCC0", { glow: 0.12 });
    for (let nail = 0; nail < 12; nail += 1) { const angle = (nail / 12) * Math.PI * 2; folder.box(Math.sin(angle) * 0.56, 1.16, Math.cos(angle) * 0.56, 0.06, 0.06, 0.06, COLOR.gold, { glow: 0.2 }); }
    return folder.mesh(paperMaterial());
  }

  private pose(who: number, x: number, z: number, yaw: number, arms: Arms, extra: Partial<Pose> = {}): THREE.Matrix4 {
    return this.people.pose(who, { x, y: 0, z, yaw, walk: 0, stride: 0, lean: 0, crouch: 0, arms, wear: 0, burn: 0, time: SHARED.uTime.value, ...extra });
  }

  update(state: RouteState, x: number, y: number, z: number, dt: number): void {
    const { chair, body, phase } = state, r = right(chair.yaw), f = forward(chair.yaw), speed = Math.hypot(chair.vx, chair.vz);
    this.turn += ((chair.turned ? Math.PI : 0) - this.turn) * Math.min(1, dt * 11);
    this.crouch += (((phase === "silence" ? 0.45 : 0) + (phase === "lifted" ? 0.9 : 0) + (chair.stumble > 0 ? 0.6 : 0)) - this.crouch) * Math.min(1, dt * 7);
    let head: THREE.Matrix4 | null = null;
    POLES.forEach(([side, back], index) => {
      const coat = body.coats[index]!, habit = HABITS[index]!;
      const place = this.coats[index]!;
      place.fire = place.smoke = 0;
      if (!coat.up || (this.inside && index === 0)) { this.people.hide(WHO.bearer + index); return; }
      this.walk[index]! += dt * speed * 2.35;
      const hop = chair.hop > 0 ? Math.max(0, Math.sin(Math.min(1, 1 - (chair.hop - habit.early) / 0.4) * Math.PI)) * 0.34 * habit.hop : 0, limp = coat.step === 3 ? Math.abs(Math.sin(this.walk[index]!)) * 0.08 : 0;
      const matrix = this.pose(WHO.bearer + index, x + r.x * side - f.x * back, z + r.z * side - f.z * back, chair.yaw + this.turn, "carry", {
        y: y * 0.35 + hop + limp, walk: this.walk[index]!, stride: Math.min(1.15, speed / 4.4) * habit.swing, lean: habit.lean + Math.min(0.42, speed * 0.07), crouch: this.crouch, wear: Math.min(3, coat.step + 0.7 * Math.min(1, coat.wear / 8)), burn: Math.min(1, Math.max(coat.burning / 3, this.hot * (0.4 + index * 0.15))),
      });
      const fire = Math.min(1, Math.max(coat.burning * 0.28, this.hot * (1 - index * 0.14)));
      Object.assign(place, { x: x + r.x * side - f.x * back, y: y * 0.35 + hop, z: z + r.z * side - f.z * back, fire, smoke: Math.min(1, fire + coat.step * 0.22), dx: -chair.vx * 0.055, dz: -chair.vz * 0.055 });
      if (index === 0) head = matrix.clone();
    });
    this.badge.visible = head !== null;
    if (head) this.badge.matrix.copy(head).multiply(new THREE.Matrix4().makeTranslation(0, 0.02, 0.182));
    this.others(state, x, z, dt, speed);
  }

  private others(state: RouteState, x: number, z: number, dt: number, speed: number): void {
    const { layout, station, done, phase, chair, clock } = state, place = layout.stations[Math.min(phase === "walk" ? done : station, layout.stations.length - 1)]!, { arena } = place, time = SHARED.uTime.value;
    // The fifth bearer walks beside the chair until a pole is empty.
    if (state.sparePole && hasGift(state, "pole")) {
      const r = right(chair.yaw), f = forward(chair.yaw), goal = { x: x + r.x * 1.75 - f.x * 1.2, z: z + r.z * 1.75 - f.z * 1.2 };
      if (Math.hypot(this.spare.x - goal.x, this.spare.z - goal.z) > 12) Object.assign(this.spare, goal);
      this.spare.x += (goal.x - this.spare.x) * Math.min(1, dt * 5); this.spare.z += (goal.z - this.spare.z) * Math.min(1, dt * 5);
      this.pose(WHO.spare, this.spare.x, this.spare.z, chair.yaw, "rest", { walk: time * 7, stride: Math.min(1, speed / 3) });
    } else this.people.hide(WHO.spare);
    // Bao and his drum wait beside every arena. He stops one beat before the barrage.
    const side = right(arena.yaw), ahead = forward(arena.yaw), quiet = phase === "silence", corner = arena.kind === "ring" ? { x: 2.4, z: arena.z + 10.6 } : { x: arena.x + side.x * (arena.halfA + 0.2) - ahead.x * (arena.halfF + 1.1), z: arena.z + side.z * (arena.halfA + 0.2) - ahead.z * (arena.halfF + 1.1) };
    if (state.stage.width < 5 && arena.kind !== "ring") corner.x = state.stage.width / 2 - 0.45;
    this.drum.position.set(corner.x, 0, corner.z);
    this.pose(WHO.drummer, corner.x + side.x * 0.75, corner.z + side.z * 0.75, arena.yaw + Math.PI / 2, quiet ? "rest" : "drum", { time: clock.beat, crouch: quiet ? 0.4 : 0.1 });
    // Auntie Mei: beside the chair in her own yard, next to the fire everywhere else.
    const last = layout.stations[done - 1], fire = last?.fire, mei: Spot = state.stage.kind === "yard" && !last ? { x: -2.1, z: arena.z - 1.6 } : fire ? { x: fire.x + Math.min(1.7, layout.halfWidth - 1), z: fire.z + 0.3 } : { x: corner.x - side.x * 1.5, z: corner.z - side.z * 1.5 };
    const near = Math.atan2(mei.x - chair.x, mei.z - chair.z);
    this.pose(WHO.mei, mei.x, mei.z, near, state.stage.kind === "yard" && phase === "fuse" ? "reach" : "stick", { crouch: 0.12 });
    this.stick.position.set(mei.x + Math.cos(near) * 0.34 - Math.sin(near) * 0.34, 0, mei.z - Math.sin(near) * 0.34 - Math.cos(near) * 0.34);
    this.lighters(state, place.towers[0]!, arena);
    const waving = state.volunteer;
    this.flag.visible = waving !== null;
    if (waving) {
      this.pose(WHO.volunteer, waving.x, waving.z, Math.atan2(waving.x - chair.x, waving.z - chair.z), "wave", { y: Math.abs(Math.sin(clock.beat * Math.PI)) * 0.25 });
      this.flag.position.set(waving.x + 0.42, 1.5 + Math.sin(time * 8) * 0.06, waving.z);
      this.flag.rotation.z = Math.sin(time * 8) * 0.35;
    } else this.people.hide(WHO.volunteer);
  }

  /** Two people run in, light the fuse, cover their ears and run out: the clearest warning of all. */
  private lighters(state: RouteState, tower: Spot & { width: number }, arena: Spot & { yaw: number; kind: string }): void {
    const { phase, phaseTime, stage } = state;
    if (phase !== "fuse" || stage.kind === "yard") { this.people.hide(WHO.lighterA); this.people.hide(WHO.lighterB); return; }
    const r = right(arena.yaw), f = forward(arena.yaw), corridor = arena.kind !== "box", reach = corridor ? 5 : Math.abs((tower.x - arena.x) * f.x + (tower.z - arena.z) * f.z) - 1.1;
    [-1, 1].forEach((side, index) => {
      const time = phaseTime - index * 0.25, inRun = Math.min(1, Math.max(0, time / 1.5)), away = Math.min(1, Math.max(0, (time - 2.5) / 1.5)), wide = Math.min(tower.width / 2, 3) * 0.6;
      const out = side * (corridor ? 1.2 : Math.min(tower.width / 2 + 2.5, state.layout.halfWidth + 0.6)), a = out + (side * wide * 0.5 - out) * (inRun - away), b = reach - 2.6 * (1 - inRun) - 2.2 * away;
      const running = (inRun > 0 && inRun < 1) || (away > 0 && away < 1), yaw = away > 0 ? arena.yaw + Math.PI + side * 0.9 : arena.yaw;
      this.pose(index ? WHO.lighterB : WHO.lighterA, arena.x + r.x * a + f.x * b, arena.z + r.z * a + f.z * b, yaw, away > 0 ? "ears" : inRun >= 1 ? "reach" : "rest", { walk: time * 15, stride: running ? 1.1 : 0, crouch: inRun >= 1 && away === 0 ? 0.7 : away > 0 ? 0.35 : 0, lean: running ? 0.3 : 0 });
    });
  }
}
