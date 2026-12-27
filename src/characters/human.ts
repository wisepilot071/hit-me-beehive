import * as THREE from "three";

/** Which part of the clothes a point belongs to, for the material. */
export const CLOTH = { coat: 0, trousers: 1, leather: 2, shell: 3, visor: 4, cape: 5, plate: 6, horn: 7, trim: 8 } as const;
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

/** One person of the festival: canvas coat with folds, a cape under the helmet, gloves, boots and a full-face helmet. `detail` 1 is close up. `armed` adds the armour, crest and horns of the player. */
export function humanShape(detail: number, armed = false): THREE.BufferGeometry {
  const body = new Body(), n = (count: number, least = 5) => Math.max(least, Math.round(count * detail)), { hip, knee, shoulder, elbow } = JOINT;
  // The coat: wide at the hem, pulled in a little at the belt, broad at the shoulders.
  const outline = [[0.6, 0.285, 0.225], [0.64, 0.276, 0.216], [0.72, 0.252, 0.194], [0.84, 0.228, 0.174], [0.95, 0.215, 0.166], [1.03, 0.222, 0.168], [1.15, 0.238, 0.172], [1.27, 0.25, 0.165], [1.36, 0.236, 0.146], [1.42, 0.17, 0.12], [1.46, 0.1, 0.09]] as const;
  const kept = detail > 0.7 ? outline : outline.filter((_, index) => index % 2 === 0 || index === outline.length - 1);
  body.tube(kept.map(([y, rx, rz]) => ({ x: 0, y, z: 0, rx: rx * (armed ? 0.88 : 1), rz: rz * (armed ? 0.9 : 1) })), n(26, 9), CLOTH.coat, BONE.trunk, 0.07, 1);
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
    body.ball(arm, elbow - 0.262, -0.006, 0.036, 0.05, 0.05, n(10), CLOTH.cape, fore);
    if (detail > 0.7) { body.ball(arm, elbow - 0.315, -0.016, 0.03, 0.036, 0.04, n(8), CLOTH.cape, fore); body.ball(arm - side * 0.034, elbow - 0.27, -0.038, 0.014, 0.032, 0.016, n(7), CLOTH.cape, fore); }
  }
  // The cape: thick canvas tucked under the helmet, wide over the shoulders, longer at the back. It keeps rockets out of the collar.
  // Whoever wears armour has only a collar.
  const cape = [...(armed ? [[1.37, 0.17, 0.15]] : [[1.13, 0.3, 0.232], [1.2, 0.302, 0.232], [1.28, 0.29, 0.222], [1.36, 0.258, 0.202]]), [1.42, armed ? 0.176 : 0.208, armed ? 0.16 : 0.18], [1.47, 0.158, 0.158], [1.51, 0.126, 0.138], [1.54, 0.1, 0.11]] as [number, number, number][], cut = detail > 0.7 ? cape : cape.filter((_, index) => index % 2 === 0 || index === cape.length - 1);
  body.tube(cut.map(([y, rx, rz], index) => ({ x: 0, y, z: index < 3 ? 0.012 : 0, rx, rz })), n(30, 10), CLOTH.cape, BONE.trunk, 0.075, 4);
  // Helmet: taller than wide, a chin bar that juts out, hinges, and a dark visor that catches every light.
  const [hx, hy, hz] = [0.143, 0.172, 0.176];
  body.ball(0, HEAD, 0.004, hx, hy, hz, n(30, 11), CLOTH.shell, BONE.head, (x, y, z) => [x * (y < -0.15 ? 1 - (-0.15 - y) * 0.13 : 1), Math.max(y, -0.9), z < 0 && y < -0.2 ? z * (1.04 + (-0.2 - y) * 0.16) : z > 0 && y < -0.35 ? z * (1 - (-0.35 - y) * 0.3) : z]);
  body.shield(0, HEAD + 0.006, 0.004, hx * 1.03, hy * 1.02, hz * 1.035, 2.6, -0.24, 0.42, n(18, 7), CLOTH.visor, BONE.head);
  if (detail > 0.7) {
    for (const side of [-1, 1]) body.ball(side * 0.142, HEAD + 0.02, -0.03, 0.01, 0.019, 0.019, n(10), CLOTH.leather, BONE.head);
  }
  if (armed) armour(body, n);
  return body.geometry();
}

/** Plates over the coat: each one follows the bone it is strapped to. Horns grow only when their power wakes. */
function armour(body: Body, n: (count: number, least?: number) => number): void {
  const { hip, knee, shoulder, elbow } = JOINT, plate = CLOTH.plate, trim = CLOTH.trim;
  // Breast plate in two halves with a ridge, a back plate and a wide belt with a buckle.
  body.ball(0, 1.24, -0.085, 0.205, 0.125, 0.115, n(22), plate, BONE.trunk, (x, y, z) => [x, y, z < 0 ? z * (1 - Math.abs(x) * 0.35) : z]);
  body.ball(0, 1.1, -0.09, 0.15, 0.1, 0.095, n(18), CLOTH.cape, BONE.trunk);
  body.tube([{ x: 0, y: 1.02, z: -0.175, rx: 0.012, rz: 0.012 }, { x: 0, y: 1.2, z: -0.205, rx: 0.028, rz: 0.018 }, { x: 0, y: 1.36, z: -0.165, rx: 0.05, rz: 0.016 }], n(10), trim, BONE.trunk);
  body.ball(0, 1.16, 0.135, 0.19, 0.19, 0.075, n(18), plate, BONE.trunk);
  body.tube([{ x: 0, y: 0.94, z: 0, rx: 0.236, rz: 0.186 }, { x: 0, y: 0.985, z: 0, rx: 0.25, rz: 0.2 }, { x: 0, y: 1.03, z: 0, rx: 0.236, rz: 0.186 }], n(24), trim, BONE.trunk);
  body.ball(0, 0.985, -0.2, 0.055, 0.05, 0.025, n(10), CLOTH.shell, BONE.trunk);
  for (const [side, thigh, shin, upper, fore] of [[-1, BONE.thighL, BONE.shinL, BONE.upperL, BONE.foreL], [1, BONE.thighR, BONE.shinR, BONE.upperR, BONE.foreR]] as const) {
    const arm = side * shoulder[0], leg = side * hip[0];
    // Three layered shoulder plates, the top one with a spike.
    for (let layer = 0; layer < 3; layer += 1) body.ball(arm + side * (0.012 + layer * 0.022), shoulder[1] + 0.045 - layer * 0.058, 0, 0.13 - layer * 0.006, 0.062, 0.135 - layer * 0.006, n(16), layer === 1 ? trim : plate, layer < 2 ? BONE.trunk : upper);
    body.tube([{ x: arm + side * 0.05, y: shoulder[1] + 0.09, z: 0, rx: 0.034, rz: 0.034 }, { x: arm + side * 0.095, y: shoulder[1] + 0.16, z: 0.01, rx: 0.018, rz: 0.018 }, { x: arm + side * 0.13, y: shoulder[1] + 0.225, z: 0.02, rx: 0.002, rz: 0.002 }], n(8), trim, BONE.trunk);
    body.limb(arm, elbow - 0.03, elbow - 0.2, 0.088, 0.074, n(12), plate, fore, 0); body.ball(arm + side * 0.05, elbow - 0.09, 0, 0.045, 0.085, 0.05, n(10), trim, fore);
    body.ball(leg + side * 0.055, hip[1] - 0.13, -0.02, 0.06, 0.15, 0.105, n(12), plate, thigh);
    body.ball(leg, knee + 0.01, -0.07, 0.066, 0.075, 0.05, n(12), trim, shin); body.limb(leg, knee - 0.02, 0.15, 0.094, 0.078, n(12), plate, shin, 0);
  }
  // A fin over the crown and two horns that curl back.
  for (let step = 0; step < 7; step += 1) { const angle = -0.85 + step * 0.36; body.ball(0, HEAD + Math.cos(angle) * 0.178, Math.sin(angle) * 0.186, 0.014, 0.034 + (step % 2) * 0.012, 0.04, n(8), trim, BONE.head); }
  for (const side of [-1, 1]) { const rings = []; for (let step = 0; step <= 9; step += 1) { const t = step / 9, turn = t * 2.5; rings.push({ x: side * (0.118 + Math.sin(turn) * 0.12 + t * 0.03), y: HEAD + 0.1 + (1 - Math.cos(turn)) * 0.09 + t * 0.12, z: 0.02 + t * 0.07, rx: 0.042 * (1 - t) + 0.003, rz: 0.042 * (1 - t) + 0.003 }); } body.tube(rings, n(10), CLOTH.horn, BONE.head); }
}
