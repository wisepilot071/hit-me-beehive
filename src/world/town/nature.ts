import * as THREE from "three";
import type { Random } from "../../core/random";
import { bakeLamps } from "../bake";
import type { Folder } from "../folder";
import type { Lamp } from "../lights";
import { BUILT, drawn } from "../look";

export interface TreeSpot { x: number; z: number; size: number; kind: number }

/** A twig full of leaves on a clear ground, painted for leaf cards. */
function leaves(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas"), pen = canvas.getContext("2d")!;
  canvas.width = canvas.height = 256;
  for (let leaf = 0; leaf < 62; leaf += 1) {
    const angle = leaf * 2.399, far = Math.sqrt(leaf / 62) * 98;
    pen.save(); pen.translate(128 + Math.cos(angle) * far, 128 + Math.sin(angle) * far); pen.rotate(angle + Math.sin(leaf) * 0.8);
    const light = 178 + ((leaf * 37) % 78); pen.fillStyle = `rgb(${light},${light},${light})`;
    pen.beginPath(); pen.moveTo(-20, 0); pen.quadraticCurveTo(0, -15, 22, 0); pen.quadraticCurveTo(0, 15, -20, 0); pen.fill();
    pen.strokeStyle = "rgba(90,90,90,.5)"; pen.lineWidth = 1.6; pen.beginPath(); pen.moveTo(-18, 0); pen.lineTo(19, 0); pen.stroke();
    pen.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  return texture;
}

/** One crown: cards on a few overlapping balls. Their normals point away from the middle, so that light rolls softly over the tree. */
function crown(cards: number, random: Random): THREE.BufferGeometry {
  const spots: number[] = [], normals: number[] = [], uvs: number[] = [], turn = new THREE.Quaternion(), balls = [[0, 0, 0, 1.25], [0.85, -0.25, 0.3, 0.85], [-0.8, -0.2, 0.35, 0.85], [0.1, -0.3, -0.85, 0.85], [0.05, 0.75, 0.1, 0.8]] as const;
  for (let card = 0; card < cards; card += 1) {
    const [bx, by, bz, br] = balls[card % balls.length]!, up = random.range(-0.75, 1), flat = Math.sqrt(1 - up * up), angle = random.range(0, 6.283), way = new THREE.Vector3(Math.cos(angle) * flat, up, Math.sin(angle) * flat), middle = way.clone().multiplyScalar(br * random.range(0.72, 1)).add(new THREE.Vector3(bx, by, bz)), size = random.range(0.42, 0.66);
    turn.setFromUnitVectors(new THREE.Vector3(0, 0, 1), way.clone().add(new THREE.Vector3(random.range(-0.7, 0.7), random.range(-0.5, 0.7), random.range(-0.7, 0.7))).normalize());
    const normal = middle.clone().normalize();
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) { const corner = new THREE.Vector3(a * size, b * size, 0).applyQuaternion(turn).add(middle); spots.push(corner.x, corner.y, corner.z); normals.push(normal.x, normal.y, normal.z); uvs.push((a + 1) / 2, (b + 1) / 2); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3)); geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3)); geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return geometry;
}

const GREENS = ["#58B368", "#3E9E72", "#8CC65A"] as const;

/** All trees of the town: trunks go into the street mesh, crowns are one instanced mesh that sways in the wind. A crown between the camera and the player draws back. */
export function plantTrees(spots: readonly TreeSpot[], folder: Folder, lamps: readonly Lamp[], random: Random, cards: number): THREE.InstancedMesh {
  const texture = leaves(), geometry = crown(cards, random), count = spots.length, colors = new Float32Array(count * 3), heads = new Float32Array(count * 3), color = new THREE.Color();
  const material = drawn({
    key: "leaves", rim: 0.7, uniforms: { uLeaf: { value: texture }, uBloom: BUILT.uBloom }, vertexHead: "uniform vec3 uHero; attribute vec3 aGreen; varying vec3 vGreen; varying vec2 vLeaf;",
    vertexBody: "vLeaf = uv; vGreen = aGreen; vec3 crown = instanceMatrix[3].xyz, sight = uHero - cameraPosition; float along = clamp(dot(crown - cameraPosition, sight) / dot(sight, sight), 0.0, 1.0); transformed *= mix(0.5, 1.0, smoothstep(1.1, 2.8, length(crown - cameraPosition - sight * along))) * smoothstep(1.3, 2.9, distance(crown, cameraPosition)); float wind = uTime * 1.3 + instanceMatrix[3].x * 0.3; transformed.x += sin(wind + position.y * 1.7) * 0.05 * (1.0 + position.y); transformed.z += cos(wind * 0.8 + position.x * 2.0) * 0.045;",
    fragmentHead: "varying vec3 vGreen; varying vec2 vLeaf; uniform sampler2D uLeaf; uniform float uBloom;",
    fragmentBody: "vec4 leaf = texture2D(uLeaf, vLeaf); if (leaf.a < 0.5) discard; vec3 blossom = mix(vec3(0.82, 0.2, 0.42), vec3(1.0, 0.56, 0.72), smoothstep(0.62, 1.0, leaf.r)); diffuseColor.rgb = mix(vGreen * (0.55 + leaf.r * 0.65), blossom, uBloom * step(0.25, fract(vGreen.g * 37.0) + 0.3)); paintGlow += diffuseColor.rgb * 0.05;",
  }, false, THREE.DoubleSide);
  const mesh = new THREE.InstancedMesh(geometry, material, count), matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  material.defines = { ...material.defines, USE_UV: "" };
  spots.forEach(({ x, z, size, kind }, index) => {
    const high = 2.5 * size + 0.5, wood = kind === 2 ? "#B9A48C" : "#8A6248";
    folder.post(x, 0, z, 0.15 * size, high, 8, wood, { taper: 0.7 });
    for (const [a, b] of [[0.6, 0.3], [-0.55, 0.35], [0.1, -0.6]] as const) folder.bar([x, high * 0.72, z], [x + a * size, high + 0.35 * size, z + b * size], 0.13 * size, wood);
    folder.box(x, 0, z, 1.1, 0.09, 1.1, "#7C6A5A"); folder.box(x, 0.09, z, 0.92, 0.03, 0.92, "#5B4A40");
    mesh.setMatrixAt(index, matrix.compose(new THREE.Vector3(x, high + 0.85 * size, z), turn.setFromAxisAngle(up, random.range(0, 6.28)), new THREE.Vector3(size, size * (kind === 1 ? 1.3 : 1.02), size)));
    color.set(GREENS[kind]!).offsetHSL(random.range(-0.02, 0.02), 0, random.range(-0.04, 0.05)).toArray(colors, index * 3);
    heads.set([x, high, z], index * 3);
  });
  geometry.setAttribute("aGreen", new THREE.InstancedBufferAttribute(colors, 3));
  geometry.setAttribute("aHead", new THREE.InstancedBufferAttribute(heads, 3));
  bakeLamps(geometry, lamps, "aHead", 0.35);
  geometry.deleteAttribute("aHead");
  mesh.frustumCulled = false;
  return mesh;
}
