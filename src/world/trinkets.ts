import * as THREE from "three";
import { COLOR } from "../data/palettes";
import type { RouteState } from "../rules/state";
import { right } from "../rules/geometry";
import { DECAL, type Decals } from "./decals";
import { Folder } from "./folder";
import { paint, paperMaterial, SHARED } from "./materials";

const BOARDS = 4, DUDS = 8;

/** Small things in the street: gold paper to pick up, the town cat, duds and falling shelf boards. */
export class Trinkets {
  readonly group = new THREE.Group();
  private readonly scraps: THREE.InstancedMesh;
  private readonly boards: THREE.InstancedMesh;
  private readonly duds: THREE.InstancedMesh;
  private readonly cat: THREE.Object3D;
  private readonly matrix = new THREE.Matrix4();
  private readonly place = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();
  private readonly size = new THREE.Vector3();
  private catGone = 0;

  constructor(state: RouteState) {
    const material = paint(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), { key: "paper" });
    const paper = new Folder(), board = new Folder(), dud = new Folder();
    paper.box(0, -0.12, 0, 0.26, 0.26, 0.015, COLOR.gold, { crook: 0.03, glow: 0.9, parts: 2 }); paper.box(0, -0.06, 0.012, 0.13, 0.13, 0.012, COLOR.ash, { glow: 0.3 });
    board.box(0, -0.05, 0, 2, 0.1, 0.62, COLOR.ash, { crook: 0.03, parts: 2 }); board.box(0, 0.05, 0, 1.5, 0.03, 0.2, COLOR.gold, { glow: 0.4 });
    for (const x of [-0.8, 0.1, 0.7]) board.box(x, -0.12, 0.33, 0.16, 0.16, 0.05, "#FF8A2A", { glow: 1.6 });
    dud.box(0, 0.03, 0, 0.03, 0.03, 0.62, "#8A4A30"); dud.post(0, 0.045, -0.2, 0.055, 0.26, 6, "#3A62B8", { pitch: Math.PI / 2, glow: 0.7 });
    const many = (folder: Folder, count: number) => { const mesh = new THREE.InstancedMesh(folder.geometry(), material, Math.max(1, count)); mesh.count = 0; mesh.frustumCulled = false; this.group.add(mesh); return mesh; };
    this.scraps = many(paper, state.scraps.length);
    this.boards = many(board, BOARDS);
    this.boards.castShadow = true;
    this.duds = many(dud, DUDS);
    this.cat = this.buildCat(state);
    this.group.add(this.cat);
  }

  /** Small, black, one white paw. It sits on a crate beside the wall. */
  private buildCat(state: RouteState): THREE.Object3D {
    const folder = new Folder(), black = "#0D0B0C", side = Math.sign(state.cat.x) || 1;
    folder.box(0, 0, 0, 0.6, 0.62, 0.5, "#7A5230", { crook: 0.03 });
    folder.at(0, 0.62, 0, { yaw: -side * 0.9 + Math.PI, scale: 1.25 }, () => {
      folder.box(0, 0, 0.03, 0.15, 0.2, 0.2, black, { taper: 0.7, crook: 0.01 }); folder.ball(0, 0.27, -0.05, 0.075, black);
      for (const x of [-0.045, 0.045]) { folder.box(x, 0.32, -0.05, 0.04, 0.06, 0.02, black, { taper: 0.1 }); folder.ball(x * 0.72, 0.28, -0.118, 0.014, "#C8F06A", { glow: 3 }); }
      folder.box(-0.045, 0, -0.08, 0.035, 0.15, 0.035, black); folder.box(0.045, 0, -0.08, 0.035, 0.1, 0.035, black); folder.box(0.045, 0, -0.085, 0.04, 0.045, 0.05, "#F4EEE0", { glow: 0.2 });
      folder.bar([0, 0.03, 0.12], [0.16, 0.05, 0.16], 0.035, black); folder.bar([0.16, 0.05, 0.16], [0.22, 0.17, 0.1], 0.03, black);
    });
    const mesh = folder.mesh(paperMaterial(), false);
    mesh.position.set(state.cat.x, 0, state.cat.z);
    mesh.visible = !state.cat.found && !state.endless;
    return mesh;
  }

  private put(mesh: THREE.InstancedMesh, index: number, x: number, y: number, z: number, pitch: number, yaw: number, roll: number, scale = 1): void {
    mesh.setMatrixAt(index, this.matrix.compose(this.place.set(x, y, z), this.turn.setFromEuler(this.euler.set(pitch, yaw, roll)), this.size.setScalar(scale)));
    mesh.instanceMatrix.needsUpdate = true;
  }

  update(state: RouteState, decals: Decals, dt: number): void {
    const time = SHARED.uTime.value;
    let count = 0;
    state.scraps.forEach((scrap, index) => {
      if (scrap.taken || Math.abs(scrap.z - state.chair.z) > 45) return;
      this.put(this.scraps, count++, scrap.x, 0.62 + Math.sin(time * 1.8 + index) * 0.09, scrap.z, 0.2, time * 1.3 + index, 0.15);
    });
    this.scraps.count = count;
    const side = right(state.chair.yaw);
    state.boards.slice(0, BOARDS).forEach((board, index) => {
      const left = Math.max(0, board.left / 1.15), high = 0.4 + 9 * left * left + left * 1.5, off = board.side * left * 3.4;
      this.put(this.boards, index, board.x + side.x * off, high, board.z + side.z * off, left * 3, state.chair.yaw, board.side * left * 2.4);
      decals.add(DECAL.board, board.x, board.z, 1.15, 0.75, 0.35 + (1 - left) * 0.65, 1 - left, state.chair.yaw);
    });
    this.boards.count = Math.min(BOARDS, state.boards.length);
    state.duds.slice(0, DUDS).forEach((dud, index) => {
      this.put(this.duds, index, dud.x, 0.12 + Math.random() * 0.02, dud.z, 0, index * 1.7 + dud.x, 0, 1.3);
      decals.add(DECAL.dud, dud.x, dud.z, 1.7, 1.7, 0.75);
    });
    this.duds.count = Math.min(DUDS, state.duds.length);
    // Once seen, the cat sits for a moment longer and then slips away.
    if (state.cat.found && this.cat.visible) {
      this.catGone += dt;
      if (this.catGone > 3) { this.cat.position.y -= dt * 1.4; if (this.catGone > 4) this.cat.visible = false; }
    }
  }
}
