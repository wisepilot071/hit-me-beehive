import * as THREE from "three";
import { paint, type PaintOptions } from "./materials";

/** Four clean steps from shade to light, as in a drawn film. */
const RAMP = [92, 150, 214, 255];
let ramp: THREE.DataTexture | null = null;

function steps(): THREE.DataTexture {
  if (!ramp) {
    ramp = new THREE.DataTexture(new Uint8Array(RAMP), RAMP.length, 1, THREE.RedFormat);
    ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
    ramp.needsUpdate = true;
    ramp.userData["shared"] = true;
  }
  return ramp;
}

/** A surface with drawn light. Everything in the town uses it. */
export const drawn = (options: PaintOptions, colors = true, side: THREE.Side = THREE.FrontSide): THREE.Material => paint(new THREE.MeshToonMaterial({ vertexColors: colors, gradientMap: steps(), side }), { clean: true, ...options });

/** Trunks, posts and leaves between the camera and the player open up around the player, with a soft dotted rim. */
export const WINDOW = {
  head: "uniform vec3 uHero;",
  body: `vec3 sight = uHero - cameraPosition; float along = dot(vWorld - cameraPosition, sight) / dot(sight, sight);
    if (along > 0.0 && along < 0.86) { float off = length(vWorld - cameraPosition - sight * along), dots = fract(dot(floor(gl_FragCoord.xy * 0.5), vec2(0.5, 0.25))); if (off < 0.62 + dots * 0.4) discard; }`,
};

/** Clear colours: glass mirrors the sky, windows have their own lamps, the rest is smooth paint with a little dirt. */
export const townMaterial = (): THREE.Material => drawn({
  key: "town", scorch: true, rim: 0.5, uniforms: { uBuilt: BUILT.uBuilt, uLampPower: BUILT.uLampPower }, vertexHead: "attribute float stuff; varying float vStuff;", vertexBody: "vStuff = stuff;",
  fragmentHead: `varying float vStuff; uniform float uBuilt, uLampPower; ${WINDOW.head}`,
  fragmentBody: `${WINDOW.body}
    if (vStuff > 3.5) {
      // A window: the number after the point says how early its lamp goes on when the town gets better.
      float early = fract(vStuff), on = step(early, 0.34 + uBuilt * 0.66); vec3 warm = early * 7.0 - floor(early * 7.0) < 0.62 ? vec3(1.0, 0.74, 0.36) : vec3(0.5, 0.86, 1.0);
      vec2 pane = fract(paintUv * 1.7); diffuseColor.rgb = mix(vec3(0.055, 0.1, 0.19), warm, on * 0.7); paintGlow += warm * on * (0.62 + 0.25 * pane.y);
    } else if (vStuff > 2.5) { diffuseColor.rgb *= 0.75; }
    else if (vStuff > 1.5) { diffuseColor.rgb *= 0.93 + 0.1 * step(0.5, fract(vWorld.y * 7.0)); }
    else if (vStuff > 0.5 && paintSide.y < 0.5) { vec2 tile = abs(fract(paintUv * vec2(3.0, 6.0)) - 0.5); float fade = smoothstep(0.7, 0.15, fwidth(paintUv.y) * 6.0); diffuseColor.rgb *= 1.0 - smoothstep(0.44, 0.48, max(tile.x, tile.y)) * 0.13 * fade; }`,
  normals: `if (vStuff > 2.5) { vec3 seen = reflect(normalize(vWorld - cameraPosition), inverseTransformDirection(normal, viewMatrix)); paintGlow += mix(vec3(0.05, 0.12, 0.26), vec3(0.35, 0.3, 0.5), smoothstep(-0.1, 0.5, seen.y)) * 0.22 + uFireColor * uFire * pow(max(dot(seen, normalize(uFireAt - vWorld)), 0.0), 8.0) * 0.9; }`,
});

/** What the player has built so far, 0 to 1, for windows and lamps. */
export const BUILT = { uBuilt: { value: 0 }, uLampPower: { value: 0.75 }, uBloom: { value: 0 } };
