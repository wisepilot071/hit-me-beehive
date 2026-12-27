import { say, TEXT } from "../data/text";
import { POWER_ORDER, TOWERS } from "../data/town";
import type { Progress } from "../rules/night";
import { el } from "../ui/dom";
import { endScreen } from "../ui/end";
import { menuScreen, noticeScreen, titleScreen } from "../ui/start";
import { helpScreen } from "../ui/help";
import { festivalScreen, storyScreen } from "../ui/story";
import { TitleScene } from "../ui/titleScene";
import { FINISH } from "../world/materials";
import { Session, type App } from "./session";

/** The whole evening, from the title to the vote. */
export class Flow {
  private readonly scene: TitleScene;
  session: Session | null = null;

  constructor(private readonly app: App) {
    FINISH.fine = app.stage.quality.fine;
    this.scene = new TitleScene();
  }

  async start(): Promise<void> {
    const { app, scene } = this, { screens, sound, input, save } = app;
    this.stand(0);
    scene.near = 1;
    scene.onHit = () => sound.click("crack");
    await titleScreen(screens, input.touch, () => { sound.wake(); sound.whistle(); scene.fire(); });
    scene.near = 0;
    await noticeScreen(screens, app.settings);
    if (!save.data.seen) {
      await festivalScreen(screens, () => sound.click("paper"));
      await storyScreen(screens, () => sound.click("paper"));
      // Fingers need to know their buttons. Keys are explained while running.
      if (input.touch) await helpScreen(screens, true);
      save.data.seen = true;
      save.write();
      await this.play(null);
    }
    for (;;) await this.menu();
  }

  /** Shows the helmet behind the menus. */
  private stand(aside: number): void {
    const { stage, layer, save } = this.app;
    this.scene.aside = aside;
    stage.useScene(this.scene.scene);
    stage.onStep = null;
    stage.onFrame = (dt) => this.scene.update(dt, stage.camera, layer.clientHeight * stage.renderer.getPixelRatio(), save.data.settings.calm);
  }

  private async menu(): Promise<void> {
    const { screens, save, sound, settings } = this.app;
    this.stand(0);
    const choice = await menuScreen(screens, save);
    sound.click("paper");
    if (choice.kind === "settings") await settings();
    else if (choice.kind === "tower") await this.play(this.at(choice.tower));
    else { if (choice.kind === "new") save.data.night = null; await this.play(save.data.night); }
  }

  /** A night that begins at a later tower: the powers before it are already won, and the rivals have run as well. */
  private at(tower: number): Progress | null {
    const { night } = this.app.save.data;
    if (tower === 0) return null;
    if (night?.tower === tower) return night;
    const before = TOWERS.slice(0, tower), sum = before.reduce((all, { need }) => all + need * 1.5, 0), powers = POWER_ORDER.slice(0, tower);
    return { tower, hits: [Math.round(sum), ...[0.86, 0.94, 0.72, 0.8, 0.66, 0.78, 0.55].map((share) => Math.round(sum * share))], hitsAt: TOWERS.map(({ need }, index) => (index < tower ? Math.round(need * 1.5) : 0)), light: 40 + tower * 18, powers, grades: Object.fromEntries(powers.map((power) => [power, 1])), projects: night?.projects ?? (["lamps", "blossom", "shops", "fountain"] as const).slice(0, Math.floor(tower / 2)) };
  }

  /** Public, so that tests can start anywhere. */
  async play(from: Progress | null, seed = Date.now() & 0xfffffff): Promise<void> {
    const { screens, save } = this.app;
    for (;;) {
      // Building the town takes a moment. The name of the first tower is on the screen meanwhile.
      const tower = TOWERS[from?.tower ?? 0]!, card = el("div", { class: "arrive", role: "status" }, el("strong", null, TEXT.menu.heading), el("span", null, say(TEXT.play.run, { tower: TEXT.places[tower.block], shots: tower.shots })), el("i"));
      screens.clear();
      this.app.layer.append(card);
      await new Promise<void>((resolve) => { requestAnimationFrame(() => requestAnimationFrame(() => resolve())); });
      const session = new Session(this.app, seed, from);
      this.session = session;
      const way = await session.run(() => card.remove());
      // The town and the powers stay, and the next night begins at the first tower.
      if (way === "done") { from = save.data.night = session.night.encore(); save.write(); }
      this.stand(0);
      this.session = null;
      const again = way === "done" && (await endScreen(screens, session.night)) === "again";
      session.dispose();
      if (!again) return;
    }
  }
}
