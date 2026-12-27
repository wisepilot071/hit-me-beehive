import * as THREE from "three";
import type { Palette } from "../data/palettes";
import { FOG, paperGrain, SHARED } from "./materials";
import type { StageMoment } from "./stages/scenery";

export const WATER_LEVEL = -1.25;

/** Black water. It is see-through, so the upside-down towers and rockets below it look like reflections. */
export class Water {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor(palette: Palette, end: number) {
    const geometry = new THREE.PlaneGeometry(150, -end + 140).rotateX(-Math.PI / 2).translate(0, WATER_LEVEL, end / 2);
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: { ...SHARED, uGrain: { value: paperGrain() }, uDeep: { value: new THREE.Color("#04090B") }, uSky: { value: new THREE.Color(palette.skyLow) }, uCalm: { value: 0 }, ...FOG.uniforms() },
      fog: true, transparent: true, depthWrite: false,
      vertexShader: `varying vec3 vPlace; ${FOG.vertex} void main() { vPlace = (modelMatrix * vec4(position, 1.0)).xyz; vec4 view = viewMatrix * vec4(vPlace, 1.0); vDepth = -view.z; gl_Position = projectionMatrix * view; }`,
      fragmentShader: `${FOG.fragment} uniform float uTime, uFire, uLamps, uCalm; uniform vec3 uFireAt, uFireColor, uHaze, uDeep, uSky; uniform sampler2D uGrain; varying vec3 vPlace;
        void main() {
          vec2 p = vPlace.xz; float slow = uTime * 0.05;
          vec2 wave = vec2(texture2D(uGrain, p * vec2(0.035, 0.11) + slow).b, texture2D(uGrain, p * vec2(0.05, 0.13) - slow * 1.3).b) - 0.5;
          wave *= 1.0 - uCalm * 0.92;
          vec3 normal = normalize(vec3(wave.x * 0.5, 1.0, wave.y * 0.5)), eye = normalize(cameraPosition - vPlace), away = reflect(-eye, normal);
          float glance = pow(1.0 - max(dot(eye, normal), 0.0), 3.0);
          vec3 color = mix(uDeep, uSky * 0.55, glance * 0.7);
          vec3 toFire = normalize(uFireAt - vPlace);
          color += uFireColor * uFire * pow(max(dot(normalize(vec3(away.x, away.y * 0.45, away.z)), normalize(vec3(toFire.x, toFire.y * 0.45, toFire.z))), 0.0), 26.0) * 0.9;
          color += uHaze * uFire * glance * 0.25;
          float ink = smoothstep(0.62, 0.66, texture2D(uGrain, p * vec2(0.03, 0.2) + slow * 0.7).g);
          color += uSky * ink * 0.12 * (1.0 - uCalm);
          gl_FragColor = vec4(mix(color, fogColor, fogShare()), mix(0.62, 0.42, uCalm) + glance * 0.2);
        }`,
    }));
    this.mesh.renderOrder = 1;
  }

  update(moment: StageMoment): void {
    const calm = this.mesh.material.uniforms["uCalm"]!, wanted = moment.phase === "silence" || moment.phase === "fuse" ? 1 : moment.phase === "cheer" ? 0.9 : 0.25;
    calm.value += (wanted - calm.value) * 0.03;
  }
}
