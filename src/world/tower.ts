import * as THREE from "three";
import type { TowerSpot } from "../rules/layout";
import type { Focus } from "../rules/patterns";
import { right } from "../rules/geometry";
import { towerUniforms } from "./honeycomb";
import { towerShape } from "./towerShapes";
import { wordTexture } from "./signs";

/** One rocket tower: wrapped in red paper, torn open, glowing where it fires next, and burnt for the rest of the night. */
export class TowerView {
  readonly group = new THREE.Group();
  readonly uniforms = towerUniforms();
  readonly top: THREE.Vector3;
  private readonly middle: THREE.Group | null = null;
  private readonly rings: THREE.Group[] = [];
  private readonly wraps: THREE.Object3D[] = [];
  private fallen = 0;
  /** 0 stands, 1 falls apart. */
  collapse = 0;

  constructor(readonly spot: TowerSpot, word: string, readonly drowned = false) {
    const shape = towerShape(spot.kind, spot.width, spot.height), { group, uniforms } = this;
    group.add(shape.body.build(uniforms));
    if (shape.middle) { this.middle = shape.middle.build(uniforms); group.add(this.middle); }
    for (const ring of shape.rings ?? []) { const made = ring.build(uniforms); this.rings.push(made); group.add(made); }
    const board = new THREE.Mesh(new THREE.PlaneGeometry(shape.board.width, shape.board.width / 4), new THREE.MeshBasicMaterial({ map: wordTexture(word, "board"), color: "#d8c8b8", side: THREE.DoubleSide }));
    board.position.set(shape.board.x ?? 0, shape.board.y, shape.board.z);
    group.add(board);
    group.position.set(spot.x, 0, spot.z);
    group.rotation.y = spot.yaw;
    group.traverse((part) => { if (part.name === "wrap") this.wraps.push(part); });
    uniforms.uFoci.value.forEach((focus) => focus.set(spot.x, spot.z, 1, 0));
    this.top = new THREE.Vector3(shape.top.x, shape.top.y, shape.top.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), spot.yaw).add(group.position);
  }

  /** Shows a tower that already fired in an earlier part of the night. */
  burnt(): void {
    this.uniforms.uTorn.value = 1.2;
    this.uniforms.uUsed.value = 1;
    this.uniforms.uBurn.value = 1;
    this.fallen = 1;
    this.settle();
  }

  private settle(): void {
    for (const wrap of this.wraps) wrap.visible = this.uniforms.uTorn.value < 1;
    if (this.middle) this.middle.visible = this.fallen < 1;
    if (this.spot.kind === "queen") this.group.visible = this.fallen < 1;
  }

  /** Points on the front that will fire soon light up. */
  glow(foci: readonly Focus[], index: number, power: number, dt: number): void {
    const { spot, uniforms } = this, side = right(spot.yaw), mine = foci.filter((focus) => focus.tower === index && focus.pattern !== "rain");
    uniforms.uFoci.value.forEach((place, at) => {
      const focus = mine[at % Math.max(1, mine.length)];
      const wanted = focus && at < Math.max(mine.length, 1) ? power : 0;
      if (focus && at < mine.length) {
        if (spot.kind === "queen") {
          const dx = focus.x - spot.x, dz = focus.z - spot.z, far = Math.hypot(dx, dz) || 1;
          place.x = spot.x + (dx / far) * 1.9; place.y = spot.z + (dz / far) * 1.9; place.z = 0.9;
        } else {
          const across = (focus.across * 0.85 * spot.width) / 2, reach = focus.pattern === "storm" ? 0.9 : 0.24;
          place.x = spot.x + side.x * across; place.y = spot.z + side.z * across; place.z = Math.max(0.55, spot.width * reach);
        }
      }
      place.w += (wanted - place.w) * Math.min(1, dt * 9);
    });
  }

  update(dt: number, turning: number): void {
    this.rings.forEach((ring, index) => { ring.rotation.y += dt * turning * (index % 2 ? -0.5 : 0.42) * (1 + index * 0.12); });
    if (this.collapse > 0 && this.fallen < 1) {
      this.fallen = Math.min(1, this.fallen + dt * 0.75);
      if (this.middle) {
        const drop = this.fallen * this.fallen;
        this.middle.position.y = -drop * 3.4;
        this.middle.rotation.x = drop * 0.32;
        this.middle.scale.y = 1 - drop * 0.4;
      }
      // The Queen bows out: burnt to the frame, she sinks through the floor of her hall.
      if (this.spot.kind === "queen") this.group.position.y = -this.fallen * this.fallen * (this.spot.height + 2);
    }
    this.settle();
  }
}

