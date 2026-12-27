import * as THREE from "three";
import type { FollowCamera } from "../camera/follow";
import type { VisorOverlay } from "../camera/visor";
import type { Sound } from "../audio/sound";
import { FAMILIES, familiesOf } from "../data/families";
import type { ModeId } from "../data/difficulty";
import type { FortuneId, GiftId } from "../data/gifts";
import { FAMILY_TEXT, say, TEXT } from "../data/text";
import type { StageId } from "../data/stages";
import type { Input } from "../kit/input";
import type { Stage } from "../kit/stage";
import { Route } from "../rules/route";
import { meiGift } from "../rules/giftbox";
import type { Checkpoint, RouteEvent } from "../rules/state";
import { el, type Screens } from "../ui/dom";
import { envelopeScreen, envelopeText, meiScreen, PlayScreen } from "../ui/play";
import { pauseScreen } from "../ui/settings";
import { Teacher } from "../ui/teacher";
import { StageView } from "../world/stageView";
import type { Save } from "./save";

export interface App { stage: Stage; save: Save; sound: Sound; input: Input; screens: Screens; layer: HTMLElement; camera: FollowCamera; visor: VisorOverlay; settings(): Promise<void> }

export interface RunRequest { stage: StageId; seed: number; gifts: { id: GiftId; lent: boolean }[]; fortune: FortuneId | null; from?: Checkpoint; mode?: ModeId }

export interface RunReport { stage: StageId; way: "done" | "over" | "restart" | "leave"; hits: number; chain: number; woke: string[]; waves: number; visor: number; wear: number; checkpoint: Checkpoint }

const FIRST_HIT_PAUSE = 0.4;

/** Plays one route from start to end: rules, picture, sound and the little that is on screen. */
export class Session {
  readonly route: Route;
  private readonly view: StageView;
  private readonly hud: PlayScreen;
  private readonly teacher: Teacher;
  private readonly spot = new THREE.Vector3();
  private frozen = 0;
  private waiting = false;
  private ended = false;
  private first: boolean;
  private finish!: (report: RunReport) => void;

  constructor(private readonly app: App, private readonly request: RunRequest) {
    const { save, stage, layer, input } = app, { data } = save;
    this.route = new Route({
      stage: request.stage, mode: request.mode ?? data.mode, seed: request.seed, lit: data.windows, gifts: request.gifts, fortune: request.fortune, helps: Math.min(6, Math.floor(data.windows.length / 5)),
      catFound: data.cats.includes(request.stage), keepsakes: !data.keepsake, ...(request.from ? { from: request.from } : {}),
    });
    this.view = new StageView(this.route.state, stage.quality, data.dress, data.windows);
    this.hud = new PlayScreen(layer, input, () => void this.pause());
    this.teacher = new Teacher(data.taught, (lesson) => { save.add("taught", lesson); save.write(); });
    this.first = request.stage === "temple";
  }

  async run(): Promise<RunReport> {
    const { app, view } = this, { stage, input, camera, sound, visor } = app;
    app.screens.clear();
    this.hud.root.hidden = true;
    // The first visit to a street takes the graphics card a moment. Its name is on the screen meanwhile.
    const { name, idea } = TEXT.stage[this.request.stage], card = el("div", { class: "arrive", role: "status" }, el("strong", null, name), el("span", null, idea), el("i"));
    app.layer.append(card);
    await stage.warm(view.scene);
    card.remove();
    this.hud.root.hidden = false;
    stage.useScene(view.scene);
    stage.paused = false;
    stage.onLevel = () => { view.setQuality(stage.quality); };
    stage.onStep = (dt) => this.step(dt);
    stage.onFrame = (dt, share) => this.frame(dt, share);
    input.active = true;
    input.toggleTurn = app.save.data.settings.toggle;
    input.clear();
    camera.inside = false;
    camera.snap();
    sound.start();
    if (this.first && !this.request.from) { camera.inside = true; visor.wipe(); }
    this.hud.note(name, idea);
    stage.canvas.focus({ preventScroll: true });
    return new Promise((resolve) => { this.finish = resolve; });
  }

  private step(dt: number): void {
    const { input, visor } = this.app;
    if (input.pressed("pause")) { void this.pause(); return; }
    if (input.pressed("view") && !visor.busy) this.app.camera.inside = !this.app.camera.inside;
    const command = input.read();
    if (this.waiting || this.route.state.phase === "over" || this.route.state.phase === "done") return;
    if (this.frozen > 0) { this.frozen -= dt; return; }
    this.route.rhythm = this.app.save.data.settings.rhythm;
    this.route.step(dt, command);
    for (const event of this.route.drain()) this.hear(event);
    if (this.route.envelopes) void this.pickEnvelope();
  }

  private frame(dt: number, share: number): void {
    const { app, view, route, hud } = this, { stage, camera, save, sound, visor, input } = app, { state } = route, calm = save.data.settings.calm;
    // While the game waits, the picture stands still as well and no lesson runs out.
    const still = stage.paused || this.waiting, slow = still || this.frozen > 0 ? 0 : dt;
    if (this.first && camera.inside && !visor.busy) { this.first = false; camera.inside = false; }
    view.update(slow, slow === 0 ? 0 : share, calm);
    view.resize(app.layer.clientHeight * stage.renderer.getPixelRatio(), stage.camera.fov);
    camera.update(dt, state, view.at, calm);
    view.lookThrough(camera.inside);
    visor.update(dt, camera.inside, state.body.visorStep);
    sound.update(state, dt, view.fire.level);
    if (hud.update(route, dt)) { sound.full(); camera.shake(0.12); }
    hud.setLesson(visor.busy ? null : this.teacher.update(state, still ? 0 : dt, input.touch));
    hud.setPrices(state, (slot) => this.project(slot));
  }

  /** Where a window is on the screen, and how far the chair is from it. */
  private project(slot: number): { x: number; y: number; seen: boolean; near: number } {
    const { state } = this.route, place = state.layout.stations[state.done - 1]!.slots[slot]!, { spot } = this, { layer, stage } = this.app;
    spot.set(place.wallX, place.y + 1.15, place.wallZ).project(stage.camera);
    return { x: (spot.x * 0.5 + 0.5) * layer.clientWidth, y: (-spot.y * 0.5 + 0.5) * layer.clientHeight, seen: spot.z < 1, near: Math.hypot(place.x - state.chair.x, place.z - state.chair.z) };
  }

  /** Shows a number at a place in the street. */
  private pop(text: string, x: number, z: number, caught: boolean): void {
    const { spot } = this, { layer, stage } = this.app;
    spot.set(x, caught ? 3.4 : 0.8, z).project(stage.camera);
    if (spot.z < 1) this.hud.pop(text, (spot.x * 0.5 + 0.5) * layer.clientWidth, (-spot.y * 0.5 + 0.5) * layer.clientHeight, caught ? "caught" : "missed");
  }

  private hear(event: RouteEvent): void {
    const { app, view, hud } = this, { save, sound, camera } = app, { data } = save, { state } = this.route;
    view.handle(event);
    sound.handle(event, state);
    this.teacher.hear(event);
    switch (event.type) {
      case "hit":
        camera.shake(0.03);
        data.hits += 1;
        break;
      case "landed":
        if (event.caught) camera.shake(0.34);
        this.pop(event.caught ? say(TEXT.play.caught, { luck: Math.round(event.luck) }) : TEXT.play.missed, event.x, event.z, event.caught);
        if (event.caught && state.caught === 1 && state.stage.id === "temple") { this.frozen = FIRST_HIT_PAUSE; view.showTown(); hud.note(TEXT.mei.first); }
        break;
      case "boardHit": if (event.struck) camera.shake(0.7); break;
      case "pop": camera.shake(0.2); break;
      case "fall": camera.shake(0.8); hud.note(TEXT.play.fall, TEXT.play.keep); break;
      case "gift": if (!event.useful) hud.note(TEXT.play.empty); else if (event.gift === "belt") camera.shake(0.6); break;
      case "volunteer": hud.note(TEXT.play.join); break;
      case "help": hud.note(say(TEXT.play.help, { help: TEXT.help[event.help as keyof typeof TEXT.help] })); break;
      case "cat": save.add("cats", state.stage.id); save.write(); hud.note(say(TEXT.play.cat, { found: data.cats.length })); break;
      case "pair": if (save.add("pairs", event.pair)) { save.write(); hud.note(TEXT.pairs[event.pair], TEXT.pairs.found, true); } break;
      case "envelope":
        if (event.envelope === "cat" && !state.cat.found) data.catHint = state.stage.id;
        if (event.envelope === "keepsake") data.keepsake = true;
        save.write();
        hud.note(TEXT.envelope.open, envelopeText(event.envelope), true);
        break;
      case "window": this.woke(event.family); break;
      case "mei": void this.meiOffers(); break;
      case "phase":
        if (event.phase === "cheer" && state.stage.id === "temple") hud.note(TEXT.mei.carrying);
        if (event.phase === "over") setTimeout(() => this.end("over"), 1800);
        if (event.phase === "done") setTimeout(() => this.end("done"), 900);
        break;
      default: break;
    }
  }

  private woke(id: string): void {
    const { save } = this.app, family = FAMILIES.find((entry) => entry.id === id)!, text = FAMILY_TEXT[id]!;
    save.add("windows", id);
    if (family.gift) save.add("gifts", family.gift);
    save.write();
    this.hud.note(id === "home" ? text.line : say(TEXT.play.woke, { name: text.name }), family.gift ? say(TEXT.play.gift, { gift: TEXT.gifts[family.gift].name }) : "", true);
  }

  private async hold<T>(ask: () => Promise<T>): Promise<T> {
    const { input, stage } = this.app;
    this.waiting = true;
    input.active = false;
    const answer = await ask();
    this.waiting = false;
    input.active = true;
    input.read();
    stage.canvas.focus({ preventScroll: true });
    return answer;
  }

  private async pickEnvelope(): Promise<void> {
    if (this.waiting) return;
    const which = await this.hold(() => envelopeScreen(this.app.screens));
    this.route.pickEnvelope(which);
  }

  private async meiOffers(): Promise<void> {
    const gift = meiGift(this.route.state);
    if (gift && await this.hold(() => meiScreen(this.app.screens, gift))) this.route.lend(gift);
  }

  /** Opens the pause sheet: on Escape, on the button, and when the player looks at another tab. */
  async pause(): Promise<void> {
    // Once a run is decided its timer is already ticking, and a sheet on top of the result would only confuse.
    if (this.waiting || this.ended || !this.app.input.active || ["over", "done"].includes(this.route.state.phase)) return;
    const { stage, sound, settings, screens } = this.app;
    stage.paused = true;
    sound.pause(true);
    const answer = await this.hold(() => pauseScreen(screens, settings));
    stage.paused = false;
    sound.pause(false);
    if (answer !== "resume") this.end(answer);
  }

  private end(way: RunReport["way"]): void {
    if (this.ended) return;
    this.ended = true;
    const { app, route, view, hud } = this, { state } = route, { save, input, visor, stage } = app, { data } = save;
    stage.onStep = stage.onFrame = stage.onLevel = null;
    input.active = false;
    app.sound.start();
    visor.reset();
    hud.remove();
    if (way === "done" && !state.endless) {
      const before = data.marks[state.stage.id];
      save.add("finished", state.stage.id);
      data.marks[state.stage.id] = { windows: familiesOf(state.stage.id).filter((family) => data.windows.includes(family.id)).length, hits: Math.max(before?.hits ?? 0, state.hits), chain: Math.max(before?.chain ?? 0, state.bestChain) };
    }
    save.write();
    view.dispose();
    this.finish({ stage: state.stage.id, way, hits: state.hits, chain: state.bestChain, woke: [...state.woke], waves: state.waves, visor: state.body.visorStep, wear: Math.max(...state.body.coats.map((coat) => (coat.up ? coat.step : 3))), checkpoint: route.checkpoint });
  }
}
