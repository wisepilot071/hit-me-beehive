import * as THREE from "three";
import { Folder } from "./folder";
import { townMaterial } from "./look";
import { paperGrain, SHARED } from "./materials";

/** A column of drawn flames around a body: the sign that a power burns. */
export function auraMesh(radius: number, height: number): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.75, radius, height, 28, 1, true).translate(0, height / 2, 0), new THREE.ShaderMaterial({
    uniforms: { uTime: SHARED.uTime, uGrain: { value: paperGrain() }, uColor: { value: new THREE.Color() }, uPower: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vAt; uniform float uTime, uPower; void main() { vAt = uv; vec3 p = position; p.xz *= 1.0 + sin(uv.y * 7.0 - uTime * 9.0) * 0.07; p.y *= 0.4 + uPower * 0.6; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
    fragmentShader: `varying vec2 vAt; uniform float uTime, uPower; uniform vec3 uColor; uniform sampler2D uGrain;
      void main() {
        float tongue = texture2D(uGrain, vec2(vAt.x * 2.0, vAt.y * 0.28 - uTime * 0.55)).a * 0.6 + texture2D(uGrain, vec2(vAt.x * 5.0, vAt.y * 0.6 - uTime * 1.0)).a * 0.5, body = tongue - vAt.y * 0.75;
        // Two flat tones, like painted flames.
        float outer = step(0.2, body), inner = step(0.36, body);
        gl_FragColor = vec4((uColor * outer * 0.22 + uColor * inner * 0.2) * uPower * smoothstep(0.0, 0.08, vAt.y), 1.0);
      }`,
  }));
  mesh.renderOrder = 6; mesh.frustumCulled = false; mesh.visible = false;
  return mesh;
}

/** A turning seal of light on the ground: rings, points and strokes made for this game. */
export function sealMesh(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { uTime: SHARED.uTime, uColor: { value: new THREE.Color() }, uPower: { value: 0 }, uPoints: { value: 6 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 vAt; uniform float uTime, uPower, uPoints; uniform vec3 uColor;
      float line(float d, float w) { return smoothstep(w, w * 0.35, abs(d)); }
      void main() {
        float far = length(vAt), turn = atan(vAt.y, vAt.x), part = 6.28318 / uPoints;
        float ink = line(far - 0.95, 0.02) + line(far - 0.88, 0.009) + line(far - 0.5, 0.012);
        float spin = turn + uTime * 0.9, wedge = mod(spin, part) - part * 0.5;
        ink += line(cos(wedge) * far - 0.62 * cos(part * 0.5), 0.012) * step(far, 0.66);
        float back = turn - uTime * 0.6, tooth = mod(back, part * 0.5) - part * 0.25; ink += step(abs(tooth), 0.05) * step(0.7, far) * step(far, 0.84);
        ink += line(length(vec2(cos(wedge), sin(wedge)) * far - vec2(0.74, 0.0)) - 0.075, 0.014);
        ink = ink * 0.75 + pow(max(0.0, 1.0 - far), 3.0) * 0.14 * (0.8 + 0.2 * sin(uTime * 10.0));
        gl_FragColor = vec4((uColor * 1.3 + 0.12) * ink * uPower * step(far, 1.0), 1.0);
      }`,
  }));
  mesh.renderOrder = 5; mesh.frustumCulled = false; mesh.visible = false;
  return mesh;
}

/** A ball of turning wind with a white heart. */
export function orbMesh(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.ShaderMaterial({
    uniforms: { uTime: SHARED.uTime, uColor: { value: new THREE.Color() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec3 vWay, vNorm, vEye; void main() { vWay = position; vec4 view = modelViewMatrix * vec4(position, 1.0); vNorm = normalize(normalMatrix * normal); vEye = -view.xyz; gl_Position = projectionMatrix * view; }",
    fragmentShader: `varying vec3 vWay, vNorm, vEye; uniform float uTime; uniform vec3 uColor;
      void main() {
        float face = max(dot(vNorm, normalize(vEye)), 0.0), swirl = 0.0;
        for (int i = 0; i < 3; i++) { float k = float(i) * 2.1; vec3 axis = normalize(vec3(sin(k), cos(k * 1.7), sin(k * 0.6 + 1.0))); float h = dot(vWay, axis); vec3 side = normalize(vWay - axis * h + 0.001); float a = atan(side.x + side.y, side.z) + uTime * (7.0 + k) + h * 5.0; swirl += smoothstep(0.75, 0.95, sin(a * 2.0)) * (1.0 - abs(h)); }
        vec3 color = vec3(1.9) * smoothstep(0.86, 0.95, face) + uColor * (0.35 + swirl * 0.9 + 1.1 * step(face, 0.42));
        gl_FragColor = vec4(color, 1.0);
      }`,
  }));
  mesh.renderOrder = 7; mesh.visible = false;
  return mesh;
}

/** Two wings of fire that beat slowly. */
export function wingsMesh(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const spots: number[] = [], uvs: number[] = [], sides: number[] = [];
  for (const side of [-1, 1]) for (let feather = 0; feather < 7; feather += 1) {
    const turn = 0.95 - feather * 0.27, long = 2.5 - Math.abs(feather - 2) * 0.2, root = [side * 0.16, 1.32 - feather * 0.035, 0.2] as const, tip = [root[0] + side * Math.cos(turn) * long, root[1] + Math.sin(turn) * long, 0.45 + feather * 0.05] as const, wide = 0.24;
    const low = [root[0] + side * Math.cos(turn - 0.2) * long * 0.55, root[1] + Math.sin(turn - 0.2) * long * 0.55 - wide, 0.35] as const, high = [root[0] + side * Math.cos(turn + 0.1) * long * 0.55, root[1] + Math.sin(turn + 0.1) * long * 0.55 + wide * 0.6, 0.32] as const;
    for (const [point, u, v] of [[root, 0, 0.5], [low, 0.55, 0], [tip, 1, 0.5], [root, 0, 0.5], [tip, 1, 0.5], [high, 0.55, 1]] as const) { spots.push(...point); uvs.push(u, v); sides.push(side); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3)); geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2)); geometry.setAttribute("aSide", new THREE.Float32BufferAttribute(sides, 1));
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { uTime: SHARED.uTime, uColor: { value: new THREE.Color() }, uPower: { value: 0 }, uGrain: { value: paperGrain() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "attribute float aSide; varying vec2 vAt; uniform float uTime, uPower; void main() { vAt = uv; vec3 p = position; float beat = sin(uTime * 5.0) * 0.32 * uv.x + (1.0 - uPower) * 1.1; float c = cos(beat * aSide), s = sin(beat * aSide); p.xy = vec2(p.x * c + (p.y - 1.3) * s, -p.x * s + (p.y - 1.3) * c + 1.3); p.z += uv.x * uv.x * 0.7; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
    fragmentShader: "varying vec2 vAt; uniform float uTime, uPower; uniform vec3 uColor; uniform sampler2D uGrain; void main() { float torn = texture2D(uGrain, vec2(vAt.x * 0.5 - uTime * 0.7, vAt.y * 0.4)).a; float body = step(vAt.x * 0.9, torn + 0.35); vec3 color = mix(vec3(1.6, 1.2, 0.5), uColor, smoothstep(0.1, 0.75, vAt.x + abs(vAt.y - 0.5) * 0.6)); gl_FragColor = vec4(color * body * uPower * 0.95, 1.0); }",
  }));
  mesh.renderOrder = 6; mesh.visible = false; mesh.frustumCulled = false;
  return mesh;
}

/** A broad black sword, as long as its owner, with a burning edge. */
export function swordMesh(): THREE.Mesh {
  const folder = new Folder(), black = "#1B1A2B", glow = "#FF3D9E";
  folder.box(0, 0, 0, 0.055, 0.42, 0.055, "#3A3350"); for (let wrap = 0; wrap < 5; wrap += 1) folder.box(0, 0.04 + wrap * 0.08, 0, 0.07, 0.03, 0.07, "#D8D2F0");
  folder.ball(0, -0.05, 0, 0.055, glow, { glow: 1.2 }); folder.box(0, 0.42, 0, 0.5, 0.09, 0.12, black); for (const side of [-1, 1]) folder.box(side * 0.27, 0.42, 0, 0.12, 0.24, 0.08, black, { roll: side * 0.6, taper: 0.2 });
  folder.box(0, 0.51, 0, 0.3, 1.25, 0.05, black); folder.box(0.02, 1.76, 0, 0.3, 0.42, 0.05, black, { taper: 0.08 });
  folder.box(-0.155, 0.51, 0, 0.022, 1.3, 0.058, glow, { glow: 1.7 }); folder.box(0.155, 0.51, 0, 0.022, 1.3, 0.058, glow, { glow: 1.7 });
  for (const [y, x] of [[0.7, -0.05], [0.98, 0.05], [1.26, -0.04], [1.5, 0.03]] as const) folder.box(x, y, 0, 0.03, 0.22, 0.064, glow, { roll: x * 9, glow: 1.5 });
  const mesh = folder.mesh(townMaterial());
  mesh.frustumCulled = false;
  return mesh;
}

export function crownMesh(): THREE.Mesh {
  const folder = new Folder(), gold = "#FFD65A";
  folder.post(0, 0, 0, 0.165, 0.06, 18, gold, { glow: 0.5 });
  for (let point = 0; point < 8; point += 1) { const angle = (point / 8) * Math.PI * 2, x = Math.sin(angle) * 0.155, z = Math.cos(angle) * 0.155, tall = point % 2 ? 0.13 : 0.21; folder.box(x, 0.04, z, 0.075, tall, 0.03, gold, { yaw: angle, taper: 0.1, glow: 0.6 }); folder.ball(x, 0.06 + tall, z, 0.022, ["#5CE0FF", "#FF5A9E", "#8AF0A8", "#B79CFF"][point % 4]!, { glow: 1.5 }); }
  const mesh = folder.mesh(townMaterial());
  mesh.frustumCulled = false; mesh.visible = false;
  return mesh;
}

/** A small motor bike with a round lamp. It stands on y 0 and drives towards -z. */
export function bikeShape(paint: string): Folder {
  const folder = new Folder(), dark = "#20283C", steel = "#C9D4E6";
  for (const z of [-0.72, 0.68]) { folder.post(-0.055, 0.34, z, 0.34, 0.11, 18, dark, { roll: -Math.PI / 2 }); folder.post(-0.062, 0.34, z, 0.2, 0.124, 14, steel, { roll: -Math.PI / 2 }); folder.box(0, 0.62, z, 0.18, 0.05, 0.5, paint); }
  folder.box(0, 0.36, 0.05, 0.26, 0.32, 0.55, dark); folder.box(0, 0.7, -0.12, 0.27, 0.24, 0.56, paint, { taper: 0.82 }); folder.box(0, 0.78, 0.42, 0.26, 0.11, 0.62, "#3A2C24"); folder.box(0, 0.62, 0.72, 0.2, 0.2, 0.25, paint);
  for (const side of [-0.09, 0.09]) folder.bar([side, 0.34, -0.74], [side, 0.98, -0.5], 0.045, steel);
  folder.bar([-0.32, 1.04, -0.42], [0.32, 1.04, -0.42], 0.045, dark); for (const side of [-0.3, 0.3]) folder.bar([side, 1.04, -0.42], [side * 1.2, 1.24, -0.38], 0.02, steel);
  folder.post(0, 0.88, -0.66, 0.11, 0.1, 14, steel, { pitch: Math.PI / 2 }); folder.post(0, 0.88, -0.7, 0.09, 0.05, 14, "#FFF3C8", { pitch: Math.PI / 2, glow: 1.6 }); folder.box(0, 0.68, 0.86, 0.14, 0.07, 0.03, "#FF5A5A", { glow: 1.4 });
  folder.bar([0.15, 0.32, 0], [0.17, 0.3, 0.8], 0.09, steel);
  return folder;
}
