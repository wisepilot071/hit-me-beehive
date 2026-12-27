import * as THREE from "three";

/** Which part of the clothes a point belongs to, for the material. */
export const CLOTH = { coat: 0, trousers: 1, leather: 2, shell: 3, visor: 4, towel: 5 } as const;
/** Which bone moves a point. */
export const BONE = { trunk: 0, thighL: 1, shinL: 2, thighR: 3, shinR: 4, upperL: 5, foreL: 6, upperR: 7, foreR: 8, head: 9 } as const;
/** Joints in metres, for a person of 1.76 m who looks along -z. The shader uses the same numbers. */
export const JOINT = { hip: [0.1, 0.92], knee: 0.49, shoulder: [0.215, 1.38], elbow: 1.1, neck: 1.44 } as const;
/** Middle of the helmet above the ground. */
export const HEAD = 1.638;

const wave = (angle: number, high: number, seed: number): number => Math.sin(angle * 5 + high * 9 + seed) * 0.5 + Math.sin(angle * 9 - high * 17 + seed * 2.3) * 0.3 + Math.sin(angle * 2 + high * 31) * 0.2;

class Body {
  private readonly positions: number[] = [];
  private readonly parts: number[] = [];
  private readonly index: number[] = [];

  /** Rings of points stacked into a tube. Each ring has a middle, two radii and a height. */
  tube(rings: { x: number; y: number; z: number; rx: number; rz: number }[], round: number, cloth: number, bone: number, fold = 0, seed = 0): void {
    const start = this.positions.length / 3;
    rings.forEach((ring) => {
      for (let step = 0; step < round; step += 1) {
        const angle = (step / round) * Math.PI * 2, swell = 1 + wave(angle, ring.y, seed) * fold;
        this.positions.push(ring.x + Math.cos(angle) * ring.rx * swell, ring.y + (fold > 0 ? wave(angle, seed, 1) * fold * 0.12 : 0), ring.z + Math.sin(angle) * ring.rz * swell);
        this.parts.push(cloth, bone);
      }
    });
    for (let ring = 0; ring < rings.length - 1; ring += 1) for (let step = 0; step < round; step += 1) {
      const a = start + ring * round + step, b = start + ring * round + ((step + 1) % round), c = a + round, d = b + round;
      this.index.push(a, c, b, b, c, d);
    }
  }

  /** A limb from one joint to the next, with round ends. */
  limb(x: number, top: number, bottom: number, wide: number, narrow: number, round: number, cloth: number, bone: number, fold: number): void {
    const rings = [], steps = Math.max(3, Math.round(round * 0.55));
    for (let step = 0; step <= steps; step += 1) {
      const share = step / steps, end = Math.min(1, Math.min(share, 1 - share) * 5 + 0.35), radius = (wide + (narrow - wide) * share) * end;
      rings.push({ x, y: bottom + (top - bottom) * (1 - share), z: 0, rx: radius, rz: radius });
    }
    this.tube(rings.reverse(), round, cloth, bone, fold, x * 40);
  }

  /** Part of a stretched ball. `cut` keeps only the points it returns true for. */
  ball(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, round: number, cloth: number, bone: number, shape?: (x: number, y: number, z: number) => [number, number, number]): void {
    const rings = Math.max(5, Math.round(round * 0.62)), start = this.positions.length / 3;
    for (let ring = 0; ring <= rings; ring += 1) for (let step = 0; step < round; step += 1) {
      const up = Math.PI * (ring / rings) - Math.PI / 2, angle = (step / round) * Math.PI * 2;
      let [x, y, z] = [Math.cos(up) * Math.cos(angle), Math.sin(up), Math.cos(up) * Math.sin(angle)];
      if (shape) [x, y, z] = shape(x, y, z);
      this.positions.push(cx + x * rx, cy + y * ry, cz + z * rz);
      this.parts.push(cloth, bone);
    }
    for (let ring = 0; ring < rings; ring += 1) for (let step = 0; step < round; step += 1) {
      const a = start + ring * round + step, b = start + ring * round + ((step + 1) % round), c = a + round, d = b + round;
      this.index.push(a, c, b, b, c, d);
    }
  }

  /** A curved patch in front of a ball, for the visor. */
  shield(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, wide: number, low: number, high: number, round: number, cloth: number, bone: number): void {
    const start = this.positions.length / 3, columns = round, rows = Math.max(3, Math.round(round / 3));
    for (let row = 0; row <= rows; row += 1) for (let column = 0; column <= columns; column += 1) {
      const angle = -Math.PI / 2 + (column / columns - 0.5) * wide, up = low + (high - low) * (row / rows);
      this.positions.push(cx + Math.cos(up) * Math.cos(angle) * rx, cy + Math.sin(up) * ry, cz + Math.cos(up) * Math.sin(angle) * rz);
      this.parts.push(cloth, bone);
    }
    for (let row = 0; row < rows; row += 1) for (let column = 0; column < columns; column += 1) {
      const a = start + row * (columns + 1) + column, b = a + 1, c = a + columns + 1, d = c + 1;
      this.index.push(a, c, b, b, c, d);
    }
  }

  geometry(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("aPart", new THREE.Float32BufferAttribute(this.parts, 2));
    geometry.setIndex(this.index);
    geometry.computeVertexNormals();
    return geometry;
  }
}

/** One festival-goer: long canvas coat with folds, towel around the neck, gloves, boots and a full-face helmet. `detail` 1 is close up. */
export function humanShape(detail: number): THREE.BufferGeometry {
  const body = new Body(), n = (count: number, least = 5) => Math.max(least, Math.round(count * detail)), { hip, knee, shoulder, elbow } = JOINT;
  // The coat: wide at the hem, pulled in a little at the belt, broad at the shoulders.
  const outline = [[0.5, 0.272, 0.215], [0.56, 0.268, 0.21], [0.7, 0.25, 0.192], [0.84, 0.228, 0.174], [0.95, 0.215, 0.166], [1.03, 0.222, 0.168], [1.15, 0.238, 0.172], [1.27, 0.25, 0.165], [1.36, 0.236, 0.146], [1.42, 0.17, 0.12], [1.46, 0.1, 0.09]] as const;
  const kept = detail > 0.7 ? outline : outline.filter((_, index) => index % 2 === 0 || index === outline.length - 1);
  body.tube(kept.map(([y, rx, rz]) => ({ x: 0, y, z: 0, rx, rz })), n(26, 9), CLOTH.coat, BONE.trunk, 0.07, 1);
  // Open collar and a belt of rope.
  if (detail > 0.7) body.tube([{ x: 0, y: 0.965, z: 0, rx: 0.226, rz: 0.177 }, { x: 0, y: 0.985, z: 0, rx: 0.234, rz: 0.185 }, { x: 0, y: 1.005, z: 0, rx: 0.226, rz: 0.177 }], n(24), CLOTH.leather, BONE.trunk, 0.03, 1);
  for (const [side, thigh, shin, upper, fore] of [[-1, BONE.thighL, BONE.shinL, BONE.upperL, BONE.foreL], [1, BONE.thighR, BONE.shinR, BONE.upperR, BONE.foreR]] as const) {
    const leg = side * hip[0], arm = side * shoulder[0];
    body.limb(leg, hip[1], knee - 0.03, 0.098, 0.08, n(12), CLOTH.trousers, thigh, 0.05);
    body.limb(leg, knee + 0.04, 0.1, 0.08, 0.066, n(12), CLOTH.trousers, shin, 0.06);
    body.ball(leg, 0.075, -0.055, 0.058, 0.075, 0.145, n(12), CLOTH.leather, shin, (x, y, z) => [x, Math.max(y, -0.9), z]);
    body.limb(arm, shoulder[1] + 0.03, elbow - 0.03, 0.088, 0.072, n(12), CLOTH.coat, upper, 0.09);
    body.limb(arm, elbow + 0.04, elbow - 0.22, 0.075, 0.062, n(12), CLOTH.coat, fore, 0.1);
    // Cotton work gloves: a palm with fingers half closed, and a thumb.
    body.ball(arm, elbow - 0.262, -0.006, 0.036, 0.05, 0.05, n(10), CLOTH.towel, fore);
    if (detail > 0.7) { body.ball(arm, elbow - 0.315, -0.016, 0.03, 0.036, 0.04, n(8), CLOTH.towel, fore); body.ball(arm - side * 0.034, elbow - 0.27, -0.038, 0.014, 0.032, 0.016, n(7), CLOTH.towel, fore); }
  }
  // The towel: a thick wrap with an end that hangs over the chest and one down the back.
  body.tube([{ x: 0, y: 1.36, z: 0, rx: 0.19, rz: 0.16 }, { x: 0, y: 1.4, z: 0, rx: 0.19, rz: 0.166 }, { x: 0, y: 1.44, z: 0, rx: 0.156, rz: 0.146 }, { x: 0, y: 1.475, z: 0, rx: 0.12, rz: 0.12 }, { x: 0, y: 1.5, z: 0, rx: 0.08, rz: 0.08 }], n(20, 8), CLOTH.towel, BONE.trunk, 0.11, 4);
  if (detail > 0.7) for (const [x, z, long] of [[-0.05, -0.17, 0.27], [0.06, 0.165, 0.32]] as const) body.tube([{ x, y: 1.42 - long, z: z * 1.12, rx: 0.076, rz: 0.018 }, { x, y: 1.42 - long * 0.5, z: z * 1.08, rx: 0.07, rz: 0.022 }, { x, y: 1.42, z, rx: 0.06, rz: 0.026 }], n(12), CLOTH.towel, BONE.trunk, 0.12, 7);
  // Helmet: taller than wide, a chin bar that juts out, a lip at the neck, hinges, and a dark visor that catches every light.
  const [hx, hy, hz] = [0.143, 0.172, 0.176];
  body.ball(0, HEAD, 0.004, hx, hy, hz, n(30, 11), CLOTH.shell, BONE.head, (x, y, z) => [x * (y < -0.15 ? 1 - (-0.15 - y) * 0.13 : 1), Math.max(y, -0.9), z < 0 && y < -0.2 ? z * (1.04 + (-0.2 - y) * 0.16) : z > 0 && y < -0.35 ? z * (1 - (-0.35 - y) * 0.3) : z]);
  body.shield(0, HEAD + 0.006, 0.004, hx * 1.03, hy * 1.02, hz * 1.035, 2.6, -0.24, 0.42, n(18, 7), CLOTH.visor, BONE.head);
  if (detail > 0.7) {
    body.tube([{ x: 0, y: HEAD - 0.155, z: 0, rx: 0.118, rz: 0.142 }, { x: 0, y: HEAD - 0.145, z: 0, rx: 0.128, rz: 0.156 }, { x: 0, y: HEAD - 0.13, z: 0, rx: 0.124, rz: 0.15 }], n(24), CLOTH.leather, BONE.head);
    for (const side of [-1, 1]) body.ball(side * 0.146, HEAD + 0.018, -0.02, 0.012, 0.03, 0.03, n(10), CLOTH.leather, BONE.head);
    // A vent on the crown and a small spoiler behind it.
    body.ball(0, HEAD + 0.158, -0.055, 0.036, 0.016, 0.05, n(10), CLOTH.leather, BONE.head);
    body.ball(0, HEAD + 0.118, 0.13, 0.062, 0.014, 0.036, n(10), CLOTH.leather, BONE.head);
  }
  return body.geometry();
}
