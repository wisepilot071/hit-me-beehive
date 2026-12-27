// Adapted from the Mint three.js starter kit (MIT, see LICENSE in this folder): fixed clock, late resize and automatic detail.
import * as THREE from "three";
import { BloomEffect, EffectComposer, EffectPass, NoiseEffect, RenderPass, ToneMappingEffect, ToneMappingMode, VignetteEffect, BlendFunction, SMAAEffect } from "postprocessing";
import { GentleLight } from "../camera/gentle";
import { createJudge, LEVELS, type Quality } from "../core/quality";
import { LitAir } from "../world/air";

export const STEP = 1 / 60;
/** True when the processor has to draw everything because there is no usable graphics card. */
function drawsInSoftware(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  return /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
}

/** A slow driver may not hold the game back for longer than this, in milliseconds. */
const WARM_LIMIT = 6000;

export interface Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera: THREE.PerspectiveCamera;
  readonly canvas: HTMLCanvasElement;
  readonly level: number;
  readonly quality: Quality;
  /** Rules: always exactly 1/60 s, however fast the screen is. */
  onStep: ((dt: number) => void) | null;
  /** Camera and effects: once for each picture. `share` is the part of a step that is still owed. */
  onFrame: ((dt: number, share: number) => void) | null;
  onLevel: ((level: number) => void) | null;
  paused: boolean;
  setLevel(level: number, fixed: boolean): void;
  /** Shows another scene from the next picture on. */
  useScene(scene: THREE.Scene): void;
  /** Prepares a scene for the graphics card in the background, so that its first picture does not freeze the game. */
  warm(scene: THREE.Scene): Promise<void>;
  start(): void;
}

export function createStage(parent: HTMLElement, firstLevel: number): Stage {
  const canvas = document.createElement("canvas");
  canvas.className = "view";
  canvas.tabIndex = 0;
  parent.append(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false, depth: false });
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;
  // Asking for shader errors makes the browser wait for the driver, so only development does it.
  renderer.debug.checkShaderErrors = import.meta.env.DEV || location.hash === "#check";
  const camera = new THREE.PerspectiveCamera(62, 1, 0.15, 480);
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
  const bloom = new BloomEffect({ mipmapBlur: true, intensity: 0.62, luminanceThreshold: 0.92, luminanceSmoothing: 0.2, radius: 0.66 });
  const tone = new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL });
  const vignette = new VignetteEffect({ darkness: 0.3, offset: 0.25 });
  const grain = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: false });
  grain.blendMode.opacity.value = 0.03;
  const base = new RenderPass(new THREE.Scene(), camera);
  composer.addPass(base);
  const full = new EffectPass(camera, new LitAir(camera), bloom, tone, vignette, grain), smooth = new EffectPass(camera, new SMAAEffect(), new GentleLight()), plain = new EffectPass(camera, tone, vignette), gentle = new EffectPass(camera, new GentleLight());
  composer.addPass(full);
  composer.addPass(smooth);
  composer.addPass(plain);
  composer.addPass(gentle);

  let level = drawsInSoftware(renderer.getContext()) ? LEVELS.length - 1 : firstLevel, fixed = false, stale = true;
  const ratio = () => Math.min(window.devicePixelRatio || 1, LEVELS[level]!.ratio) * (LEVELS[level]!.ratio < 1 ? LEVELS[level]!.ratio : 1);
  function apply(): void {
    const quality = LEVELS[level]!;
    full.enabled = quality.bloom;
    smooth.enabled = quality.bloom;
    plain.enabled = gentle.enabled = !quality.bloom;
    full.renderToScreen = false;
    smooth.renderToScreen = quality.bloom;
    plain.renderToScreen = false;
    gentle.renderToScreen = !quality.bloom;
    renderer.shadowMap.enabled = quality.shadows > 0;
    stale = true;
  }
  function resize(): void {
    stale = false;
    const width = Math.min(parent.clientWidth, innerWidth), height = Math.min(parent.clientHeight, innerHeight);
    if (!width || !height) return;
    renderer.setPixelRatio(ratio());
    composer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  // A new size empties the canvas, so it is taken over just before the next picture.
  new ResizeObserver(() => { stale = true; }).observe(parent);
  apply();

  let last = 0, owed = 0;
  const judge = createJudge();
  const stage: Stage = {
    renderer, camera, canvas, onStep: null, onFrame: null, onLevel: null, paused: false,
    get level() { return level; },
    get quality() { return LEVELS[level]!; },
    setLevel(next, keep) {
      fixed = keep;
      if (next === level) return;
      level = next;
      apply();
      stage.onLevel?.(level);
    },
    useScene(scene) { base.mainScene = scene; },
    async warm(scene) {
      // Shaders differ between the screen and the glow pass, so they are prepared for the one that is really used.
      renderer.setRenderTarget(composer.inputBuffer);
      const ready = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null);
      await Promise.race([ready.then(() => undefined, () => undefined), new Promise<void>((resolve) => { setTimeout(resolve, WARM_LIMIT); })]);
      // One picture of everything at once sends all shapes to the graphics card, so that no street stutters when it is first seen.
      const culled: THREE.Object3D[] = [];
      scene.traverse((part) => { if (part.frustumCulled) { part.frustumCulled = false; culled.push(part); } });
      renderer.setRenderTarget(composer.inputBuffer);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      for (const part of culled) part.frustumCulled = true;
    },
    start() { last = performance.now(); renderer.setAnimationLoop(tick); },
  };

  function tick(now: number): void {
    // A hidden tab stops the clock. Without the limit the game would run minutes in one jump when the tab comes back.
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (dt <= 0) return;
    if (!stage.paused) {
      owed += dt;
      while (owed >= STEP) { stage.onStep?.(STEP); owed -= STEP; }
    }
    if (stale) resize();
    stage.onFrame?.(dt, owed / STEP);
    renderer.info.reset();
    composer.render(dt);
    if (fixed || document.hidden) return;
    const change = judge(dt);
    if (change !== 0) stage.setLevel(Math.min(LEVELS.length - 1, Math.max(0, level + change)), false);
  }
  return stage;
}
