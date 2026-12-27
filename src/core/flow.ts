import { RUN, type StageId } from "../data/stages";
import { FORTUNES, type GiftId } from "../data/gifts";
import { TOTAL_WINDOWS } from "../data/families";
import { say, TEXT } from "../data/text";
import { offerGifts, endingFor } from "../rules/economy";
import { fortuneScreen, giftScreen } from "../ui/prepare";
import { mapScreen } from "../ui/map";
import { endingScreen, nightScreen, resultScreen } from "../ui/result";
import { bookScreen } from "../ui/settings";
import { shareScreen } from "../ui/share";
import { modeScreen, noticeScreen, setupScreen, titleScreen } from "../ui/start";
import { storyScreen } from "../ui/story";
import { TitleScene } from "../ui/titleScene";
import { FINISH } from "../world/materials";
import { button, el, sheet } from "../ui/dom";
import type { Checkpoint } from "../rules/state";
import { dareLink, readDare, type Dare } from "./dare";
import { createRandom, seedFrom } from "./random";
import { Session, type App, type RunReport } from "./session";

/** The whole evening, from the title to the ending. Each screen answers with what the player chose. */
export class Flow {
  private readonly scene: TitleScene;
  private readonly random = createRandom(Date.now() & 0xffffffff);
  session: Session | null = null;

  constructor(private readonly app: App) {
    FINISH.fine = app.stage.quality.fine;
    this.scene = new TitleScene(app.save.data.dress);
  }

  async start(): Promise<void> {
    const { app, scene } = this, { screens, sound, input, save } = app;
    this.stand(0);
    scene.near = 1;
    scene.onHit = () => sound.click("crack");
    await titleScreen(screens, input.touch, () => { sound.wake(); sound.whistle(); scene.fire(); });
    scene.near = 0;
    await noticeScreen(screens, app.settings);
    const dare = readDare(location.hash);
    if (dare && (await this.offerDare(dare))) await this.playDare(dare);
    if (!save.data.finished.includes("temple") && !save.data.settings.open) {
      // First the idea and the first fire. The choice of helmet means something only after that.
      await storyScreen(screens, () => sound.click("paper"));
      await this.route("temple");
    }
    for (;;) await this.town();
  }

  /** Shows the helmet behind the menus. */
  private stand(aside: number): void {
    const { stage, layer, save } = this.app;
    this.scene.aside = aside;
    stage.useScene(this.scene.scene);
    stage.onStep = null;
    stage.onFrame = (dt) => this.scene.update(dt, stage.camera, layer.clientHeight * stage.renderer.getPixelRatio(), save.data.settings.calm);
  }

  private async chooseMode(): Promise<void> {
    const { screens, save, sound } = this.app;
    this.stand(0);
    save.data.mode = await modeScreen(screens, save.data.mode);
    sound.click("paper");
    save.write();
  }

  private async chooseLook(): Promise<void> {
    const { screens, save, sound } = this.app;
    this.scene.mend();
    this.stand(1);
    await setupScreen(screens, save, (dress) => { this.scene.wear(dress); sound.click(); });
  }

  private async town(): Promise<void> {
    const { screens, save, sound, settings } = this.app, next = RUN.find((stage) => !save.data.finished.includes(stage)) ?? "A";
    this.stand(0);
    const choice = await mapScreen(screens, save, next);
    sound.click("paper");
    if (choice.kind === "stage") await (choice.stage === "night" ? this.night(seedFrom(new Date().toISOString().slice(0, 10))) : this.route(choice.stage));
    else if (choice.kind === "mode") await this.chooseMode();
    else if (choice.kind === "setup") await this.chooseLook();
    else if (choice.kind === "settings") await settings();
    else await bookScreen(screens, save);
  }

  /** Fortune stick, gifts, the route itself, the stamps, and on to the next one. */
  private async route(first: StageId): Promise<void> {
    const { screens, save, sound } = this.app;
    let stage: StageId | null = first;
    while (stage) {
      const now: StageId = stage;
      stage = null;
      const { fortune, gifts } = await this.prepare(now);
      const seed = this.random.int(1e9);
      let from: Checkpoint | undefined, report: RunReport;
      const before = save.data.marks[now];
      for (;;) {
        report = await this.play({ stage: now, seed, gifts, fortune, ...(from ? { from } : {}) });
        if (report.way === "restart") { from = undefined; continue; }
        if (report.way !== "over") break;
        this.stand(0);
        const answer = await resultScreen(screens, { stage: now, failed: true, windows: 0, total: 0, hits: report.hits, chain: report.chain, best: { hits: false, chain: false }, next: null }, () => sound.click("stamp"), async () => {});
        if (answer !== "retry") return;
        from = report.checkpoint;
      }
      if (report.way !== "done") return;
      this.stand(0);
      if (now === "finale") { await this.ending(report, seed); return; }
      const marks = save.data.marks[now]!, next: StageId | null = RUN[RUN.indexOf(now) + 1] ?? null, total = { temple: 1, A: 5, B: 6, C: 7, D: 7, E: 8, finale: 1, night: 0 }[now];
      const answer = await resultScreen(screens, { stage: now, failed: false, windows: marks.windows, total, hits: report.hits, chain: report.chain, best: { hits: report.hits > (before?.hits ?? Infinity), chain: report.chain > (before?.chain ?? Infinity) }, next }, () => sound.click("stamp"), () => this.share(report, report.hits, dareLink({ stage: now, mode: save.data.mode, seed, score: report.hits })));
      if (answer === "next") { if (now === "temple" && !before) { await this.chooseMode(); await this.chooseLook(); } stage = next; }
    }
  }

  private async prepare(stage: StageId): Promise<{ fortune: (typeof FORTUNES)[number] | null; gifts: { id: GiftId; lent: boolean }[] }> {
    const { screens, save, sound } = this.app;
    if (stage === "temple") return { fortune: null, gifts: [] };
    this.stand(0);
    const fortune = this.random.pick(FORTUNES);
    await fortuneScreen(screens, fortune, (kind) => sound.click(kind));
    const gifts = await giftScreen(screens, offerGifts(stage, save.data.gifts, save.data.lastGifts, this.random), this.app.input.touch, () => sound.click("tap"));
    save.data.lastGifts = gifts.map((gift) => gift.id);
    save.write();
    return { fortune, gifts };
  }

  private async play(request: ConstructorParameters<typeof Session>[1]): Promise<RunReport> {
    const session = new Session(this.app, request);
    this.session = session;
    const report = await session.run();
    this.session = null;
    return report;
  }

  private share(report: RunReport, hits: number, link: string): Promise<void> {
    const { screens, save } = this.app;
    return shareScreen(screens, { dress: save.data.dress, hits, windows: save.data.windows.length, visor: report.visor, wear: report.wear, link });
  }

  private async ending(report: RunReport, seed: number): Promise<void> {
    const { screens, save, sound } = this.app, lit = save.data.windows.length;
    sound.cheer();
    await endingScreen(screens, endingFor(lit, TOTAL_WINDOWS), lit, () => this.share(report, Math.max(report.hits, save.data.hits), dareLink({ stage: "finale", mode: save.data.mode, seed, score: report.hits })));
  }

  private async night(seed: number): Promise<void> {
    const { screens, save } = this.app, day = String(seed);
    for (;;) {
      const report = await this.play({ stage: "night", seed, gifts: [], fortune: null }), { night } = save.data;
      if (report.way === "restart") continue;
      if (report.way === "leave") return;
      const best = night.day !== day || report.hits > night.hits;
      if (best) save.data.night = { day, hits: report.hits, waves: report.waves };
      save.write();
      this.stand(0);
      const answer = await nightScreen(screens, report.waves, report.hits, best, () => this.share(report, report.hits, dareLink({ stage: "night", mode: save.data.mode, seed, score: report.hits })));
      if (answer === "map") return;
    }
  }

  private offerDare(dare: Dare): Promise<boolean> {
    return this.app.screens.show<boolean>("dare", (done) => [sheet("dare-sheet", el("h2", null, TEXT.title.dare), el("p", null, say(TEXT.title.dareLine, { score: dare.score.toLocaleString("en"), stage: TEXT.stage[dare.stage].name })), el("div", { class: "row" }, button(TEXT.title.dareAccept, () => done(true)), button(TEXT.title.dareSkip, () => done(false), "plain")))]);
  }

  /** A friend's barrage: the same seed and mode. Opening one earns the Good Neighbour cape. */
  private async playDare(dare: Dare): Promise<void> {
    const { save, screens, sound } = this.app;
    save.data.neighbour = true;
    save.write();
    let report: RunReport;
    do report = await this.play({ stage: dare.stage, mode: dare.mode, seed: dare.seed, gifts: [], fortune: null }); while (report.way === "restart");
    this.stand(0);
    if (report.way === "done" || report.way === "over") {
      await screens.show<void>("dare", (done) => [sheet("dare-sheet", el("h2", null, report.hits > dare.score ? TEXT.result.newBest : TEXT.night.over), el("p", null, say(TEXT.title.dareResult, { mine: report.hits.toLocaleString("en"), score: dare.score.toLocaleString("en") })), button(TEXT.title.dareSkip, () => { sound.click(); done(); }))]);
    }
  }
}
