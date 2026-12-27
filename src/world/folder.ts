import * as THREE from "three";

export interface Fold {
  yaw?: number;
  pitch?: number;
  roll?: number;
  /** Light of its own, 0 to about 3. */
  glow?: number;
  /** 1 is a tiled house wall, 2 is sheet metal, 3 is glass, 4 and above is a window with a lamp of its own. */
  stuff?: number;
  /** How crooked the corners are, in metres. */
  crook?: number;
  /** Size of the top compared with the foot, for tapered shapes. */
  taper?: number;
  /** Parts per side, so that large walls get creases. */
  parts?: number;
}

/** Old houses are only a little out of true. */
const CROOKED = 0.12;

const cache = new Map<string, THREE.BufferGeometry>();
const unit = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let found = cache.get(key);
  if (!found) { found = make(); if (found.index) found = found.toNonIndexed(); cache.set(key, found); }
  return found;
};

const hash = (x: number, y: number, z: number, salt: number): number => {
  const value = Math.sin(Math.round(x * 50) * 12.9898 + Math.round(y * 50) * 78.233 + Math.round(z * 50) * 37.719 + salt * 11.13) * 43758.5453;
  return (value - Math.floor(value)) * 2 - 1;
};

/** Joins many simple shapes into one mesh, so that a whole street is one draw call. */
export class Folder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly glows: number[] = [];
  private readonly stuffs: number[] = [];
  private readonly frames: THREE.Matrix4[] = [new THREE.Matrix4()];
  private readonly color = new THREE.Color();

  get empty(): boolean { return this.positions.length === 0; }

  /** Everything built inside `fill` moves, turns and leans together. */
  at(x: number, y: number, z: number, turn: { yaw?: number; pitch?: number; roll?: number; scale?: number }, fill: () => void): void {
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(turn.pitch ?? 0, turn.yaw ?? 0, turn.roll ?? 0, "YXZ")), new THREE.Vector3().setScalar(turn.scale ?? 1));
    this.frames.push(this.frames.at(-1)!.clone().multiply(matrix));
    fill();
    this.frames.pop();
  }

  /** A box that stands on y. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: THREE.ColorRepresentation, fold: Fold = {}): void {
    const parts = fold.parts ?? 1;
    this.stamp(unit(`box${parts}`, () => new THREE.BoxGeometry(1, 1, 1, parts, parts, parts).translate(0, 0.5, 0)), x, y, z, w, h, d, color, fold);
  }

  /** A round or edged post that stands on y. `taper` 0 makes a cone. */
  post(x: number, y: number, z: number, radius: number, h: number, sides: number, color: THREE.ColorRepresentation, fold: Fold = {}): void {
    this.stamp(unit(`post${sides}`, () => new THREE.CylinderGeometry(1, 1, 1, sides, 1).translate(0, 0.5, 0)), x, y, z, radius, h, radius, color, fold);
  }

  ball(x: number, y: number, z: number, radius: number, color: THREE.ColorRepresentation, fold: Fold & { tall?: number } = {}): void {
    this.stamp(unit(`ball${radius < 0.2 ? 0 : radius < 0.5 ? 1 : 2}`, () => new THREE.IcosahedronGeometry(1, radius < 0.2 ? 0 : radius < 0.5 ? 1 : 2)), x, y, z, radius, radius * (fold.tall ?? 1), radius, color, fold);
  }

  /** A roof with a ridge along x. */
  gable(x: number, y: number, z: number, w: number, h: number, d: number, color: THREE.ColorRepresentation, fold: Fold = {}): void {
    this.stamp(unit("gable", () => {
      const shape = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]);
      return new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5).rotateY(Math.PI / 2);
    }), x, y, z, w, h, d, color, fold);
  }

  /** A thin bar between two points: cables, poles, whiskers. */
  bar(from: [number, number, number], to: [number, number, number], thick: number, color: THREE.ColorRepresentation, fold: Fold = {}): void {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), way = b.clone().sub(a), length = way.length() || 1e-3;
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.divideScalar(length));
    const matrix = new THREE.Matrix4().compose(a, turn, new THREE.Vector3(thick, length, thick));
    this.write(unit("bar", () => new THREE.CylinderGeometry(0.5, 0.5, 1, 4, 1).translate(0, 0.5, 0)), matrix, color, fold);
  }

  /** A cable or washing line that hangs between two points. */
  rope(from: [number, number, number], to: [number, number, number], sag: number, thick: number, color: THREE.ColorRepresentation, pieces = 7): void {
    let last = from;
    for (let piece = 1; piece <= pieces; piece += 1) {
      const t = piece / pieces, next: [number, number, number] = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * sag, from[2] + (to[2] - from[2]) * t];
      this.bar(last, next, thick, color);
      last = next;
    }
  }

  private stamp(shape: THREE.BufferGeometry, x: number, y: number, z: number, w: number, h: number, d: number, color: THREE.ColorRepresentation, fold: Fold): void {
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(fold.pitch ?? 0, fold.yaw ?? 0, fold.roll ?? 0, "YXZ"));
    this.write(shape, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), turn, new THREE.Vector3(w, h, d)), color, fold);
  }

  private write(shape: THREE.BufferGeometry, local: THREE.Matrix4, tint: THREE.ColorRepresentation, { glow = 0, crook = 0, taper = 1, stuff }: Fold): void {
    const matrix = this.frames.at(-1)!.clone().multiply(local), source = shape.getAttribute("position"), salt = this.positions.length;
    const points = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], side = new THREE.Vector3(), other = new THREE.Vector3();
    this.color.set(tint);
    for (let index = 0; index < source.count; index += 3) {
      points.forEach((point, corner) => {
        point.fromBufferAttribute(source, index + corner);
        if (taper !== 1) { const share = 1 + (taper - 1) * point.y; point.x *= share; point.z *= share; }
        const { x, y, z } = point;
        point.applyMatrix4(matrix);
        // Corners that touch get the same push, so creases stay closed.
        if (crook) point.set(point.x + hash(x, y, z, salt) * crook * CROOKED, point.y + hash(y, z, x, salt) * crook * CROOKED, point.z + hash(z, x, y, salt) * crook * CROOKED);
      });
      side.subVectors(points[1]!, points[0]!);
      other.subVectors(points[2]!, points[0]!);
      side.cross(other).normalize();
      const shade = 1 + hash(points[0]!.x, points[0]!.y, points[0]!.z, index) * 0.03;
      for (const point of points) {
        this.positions.push(point.x, point.y, point.z);
        this.normals.push(side.x, side.y, side.z);
        this.colors.push(this.color.r * shade, this.color.g * shade, this.color.b * shade);
        this.glows.push(glow);
        this.stuffs.push(stuff ?? 0);
      }
    }
  }

  geometry(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute("glow", new THREE.Float32BufferAttribute(this.glows, 1));
    geometry.setAttribute("stuff", new THREE.Float32BufferAttribute(this.stuffs, 1));
    return geometry;
  }

  /** The same shapes as several meshes, one for each square of the town, so that streets behind the camera cost nothing. */
  meshes(material: THREE.Material, cell: number): THREE.Mesh[] {
    const parts = new Map<string, number[]>(), { positions } = this;
    for (let at = 0; at < positions.length; at += 9) { const key = `${Math.floor(positions[at]! / cell)}:${Math.floor(positions[at + 2]! / cell)}`, list = parts.get(key); if (list) list.push(at / 3); else parts.set(key, [at / 3]); }
    return [...parts.values()].map((corners) => {
      const geometry = new THREE.BufferGeometry(), take = (name: string, source: number[], size: number) => { const data = new Float32Array(corners.length * 3 * size); let to = 0; for (const first of corners) for (let at = first * size; at < (first + 3) * size; at += 1) { data[to] = source[at]!; to += 1; } geometry.setAttribute(name, new THREE.BufferAttribute(data, size)); };
      take("position", positions, 3); take("normal", this.normals, 3); take("color", this.colors, 3); take("glow", this.glows, 1); take("stuff", this.stuffs, 1);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    });
  }

  mesh(material: THREE.Material, shadows = true): THREE.Mesh {
    const mesh = new THREE.Mesh(this.geometry(), material);
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    return mesh;
  }
}
