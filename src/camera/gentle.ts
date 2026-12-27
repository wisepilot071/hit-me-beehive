import { BlendFunction, Effect, ShaderPass } from "postprocessing";
import * as THREE from "three";

/** The picture is watched in this many fields. */
const FIELDS = { x: 8, y: 6 }, SMALL = { x: 128, y: 96 };
/**
 * Strong brightening is only possible at the start of each period, for a moment. Both in seconds. Three flashes and a half need three brightenings with a
 * darkening before and after them. That takes at least two periods without one moment, and this must be longer than a second.
 */
const PERIOD = 0.54, OPEN = 0.07;
/** Smaller steps than this do not count as a flash. A tenth of full brightness is the common limit. */
const STEP = 0.06;

const VERTEX = "varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }";
const target = (width: number, height: number, filter: THREE.MagnificationTextureFilter): THREE.WebGLRenderTarget =>
  new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, minFilter: filter, magFilter: filter, depthBuffer: false });

/**
 * The last guard against flashing: it works on the finished picture and cannot be switched off. The whole picture shares one beat of
 * 0.54 seconds. Each field may brighten strongly only once in every beat. If more light comes at another moment, the field is dimmed
 * until the next beat. Getting darker is always allowed, so there can never be more than three flashes in a second.
 */
export class GentleLight extends Effect {
  private readonly small = target(SMALL.x, SMALL.y, THREE.LinearFilter);
  /** Light shown, lowest light since the last beat, whether this beat was already used, and the dimming. */
  private memory = target(FIELDS.x, FIELDS.y, THREE.LinearFilter);
  private spare = target(FIELDS.x, FIELDS.y, THREE.LinearFilter);
  private clock = 0;
  private readonly shrink = new ShaderPass(new THREE.ShaderMaterial({
    uniforms: { uPicture: { value: null }, uPixel: { value: new THREE.Vector2(1 / SMALL.x, 1 / SMALL.y) } }, vertexShader: VERTEX, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 vUv; uniform sampler2D uPicture; uniform vec2 uPixel;
      void main() {
        float light = 0.0;
        for (int i = 0; i < 9; i++) light += dot(clamp(texture2D(uPicture, vUv + (vec2(mod(float(i), 3.0), floor(float(i) / 3.0)) - 1.0) * uPixel * 0.33).rgb, 0.0, 1.0), vec3(0.2126, 0.7152, 0.0722));
        gl_FragColor = vec4(light / 9.0);
      }`,
  }), "uPicture");
  private readonly judge = new ShaderPass(new THREE.ShaderMaterial({
    uniforms: { uSmall: { value: null }, uMemory: { value: null }, uOpen: { value: 0 }, uFresh: { value: 1 } }, vertexShader: VERTEX, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 vUv; uniform sampler2D uSmall, uMemory; uniform float uOpen, uFresh;
      void main() {
        const vec2 fields = vec2(${FIELDS.x}.0, ${FIELDS.y}.0); vec2 corner = floor(vUv * fields) / fields;
        float light = 0.0;
        for (int i = 0; i < 64; i++) light += texture2D(uSmall, corner + (vec2(mod(float(i), 8.0), floor(float(i) / 8.0)) + 0.5) / 8.0 / fields).r;
        light /= 64.0;
        vec4 before = texture2D(uMemory, vUv);
        float shown = before.r, lowest = before.g, used = uOpen > 0.5 ? before.b : 0.0;
        if (uFresh > 0.5) shown = lowest = light;
        if (light <= shown) { if (light < shown - 0.02 && uOpen > 0.5) used = 1.0; shown = light; lowest = min(lowest, shown); }
        else if (uOpen > 0.5 && used < 0.5) { shown = light; lowest = light; }
        else shown = min(light, max(shown, lowest + ${STEP.toFixed(2)}));
        gl_FragColor = vec4(shown, lowest, used, light > 0.001 ? clamp(shown / light, 0.0, 1.0) : 1.0);
      }`,
  }), "uSmall");

  constructor() {
    super("GentleLight", "uniform sampler2D uGentle; void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) { outputColor = vec4(inputColor.rgb * texture2D(uGentle, uv).a, inputColor.a); }", {
      blendFunction: BlendFunction.NORMAL, uniforms: new Map([["uGentle", new THREE.Uniform<THREE.Texture | null>(null)]]),
    });
  }

  override update(renderer: THREE.WebGLRenderer, picture: THREE.WebGLRenderTarget, dt = 0): void {
    const { small, shrink, judge } = this, { uniforms } = judge.fullscreenMaterial as THREE.ShaderMaterial;
    shrink.render(renderer, picture, small);
    uniforms["uMemory"]!.value = this.memory.texture;
    // A slow picture may jump over the start of a beat. It still counts as one.
    const beats = Math.floor(this.clock / PERIOD);
    this.clock += dt;
    uniforms["uOpen"]!.value = Math.floor(this.clock / PERIOD) !== beats || this.clock % PERIOD < OPEN ? 1 : 0;
    judge.render(renderer, small, this.spare);
    uniforms["uFresh"]!.value = 0;
    [this.memory, this.spare] = [this.spare, this.memory];
    this.uniforms.get("uGentle")!.value = this.memory.texture;
  }
}
