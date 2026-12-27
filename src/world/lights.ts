import * as THREE from "three";
import { COLOR } from "../data/palettes";
import { TEXT } from "../data/text";
import type { Mirrored } from "./ash";
import { FOG, paint, SHARED } from "./materials";

export type LampKind = "lantern" | "bulb" | "tube" | "street";
export interface Lamp { x: number; y: number; z: number; color: string; kind: LampKind; power?: number; size?: number }

const WORDS = [TEXT.signs.peace, TEXT.signs.luck, TEXT.signs.joy, TEXT.signs.rest];

/** Yellow paper with ribs and one red English word, four different ones on a sheet. */
function lanternPaper(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas"), pen = canvas.getContext("2d")!;
  canvas.width = 1024; canvas.height = 512;
  WORDS.forEach((word, index) => {
    const x = (index % 2) * 512, y = Math.floor(index / 2) * 256;
    pen.fillStyle = COLOR.lantern; pen.fillRect(x, y, 512, 256);
    pen.fillStyle = "rgba(150,70,0,.35)";
    for (let rib = 0; rib < 9; rib += 1) pen.fillRect(x, y + rib * 29, 512, 4);
    pen.fillStyle = "#B01E14";
    pen.fillRect(x, y, 512, 22); pen.fillRect(x, y + 234, 512, 22);
    pen.font = '78px "Dela Gothic One", sans-serif'; pen.textAlign = "center"; pen.textBaseline = "middle";
    pen.fillText(word, x + 128, y + 130); pen.fillText(word, x + 384, y + 130);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** All small lights of a stage. They are glowing shapes with a halo, never real lights, so there can be hundreds. */
export class Lamps {
  readonly group = new THREE.Group();
  readonly mirrored: Mirrored[];

  constructor(readonly lamps: readonly Lamp[]) {
    const lanterns = lamps.filter((lamp) => lamp.kind === "lantern"), others = lamps.filter((lamp) => lamp.kind !== "lantern");
    if (lanterns.length > 0) this.group.add(this.paper(lanterns));
    if (others.length > 0) this.group.add(this.glass(others));
    this.group.add(this.halos());
    this.mirrored = lamps.map((lamp) => ({ x: lamp.x, y: lamp.y, z: lamp.z, color: new THREE.Color(lamp.color).multiplyScalar(lamp.power ?? 1) }));
  }

  private paper(lamps: readonly Lamp[]): THREE.InstancedMesh {
    const geometry = new THREE.CylinderGeometry(0.19, 0.19, 0.6, 10, 4, false), spots = geometry.getAttribute("position"), offsets = new Float32Array(lamps.length * 3);
    for (let index = 0; index < spots.count; index += 1) { const swell = 1 + 0.55 * (1 - Math.pow(spots.getY(index) / 0.3, 2)); spots.setX(index, spots.getX(index) * swell); spots.setZ(index, spots.getZ(index) * swell); }
    geometry.computeVertexNormals();
    lamps.forEach((_, index) => offsets.set([(index % 2) * 0.5, (Math.floor(index / 2) % 2) * 0.5, Math.random() * 6], index * 3));
    geometry.setAttribute("aWord", new THREE.InstancedBufferAttribute(offsets, 3));
    const material = paint(new THREE.MeshLambertMaterial({ color: "#ffffff" }), {
      key: "lantern", rim: 0.2, uniforms: { uPaper: { value: lanternPaper() } }, vertexHead: "attribute vec3 aWord; varying vec2 vPaper; uniform float uFire;",
      vertexBody: `vPaper = vec2(uv.x * 0.5 + aWord.x, uv.y * 0.5 + aWord.y);
        // A lantern right in front of the camera shrinks away instead of filling the picture.
        transformed *= smoothstep(1.6, 4.6, distance(cameraPosition, instanceMatrix[3].xyz));
        float swing = sin(uTime * 1.6 + aWord.z) * (0.05 + uFire * 0.22);
        transformed.x += swing * (0.4 - transformed.y); transformed.z += cos(uTime * 1.3 + aWord.z) * (0.03 + uFire * 0.12) * (0.4 - transformed.y);`,
      fragmentHead: "uniform sampler2D uPaper; varying vec2 vPaper;",
      fragmentBody: "vec3 skin = texture2D(uPaper, vPaper).rgb; diffuseColor.rgb = skin; paintGlow += skin * uLamps * (1.15 - abs(fract(vPaper.y * 2.0) - 0.42) * 1.1);",
    });
    return this.place(new THREE.InstancedMesh(geometry, material, lamps.length), lamps);
  }

  private glass(lamps: readonly Lamp[]): THREE.InstancedMesh {
    const material = new THREE.MeshBasicMaterial({ color: "#ffffff" });
    material.onBeforeCompile = (shader) => {
      shader.uniforms["uLamps"] = SHARED.uLamps;
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uLamps;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= 0.12 + uLamps * 2.1;");
    };
    const mesh = this.place(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.1, 1), material, lamps.length), lamps), color = new THREE.Color();
    lamps.forEach((lamp, index) => mesh.setColorAt(index, color.set(lamp.color)));
    return mesh;
  }

  private place(mesh: THREE.InstancedMesh, lamps: readonly Lamp[]): THREE.InstancedMesh {
    const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    lamps.forEach((lamp, index) => {
      const size = lamp.size ?? 1, long = lamp.kind === "tube" ? 9 : 1;
      mesh.setMatrixAt(index, matrix.compose(new THREE.Vector3(lamp.x, lamp.y, lamp.z), turn.setFromAxisAngle(up, lamp.kind === "tube" ? 0 : Math.sin(index * 1.7) * 0.4 - Math.PI / 2), new THREE.Vector3(size, size * (long > 1 ? 0.6 : 1), size * long)));
    });
    mesh.frustumCulled = false;
    return mesh;
  }

  private halos(): THREE.Points {
    const geometry = new THREE.BufferGeometry(), spots: number[] = [], colors: number[] = [], color = new THREE.Color();
    for (const lamp of this.lamps) { spots.push(lamp.x, lamp.y, lamp.z); color.set(lamp.color).multiplyScalar((lamp.power ?? 1) * (lamp.kind === "street" ? 1.5 : 0.8)); colors.push(color.r, color.g, color.b, lamp.kind === "street" ? 2.6 : lamp.kind === "tube" ? 1.8 : 1.3); }
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
    geometry.setAttribute("aGlow", new THREE.Float32BufferAttribute(colors, 4));
    const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
      uniforms: { uLamps: SHARED.uLamps, uSize: { value: 700 }, ...FOG.uniforms() }, fog: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aGlow; varying vec3 vGlow2; uniform float uSize; ${FOG.vertex} void main() { vGlow2 = aGlow.rgb; vec4 view = modelViewMatrix * vec4(position, 1.0); vDepth = -view.z; view.xyz *= 0.985; gl_Position = projectionMatrix * view; gl_PointSize = min(uSize * aGlow.a / vDepth, 420.0); }`,
      fragmentShader: `${FOG.fragment} varying vec3 vGlow2; uniform float uLamps; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float soft = pow(max(0.0, 1.0 - d), 2.6); gl_FragColor = vec4(vGlow2 * soft * 0.42 * uLamps * (1.0 - fogShare() * 0.7), 1.0); }`,
    }));
    points.renderOrder = 3;
    return points;
  }

  /** The strongest lights near a point, for the wet floor. */
  near(at: THREE.Vector3, count: number): Mirrored[] {
    return [...this.mirrored].sort((a, b) => Math.abs(a.z - at.z + 5) + Math.abs(a.x - at.x) * 0.5 - Math.abs(b.z - at.z + 5) - Math.abs(b.x - at.x) * 0.5).slice(0, count);
  }
}
