import * as THREE from "three";
import { ROCKET } from "../data/patterns";
import { COLOR } from "../data/palettes";
import { KIND, type RocketPool } from "../rules/rockets";
import { FOG, SHARED } from "./materials";

const MOVE = `
  attribute vec4 aFrom;   // place, time of birth
  attribute vec4 aWay;    // speed, seconds to live
  attribute vec4 aLook;   // kind, age at birth, seed, drop
  uniform float uTime;
  uniform float uMirror;
  ${FOG.vertex}
  float rocketTime() { return uTime + uMirror - aFrom.w; }
  bool flying(float t) { return t >= 0.0 && t < aWay.w; }
  vec3 speedAt(float t) { return aWay.xyz - vec3(0.0, aLook.w * t, 0.0); }
  vec3 placeAt(float t) {
    vec3 place = aFrom.xyz + aWay.xyz * t - vec3(0.0, 0.5 * aLook.w * t * t, 0.0);
    float shake = (t + aLook.y) * 21.0 + aLook.z * 40.0;
    return place + vec3(sin(shake), cos(shake * 1.3), sin(shake * 0.8 + 2.0)) * 0.045;
  }
  uniform vec3 uChair;
  /** 0 right in front of the chair, 1 anywhere else. */
  float clearView(vec3 p) {
    vec3 line = uChair - cameraPosition;
    float along = dot(p - cameraPosition, line) / dot(line, line), aside = length(p - cameraPosition - line * clamp(along, 0.0, 1.0));
    return max(smoothstep(0.7, 2.5, aside), smoothstep(0.92, 1.12, along));
  }
  vec3 mirrored(vec3 p) { return uMirror > 0.0 ? vec3(p.x, -p.y - 1.4, p.z) : p; }`;

/** A stick with a paper tube, lying along +z, 0.6 m long. */
function rocketShape(): THREE.InstancedBufferGeometry {
  const stick = new THREE.BoxGeometry(0.022, 0.022, 0.62).translate(0, 0, -0.1), tube = new THREE.CylinderGeometry(0.05, 0.05, 0.26, 6).rotateX(Math.PI / 2).translate(0, 0, 0.16);
  const parts = [stick.toNonIndexed(), tube.toNonIndexed()], positions: number[] = [], normals: number[] = [], tubes: number[] = [];
  parts.forEach((part, which) => {
    positions.push(...part.getAttribute("position").array);
    normals.push(...part.getAttribute("normal").array);
    for (let index = 0; index < part.getAttribute("position").count; index += 1) tubes.push(which);
  });
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("tube", new THREE.Float32BufferAttribute(tubes, 1));
  return geometry;
}

/**
 * Draws every rocket with one mesh and every trail with another. The first places follow the rules' pool each frame,
 * the rest fill the sky: they fly by themselves on the graphics card and cost nothing once launched.
 */
export class RocketField {
  readonly group = new THREE.Group();
  private readonly from: THREE.InstancedBufferAttribute;
  private readonly way: THREE.InstancedBufferAttribute;
  private readonly look: THREE.InstancedBufferAttribute;
  private next: number = ROCKET.pool;
  private fresh = 0;
  private readonly live: number = ROCKET.pool;

  constructor(readonly size: number, mirror = false) {
    const attribute = () => { const made = new THREE.InstancedBufferAttribute(new Float32Array(size * 4), 4); made.setUsage(THREE.DynamicDrawUsage); return made; };
    this.from = attribute(); this.way = attribute(); this.look = attribute();
    this.group.add(this.heads(0), this.trails(0));
    // The harbour shows the same rockets upside down in the water, one second early.
    if (mirror) this.group.add(this.trails(1));
  }

  private share(geometry: THREE.InstancedBufferGeometry): THREE.InstancedBufferGeometry {
    geometry.setAttribute("aFrom", this.from);
    geometry.setAttribute("aWay", this.way);
    geometry.setAttribute("aLook", this.look);
    geometry.instanceCount = this.size;
    return geometry;
  }

  private heads(mirror: number): THREE.Mesh {
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: SHARED.uTime, uFire: SHARED.uFire, uChair: SHARED.uChair, uMirror: { value: mirror }, ...FOG.uniforms() },
      fog: true,
      vertexShader: `${MOVE}
        attribute float tube;
        varying vec3 vColor;
        void main() {
          float t = rocketTime();
          if (!flying(t)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vec3 way = normalize(speedAt(t)), side = normalize(cross(vec3(0.0, 1.0, 0.01), way)), up = cross(way, side);
          float big = aLook.x > 1.5 && aLook.x < 2.5 ? 1.7 : 1.15;
          vec3 place = mirrored(placeAt(t) + (side * position.x + up * position.y + way * position.z) * big);
          vec4 view = viewMatrix * vec4(place, 1.0);
          gl_Position = projectionMatrix * view;
          vDepth = -view.z;
          // Rockets right in front of the eye would fill the picture.
          if (vDepth < 3.4 || (clearView(place) < 0.5 && vDepth < 6.5)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float pick = fract(aLook.z * 7.0);
          vec3 paper = pick < 0.45 ? vec3(0.62, 0.05, 0.03) : pick < 0.72 ? vec3(0.06, 0.12, 0.42) : vec3(0.8, 0.76, 0.66);
          vColor = mix(vec3(0.5, 0.12, 0.08), paper, tube) * (0.3 + 0.3 * abs(normal.y));
          // The burning end glows, the paper tube stays dark.
          vColor += vec3(1.6, 0.62, 0.12) * smoothstep(0.05, -0.35, position.z);
          if (big > 1.5) vColor = vec3(1.6, 1.0, 0.16);
        }`,
      fragmentShader: `${FOG.fragment}
        varying vec3 vColor;
        void main() { gl_FragColor = vec4(mix(vColor, fogColor, fogShare()), 1.0); }`,
    });
    const mesh = new THREE.Mesh(this.share(rocketShape()), material);
    mesh.frustumCulled = false;
    return mesh;
  }

  private trails(mirror: number): THREE.Mesh {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: SHARED.uTime, uFire: SHARED.uFire, uChair: SHARED.uChair, uMirror: { value: mirror }, uTracer: { value: new THREE.Color(COLOR.tracer) }, uHead: { value: new THREE.Color(COLOR.flash) }, ...FOG.uniforms() },
      fog: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `${MOVE}
        varying vec2 vUv2;
        varying float vSeed;
        varying float vKind;
        varying float vLong, vClear;
        void main() {
          float t = rocketTime();
          if (!flying(t)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float age = t + aLook.y;
          vec3 speed = speedAt(t);
          float fast = length(speed), gold = step(1.5, aLook.x) * step(aLook.x, 2.5);
          float longness = min(age, 0.17 + 0.11 * fract(aLook.z * 13.0) + gold * 0.35) * fast;
          vec3 tip = placeAt(t), way = speed / max(fast, 0.001);
          vec3 along = tip - way * longness * position.y;
          along.y += position.y * position.y * aLook.w * 0.02;
          vec3 toEye = normalize(cameraPosition - along), side = normalize(cross(way, toEye));
          float wide = mix(0.06, 0.15, position.y * position.y) * (1.0 + gold * 0.8);
          vec4 view = viewMatrix * vec4(mirrored(along + side * position.x * wide), 1.0);
          gl_Position = projectionMatrix * view;
          vDepth = -view.z;
          vUv2 = position.xy;
          vSeed = aLook.z;
          vKind = aLook.x;
          vLong = longness;
          vClear = clearView(along);
        }`,
      fragmentShader: `${FOG.fragment}
        uniform vec3 uTracer, uHead;
        uniform float uMirror, uFire;
        varying vec2 vUv2;
        varying float vSeed, vKind, vLong, vClear;
        float grain(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1)) + vSeed * 57.0) * 43758.5453); }
        void main() {
          float along = vUv2.y, across = abs(vUv2.x);
          // Sparks fall out of the tail: a solid line near the head, loose grains behind it.
          float grains = step(0.42 + along * 0.5, grain(floor(vec2(vUv2.x * 6.0, along * vLong * 46.0))));
          float body = (1.0 - smoothstep(0.1, 1.0, across)) * (1.0 - along);
          float light = mix(body * 1.5, grains * (1.0 - along) * (1.0 - across * 0.7), smoothstep(0.06, 0.5, along));
          vec3 color = mix(uHead * 1.35, uTracer * 1.05, smoothstep(0.0, 0.2, along));
          if (vKind > 1.5 && vKind < 2.5) color = vec3(2.4, 1.6, 0.35);
          if (vKind > 2.5 && vKind < 3.5) color = mix(uHead * 2.0, vec3(1.3, 0.75, 0.55), along);
          // The fuller the sky, the less each streak adds, and the more orange it is. Otherwise the climax would only be white.
          float full = uFire * uFire, close = smoothstep(1.2, 4.5, vDepth) * mix(0.05, 1.0, vClear) * mix(0.75, 0.34, full);
          color = mix(color, vec3(1.45, 0.62, 0.13), full * 0.55 * step(vKind, 1.5));
          gl_FragColor = vec4(color * light * close * (1.0 - fogShare() * 0.7) * (uMirror > 0.5 ? 0.42 : 1.0), 1.0);
        }`,
    });
    const mesh = new THREE.Mesh(this.share(geometry), material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    return mesh;
  }

  private put(index: number, kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, age: number, drop: number): void {
    const at = index * 4, seed = (index * 0.61803) % 1;
    (this.from.array as Float32Array).set([x, y, z, SHARED.uTime.value], at);
    (this.way.array as Float32Array).set([vx, vy, vz, life], at);
    (this.look.array as Float32Array).set([kind, age, seed, drop], at);
  }

  /** A rocket that only fills the sky. */
  decor(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number): void {
    this.put(this.next, KIND.plain, x, y, z, vx, vy, vz, life, 0, ROCKET.drop);
    this.next = this.next + 1 >= this.size ? this.live : this.next + 1;
    this.fresh += 1;
  }

  clear(): void { (this.way.array as Float32Array).fill(0); this.fresh = this.size; }

  /** Copies the rules' rockets and sends only what changed to the graphics card. */
  update(pool: RocketPool): void {
    for (let index = 0; index < pool.size; index += 1) {
      const kind = pool.kind[index]!;
      if (kind === KIND.none) { this.way.array[index * 4 + 3] = 0; continue; }
      this.put(index, kind, pool.px[index]!, pool.py[index]!, pool.pz[index]!, pool.vx[index]!, pool.vy[index]!, pool.vz[index]!, 0.2, pool.age[index]!, 0);
    }
    const decor = Math.min(this.fresh, this.size - this.live), wrapped = this.next - decor < this.live;
    for (const attribute of [this.from, this.way, this.look]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.live * 4);
      if (decor > 0) attribute.addUpdateRange((wrapped ? this.live : this.next - decor) * 4, (wrapped ? this.size - this.live : decor) * 4);
      attribute.needsUpdate = true;
    }
    this.fresh = 0;
  }
}
