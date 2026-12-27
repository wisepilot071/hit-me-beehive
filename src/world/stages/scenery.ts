import type * as THREE from "three";
import type { Random } from "../../core/random";
import type { StageDef } from "../../data/stages";
import type { Palette } from "../../data/palettes";
import type { Layout } from "../../rules/layout";
import type { Floor, GroundArea } from "../ash";
import type { Fuel } from "../burning";
import type { Standing } from "../crowd";
import { Folder } from "../folder";
import type { Lamp } from "../lights";
import { SignPainter } from "../signs";

/** Everything a stage builder fills in. The stage view turns it into a handful of meshes. */
export class Scenery {
  readonly folder = new Folder();
  readonly signs = new SignPainter();
  readonly lamps: Lamp[] = [];
  readonly crowd: Standing[] = [];
  /** What fire can set alight. */
  readonly fuel: Fuel[] = [];
  /** Things with their own movement or material. */
  readonly extras: { object: THREE.Object3D; update?: (dt: number, view: StageMoment) => void }[] = [];
  floor: Floor = "asphalt";
  area: GroundArea = { x: 0, z: 0, width: 24, depth: 40 };

  constructor(readonly stage: StageDef, readonly layout: Layout, readonly palette: Palette, readonly random: Random) {}

  /** Is this part of the street wall kept free for a tower, a window or a small square? */
  free(side: number, z: number, room = 0): boolean {
    return this.layout.stations.every(({ arena, towers }) => {
      if (arena.yaw === 0 && towers[0]!.kind !== "queen") return true;
      return Math.abs(z - arena.z) > (towers[0]!.kind === "shelf" ? 12.5 : 11.5) + room || (towers[0]!.kind === "shelf" && side > 0 && Math.abs(z - arena.z) > 7 + room);
    });
  }

  /** People stand shoulder to shoulder on both sides of every arena and in small groups between them. */
  lineUp(x: number, from: number, to: number, y = 0, density = 1.5, rows = 2): void {
    const { random } = this;
    for (let row = 0; row < rows; row += 1) for (let z = from; z > to; z -= (1 / density) * random.range(0.75, 1.35)) {
      const side = Math.sign(x) || 1;
      this.crowd.push({ x: x + side * row * 0.75 + random.range(-0.15, 0.15), y, z, yaw: side < 0 ? -Math.PI / 2 : Math.PI / 2 });
    }
  }
}

/** What moving scenery may react to. */
export interface StageMoment {
  time: number;
  fire: number;
  beat: number;
  chairX: number;
  chairZ: number;
  station: number;
  phase: string;
  /** Part of the current barrage, 0 to 1. */
  progress: number;
}

export type StageBuilder = (scenery: Scenery) => void;
