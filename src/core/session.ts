import * as THREE from "three";
import type { FollowCamera } from "../camera/follow";
import type { VisorOverlay } from "../camera/visor";
import type { Sound } from "../audio/sound";
import { say, TEXT } from "../data/text";
import type { Input } from "../kit/input";
import type { Stage } from "../kit/stage";
import { BOLT } from "../rules/bolts";
import { Night, type NightEvent, type Progress } from "../rules/night";
import { REST, type Wish } from "../rules/runner";
import { buildScreen } from "../ui/build";
import type { Screens } from "../ui/dom";
import { Hud } from "../ui/hud";
import { helpScreen } from "../ui/help";
import { pauseScreen } from "../ui/settings";
import { Teacher } from "../ui/teacher";
import { TownView } from "../world/townView";
import type { Save } from "./save";

export interface App { stage: Stage; save: Save; sound: Sound; input: Input; screens: Screens; layer: HTMLElement; camera: FollowCamera; visor: VisorOverlay; settings(): Promise<void> }

/** Plays one night from the first tower to the vote: rules, picture, sound and what is on the screen. */
export class Session {
  readonly night: Night;
  readonly view: TownView;
  private readonly hud: Hud;
  private readonly teacher: Teacher;
  private readonly spot = new THREE.Vector3();
  /** Size of the screen. It is measured once for each picture, because measuring is slow. */
  private readonly size = { wide: 1, high: 1 };
  private waiting = false;
  private ended = false;
  private opening: boolean;
  private selfie = false;
  /** Name and use of the power that was just won. It is told after the level. */
  private prize: [string, string] | null = null;
  /** A short stop of time at the hardest blows. */
  private freeze = 0;
  private finish!: (way: "done" | "leave") => void;

  constructor(private readonly app: App, seed: number, from: Progress | null) {
    const { save, stage, layer, input } = app;
    this.night = new Night(seed, from);
    this.view = new TownView(this.night, stage.quality);
    this.hud = new Hud(layer, this.night, input, (help) => void this.pause(help));
    this.teacher = new Teacher(save.data.taught, (lesson) => { save.data.taught.push(lesson); save.write(); });
    this.opening = !from;
  }

  /** `arrived` is called when the town is ready to be seen. */
  async run(arrived: () => void): Promise<"done" | "leave"> {
    const { app, view, night } = this, { stage, input, camera, sound, visor } = app;
    this.hud.root.hidden = true;
    camera.update(0, night, true);
    await stage.warm(view.scene);
    arrived();
    this.hud.root.hidden = false;
    stage.useScene(view.scene);
    stage.paused = false;
    stage.onLevel = () => view.setQuality(stage.quality);
    stage.onStep = (dt) => this.step(dt);
    stage.onFrame = (dt) => this.frame(dt);
    input.active = true;
    input.clear();
    camera.inside = this.opening; camera.selfie = false;
    camera.face(Math.atan2(night.player.x - night.plaza.x, night.player.z - night.plaza.z));
    night.player.yaw = camera.yaw;
    sound.start();
    if (this.opening) visor.wipe();
    stage.canvas.focus({ preventScroll: true });
    return new Promise((resolve) => { this.finish = resolve; });
  }

  private step(dt: number): void {
    const { night } = this, { input, camera, visor } = this.app;
    if (input.pressed("pause")) { void this.pause(); return; }
    if (input.pressed("view") && !visor.busy) camera.inside = !camera.inside;
    this.selfie = input.holds("see");
    const command = input.read(), choice = input.choice(), { player } = night;
    if (this.waiting || this.ended) return;
    if (this.freeze > 0) { this.freeze -= dt; return; }
    if (choice > 0 && choice <= player.powers.length) player.chosen = choice - 1;
    if (input.pressed("next") && player.powers.length > 0) player.chosen = (player.chosen + 1) % player.powers.length;
    const { yaw } = camera, busy = night.phase === "gift" || night.phase === "build" || night.phase === "crowned" || visor.busy;
    const wish: Wish = busy ? { ...REST } : { x: Math.cos(yaw) * command.x - Math.sin(yaw) * command.y, z: -Math.sin(yaw) * command.x - Math.cos(yaw) * command.y, run: command.run, jump: command.jump, flash: command.flash, ride: command.ride, power: command.power };
    if (visor.busy) { this.night.step(0, REST); return; }
    night.step(dt, wish);
    for (const event of night.drain()) this.hear(event);
  }

  private frame(dt: number): void {
    const { app, view, night, hud } = this, { stage, camera, save, sound, visor, input } = app, { calm } = save.data.settings, look = input.look();
    this.size.wide = app.layer.clientWidth; this.size.high = app.layer.clientHeight;
    // While the game waits, the picture stands still as well.
    const still = stage.paused || this.waiting, slow = still && night.phase !== "build" ? 0 : dt;
    if (this.opening && camera.inside && !visor.busy) { this.opening = false; camera.inside = false; this.call(); }
    if (!still) camera.look(look.x, look.y);
    camera.selfie = this.selfie && !still;
    camera.update(slow, night, calm);
    view.hero.hide(camera.inside || camera.tight);
    view.update(slow, stage.camera.position);
    view.resize(this.size.high * stage.renderer.getPixelRatio(), stage.camera.fov);
    visor.update(dt, camera.inside, Math.min(3, Math.floor(night.player.wear)));
    sound.update(night, slow, view.fire.level);
    const { passed } = hud.update(camera.yaw, camera.selfie, dt, this.size, (x, y, z) => this.project(x, y, z));
    if (passed && night.time > 20) hud.note(passed.startsWith("-") ? say(TEXT.play.passed, { name: passed.slice(1) }) : night.ranking()[0]!.id === 0 ? TEXT.play.lead : say(TEXT.play.overtook, { name: passed }));
    if (this.prize && night.phase === "gift" && night.phaseTime > 2.8) { hud.note(...this.prize, night.def.color); this.prize = null; }
    hud.teach(visor.busy || still || night.phase === "gift" ? null : this.teacher.update(night, dt, input.touch));
  }

  /** A new level calls. */
  private call(): void { const { night } = this; this.hud.note(say(TEXT.play.tower, { number: night.tower + 1 }), say(TEXT.play.run, { tower: TEXT.places[night.def.block], shots: night.def.shots }), night.def.color); }

  private project(x: number, y: number, z: number): { x: number; y: number; seen: boolean } {
    const { spot, size } = this;
    spot.set(x, y, z).project(this.app.stage.camera);
    return { x: (spot.x * 0.5 + 0.5) * size.wide, y: (-spot.y * 0.5 + 0.5) * size.high, seen: spot.z < 1 };
  }

  private hear(event: NightEvent): void {
    const { app, view, hud, night } = this, { save, sound, camera } = app, { data } = save;
    view.handle(event);
    sound.handle(event, night);
    this.teacher.hear(event, night);
    switch (event.type) {
      case "hit": {
        if (event.runner.id !== 0) break;
        camera.shake(event.kind === BOLT.roamer ? 0.4 : 0.09);
        const at = this.project(event.x, event.y + 0.6, event.z);
        if (at.seen) hud.pop(`+${event.worth}`, at.x + (Math.random() - 0.5) * 60, at.y - 20, event.worth > 1 ? "large" : "", event.color);
        break;
      }
      case "flash": if (event.runner.id === 0) camera.shake(0.1); break;
      case "strike": { camera.shake(0.8); this.freeze = 0.13; const at = this.project(event.x, 3, event.z); if (at.seen) hud.pop(String(event.blow), at.x, at.y, "blow", night.def.color); break; }
      case "fallen": camera.shake(0.8); this.freeze = 0.3; break;
      case "power": if (event.runner.id === 0) { camera.shake(0.3); hud.note(TEXT.powers[event.power].name, "", ""); } break;
      case "gift": {
        // First the level, then what it brought.
        const { player, runners, tower } = night, first = runners.every(({ hitsAt }) => hitsAt[tower]! <= player.hitsAt[tower]!), count = player.powers.length;
        hud.note(say(TEXT.play.won, { number: tower + 1 }), `${first ? `${TEXT.play.first} ` : ""}${say(TEXT.play.grown, { rank: TEXT.ranks[count]!, count })}`, night.def.color);
        this.prize = [`${TEXT.powers[event.power].name} ${TEXT.grades[event.grade]}`, `${TEXT.powers[event.power].line} ${app.input.touch ? TEXT.gift.tap : TEXT.gift.use}`];
        break;
      }
      case "phase":
        if (event.phase === "wake") hud.note(say(TEXT.goal.wake, { devil: night.def.devil.name }), "", night.def.color);
        if (event.phase === "race" && event.tower > 0) this.call();
        if (event.phase === "build") void this.build();
        if (event.phase === "crowned") this.end("done");
        data.reached = Math.max(data.reached, night.tower);
        break;
      default: break;
    }
  }

  private async build(): Promise<void> {
    const { app, night } = this;
    this.waiting = true;
    app.input.active = false; app.input.release();
    await buildScreen(app.screens, night, () => { for (const event of night.drain()) this.hear(event); });
    if (this.ended) return;
    night.build(null);
    for (const event of night.drain()) this.hear(event);
    app.save.data.night = night.phase === "crowned" ? null : night.progress();
    app.save.write();
    this.waiting = false;
    app.input.active = true; app.input.clear();
    app.stage.canvas.focus({ preventScroll: true });
  }

  /** Stops the night for a breath, or for a look at the buttons. */
  async pause(help = false): Promise<void> {
    const { stage, input, screens, sound } = this.app;
    if (this.waiting || this.ended || stage.paused) return;
    stage.paused = true;
    input.active = false; input.release();
    sound.pause(true);
    if (help) await helpScreen(screens, input.touch);
    const answer = help ? "resume" : await pauseScreen(screens, this.app.settings, () => helpScreen(screens, input.touch));
    sound.pause(false);
    stage.paused = false;
    if (answer === "leave") { this.end("leave"); return; }
    input.active = true; input.clear();
    stage.canvas.focus({ preventScroll: true });
  }

  private end(way: "done" | "leave"): void {
    if (this.ended) return;
    this.ended = true;
    const { app } = this, { data } = app.save;
    app.input.active = false; app.input.release(); app.input.onTouch = null;
    app.visor.reset();
    if (way === "done") { data.best = Math.max(data.best, this.night.player.hits); if (this.night.ranking(true)[0]!.id === 0) data.mayor += 1; }
    app.save.write();
    setTimeout(() => { app.stage.onStep = null; app.stage.onLevel = null; this.hud.root.remove(); app.sound.start(); this.finish(way); }, way === "done" ? 1200 : 0);
  }

  dispose(): void { this.view.dispose(); }
}
