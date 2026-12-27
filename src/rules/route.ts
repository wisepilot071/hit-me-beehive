import { createRandom } from "../core/random";
import { MODES, type ModeId } from "../data/difficulty";
import { GIFT_POWER, type EnvelopeId, type FortuneId, type GiftId } from "../data/gifts";
import { FIRST_TIMELINE, SUNS_TIMELINE, TIMELINE, type PatternId, type Timeline } from "../data/patterns";
import { STAGES, type BarrageDef, type StageId } from "../data/stages";
import { DAMAGE, GOLDEN, SHOUT } from "../data/tuning";
import { Barrage } from "./barrage";
import { createBeatClock } from "./beat";
import { bounce, moveChair } from "./chair";
import { createBody, dowse, emptyPole, fillPole, hear, standing } from "./damage";
import { darkWindows } from "./economy";
import { distance } from "./geometry";
import { applyEnvelope, refillBetweenWaves, refillGifts, sendHelp, stepBlast, stepSparePole, useGift } from "./giftbox";
import { stepFireballs } from "./fireballs";
import { landRocket, stepHazards, takeHit } from "./hits";
import { createLayout } from "./layout";
import { bank, createPurse, spill } from "./luck";
import { RocketPool } from "./rockets";
import { clearMist, gather, stepSickness } from "./sickness";
import { hasGift, isPair, type Checkpoint, type Command, type OwnedGift, type Phase, type RouteEvent, type RouteState } from "./state";
import { drawEnvelope, familiesAt, hasFire, hideCat, layClutter, layScraps, openWindows, stepTown, type RouteStateEnvelope } from "./town";

export interface RouteOptions {
  stage: StageId;
  mode: ModeId;
  seed: number;
  lit?: readonly string[];
  gifts?: { id: GiftId; lent: boolean }[];
  fortune?: FortuneId | null;
  helps?: number;
  /** Start again from the fire after this many barrages, with this much banked luck. */
  from?: Checkpoint;
  catFound?: boolean;
  keepsakes?: boolean;
}

const ENVELOPE_PAUSE = 2.4;

/** One run through one stage. No drawing, no sound: tests and bots play exactly the same game as people do. */
export class Route {
  readonly state: RouteState;
  private readonly met = new Map<string, number>();
  private envelope: RouteStateEnvelope;
  private unopened = 0;
  private pause = 0;
  /** Bounces by itself, for players who cannot tap in rhythm. May change during a route. */
  rhythm = false;
  checkpoint: Checkpoint;

  constructor(readonly options: RouteOptions) {
    const stage = STAGES[options.stage], mode = MODES[options.mode], random = createRandom(options.seed), layout = createLayout(stage);
    const from: Checkpoint = options.from ?? { done: 0, banked: 0 }, last = layout.stations[from.done - 1], spawn = last ? { ...last.fire, yaw: 0 } : layout.spawn;
    const gifts: OwnedGift[] = (options.gifts ?? []).map((gift) => ({ ...gift, left: 0 }));
    this.checkpoint = { ...from };
    this.envelope = { last: null, keepsakes: options.keepsakes ?? true, pair: gifts.some((gift) => gift.id === "boat"), choice: null };
    this.state = {
      stage, mode, layout, random, seed: options.seed, clock: createBeatClock(stage.bpm), pool: new RocketPool(), body: createBody(mode.bearers),
      purse: createPurse(from.banked), events: [], phase: "walk", phaseTime: 0, silence: 0, station: from.done, done: from.done, barrage: null,
      chair: { x: spawn.x, z: spawn.z, yaw: spawn.yaw, vx: 0, vz: 0, hop: 0, y: 0, turned: false, stumble: 0, slowed: false },
      chain: 1, bestChain: from.chain ?? 1, hits: from.hits ?? 0, stuck: 0, hitsThisStep: 0, shoutsLeft: SHOUT.perBarrage, shouting: 0, extraShouts: 0, sureBeats: 0, forgiven: false,
      lastBeat: -1, courting: 0, volunteer: null, falls: 0, fallsAt: 0, gifts, sparePole: true, lost: false, fortune: options.fortune ?? null, golden: 0,
      scraps: layScraps(stage, layout, random), clutter: layClutter(stage, layout, random), cat: { ...hideCat(stage, layout, random), found: options.stage === "night" || (options.catFound ?? false) },
      duds: [], dudPause: 0, fireballs: [], nextFireball: 0.4, caught: 0, boards: [], boardTimes: [], damps: [], coughs: [], watcher: null, fever: null, dwell: 0, dwellAt: "",
      banked: true, open: [], dark: darkWindows(options.stage, options.lit ?? [], mode.prices), woke: [], helps: options.helps ?? 0, secondBlast: 0, endless: options.stage === "night", waves: 0,
    };
    refillGifts(this.state);
    // A new try starts at the fire, and the windows beside it are still waiting.
    if (last) { this.state.station = from.done - 1; openWindows(this.state, this.met); this.state.station = from.done; }
  }

  /** Two envelopes to pick from, when the Paper Boat is aboard. The game waits for `pickEnvelope`. */
  get envelopes(): readonly [EnvelopeId, EnvelopeId] | null { return this.envelope.choice; }

  /** The families the player is running for right now, with their prices. */
  get waiting(): readonly { id: string; price: number }[] {
    const { state } = this, open = state.open.filter((entry) => !entry.lit);
    if (state.phase === "walk" && open.length > 0) return open.map((entry) => ({ id: entry.family, price: entry.price }));
    return familiesAt(state, this.met, state.phase === "walk" ? state.done : state.station);
  }

  pickEnvelope(which: 0 | 1): void {
    if (!this.envelope.choice) return;
    applyEnvelope(this.state, this.envelope.choice[which]);
    this.envelope = { ...this.envelope, choice: null };
  }

  /** Auntie Mei's free gift after two falls in the same place. */
  lend(id: GiftId): void {
    if (hasGift(this.state, id)) return;
    this.state.gifts.push({ id, lent: true, left: 1 });
  }

  /** Hands over everything that happened since the last call. */
  drain(): RouteEvent[] { return this.state.events.splice(0); }

  step(dt: number, wish: Command): void {
    const { state } = this, { clock } = state;
    if (state.phase === "over" || state.phase === "done") return;
    state.phaseTime += dt;
    state.hitsThisStep = 0;
    if (clock.step(dt)) state.events.push({ type: "beat", beat: Math.floor(clock.beat + 1e-6) });
    const beatNow = this.rhythm && Math.abs(clock.offset) < dt * 0.75;
    state.chair.turned = wish.turn && state.phase !== "lifted";
    if (wish.bounce || beatNow) bounce(state);
    if (wish.shout) this.shout();
    if (wish.gift) useGift(state);
    state.shouting = Math.max(0, state.shouting - dt);
    moveChair(state, wish, dt);
    this.stepPhase(dt);
    this.stepRockets(dt);
    stepHazards(state, dt);
    stepFireballs(state, dt);
    stepSickness(state, dt);
    stepBlast(state, dt);
    stepSparePole(state);
    hear(state.body, state.hitsThisStep, dt);
    if (state.phase === "barrage" && standing(state.body) < 2) this.fall();
  }

  private stepRockets(dt: number): void {
    const { state } = this, { chair } = state;
    state.pool.step(dt, {
      x: chair.x, y: chair.y, z: chair.z, shouting: state.shouting > 0, goldReach: GOLDEN.reach,
      wall: state.stage.id === "C" ? state.layout.halfWidth : 0, wind: state.fortune === "wind" ? -5 : 0,
      onHit: (index) => takeHit(state, index),
      onGround: (index) => landRocket(state, index),
      onWall: (index) => state.events.push({ type: "wall", x: state.pool.px[index]!, y: state.pool.py[index]!, z: state.pool.pz[index]! }),
    });
  }

  private shout(): void {
    const { state } = this;
    if (state.shoutsLeft <= 0 || state.shouting > 0 || state.phase !== "barrage") return;
    state.shoutsLeft -= 1;
    state.shouting = SHOUT.seconds;
    state.events.push({ type: "shout" });
  }

  private enter(phase: Phase): void {
    this.state.phase = phase;
    this.state.phaseTime = 0;
    this.state.events.push({ type: "phase", phase, station: this.state.station });
  }

  private get timeline(): Timeline {
    const kind = this.state.stage.barrages[Math.min(this.state.station, this.state.stage.barrages.length - 1)]!.tower;
    return this.state.stage.id === "temple" ? FIRST_TIMELINE : kind === "suns" && !this.state.endless ? SUNS_TIMELINE : TIMELINE;
  }

  private stepPhase(dt: number): void {
    const { state } = this, time = state.phaseTime;
    switch (state.phase) {
      case "walk": this.walk(dt); break;
      case "fuse": if (time >= this.timeline.fuse) this.enter("silence"); break;
      case "silence": if (time >= state.silence) this.open(); break;
      case "barrage": {
        const barrage = state.barrage!, before = barrage.part;
        barrage.step(dt, state.pool);
        if (barrage.part !== before && (barrage.part === "gapOne" || barrage.part === "gapTwo")) refillBetweenWaves(state);
        if (barrage.part === "over") this.finish();
        break;
      }
      case "lifted": if (time >= DAMAGE.liftTime) this.enter("barrage"); break;
      case "cheer": if (time >= this.timeline.cheer) this.leave(); break;
      default: break;
    }
  }

  private walk(dt: number): void {
    const { state } = this, { chair, layout } = state;
    if (stepTown(state, dt)) {
      this.checkpoint = { done: state.done, banked: state.purse.banked, hits: state.hits, chain: state.bestChain };
      this.unopened += state.golden;
      state.golden = 0;
    }
    this.openEnvelopes(dt);
    this.keepBooks();
    const place = layout.stations[state.done];
    if (!place) {
      const home = state.stage.kind === "street" || state.open.every((entry) => entry.lit);
      if (home && state.banked && distance(chair, layout.end) < 2.6) this.enter("done");
      return;
    }
    const { arena } = place;
    const reached = state.stage.kind === "street" ? chair.z < arena.z + (arena.kind === "ring" ? 6.4 : arena.yaw === 0 ? arena.halfF * 0.55 : 1.5) : distance(chair, arena) < 2.6;
    if (reached || state.endless) this.light();
  }

  /** One envelope after the other, with time to read each. */
  private openEnvelopes(dt: number): void {
    this.pause = Math.max(0, this.pause - dt);
    if (this.unopened === 0 || this.pause > 0 || this.envelope.choice) return;
    this.unopened -= 1;
    this.pause = ENVELOPE_PAUSE;
    this.envelope = drawEnvelope(this.state, this.envelope);
  }

  /** Luck that was spent stays spent after a new try, and luck won at the fire is kept. */
  private keepBooks(): void {
    const { state, checkpoint } = this;
    if (state.banked) checkpoint.banked = state.done === checkpoint.done ? state.purse.banked : Math.min(checkpoint.banked, state.purse.banked);
  }

  /** The fuse is lit. */
  private light(): void {
    const { state } = this;
    state.station = state.done;
    const def = this.definition(), short = state.fortune === "shortFuse" && state.station === 1 ? 0.6 : 1;
    state.fallsAt = 0;
    state.open = [];
    state.silence = state.mode.silence * short + (hasGift(state, "fuse") ? GIFT_POWER.fuseSilence : 0);
    state.shoutsLeft = SHOUT.perBarrage + state.extraShouts;
    state.extraShouts = 0;
    state.forgiven = false;
    state.chain = 1;
    refillGifts(state);
    gather(state, def.sickness ?? []);
    this.enter("fuse");
  }

  private definition(): BarrageDef {
    const { state } = this;
    if (!state.endless) return state.stage.barrages[state.station]!;
    const { random, waves } = state, wild: PatternId[] = ["row", "fan", "spiral", "cross", "rain", "heartbeat", "swarm"];
    const some = (count: number) => Array.from({ length: count }, () => random.pick(wild));
    return { tower: "suns", board: "noEnd", waveOne: some(1), waveTwo: some(waves > 1 ? 2 : 1), climax: ["storm", ...some(1)], force: 0.85 + waves * 0.09, boards: Math.min(3, Math.floor(waves / 2)), sickness: waves > 2 ? ["damp"] : [] };
  }

  private open(): void {
    const { state } = this, def = this.definition(), { arena, towers } = state.layout.stations[state.station]!, { random, fortune } = state;
    const golds: ("gapOne" | "gapTwo")[] = fortune === "goldLate" ? ["gapTwo"] : fortune === "goldTwice" && state.station === 1 ? ["gapOne", "gapTwo"] : [random.chance(0.6) ? "gapOne" : "gapTwo"];
    const timeline = this.timeline;
    state.barrage = new Barrage({
      def, timeline, arena, towers, random, seed: state.seed + state.station * 31 + state.waves * 7, share: state.mode.rockets, beat: 60 / state.stage.bpm,
      halfWidth: state.layout.halfWidth, goldSpeed: hasGift(state, "boat") ? GIFT_POWER.boatSpeed : 1, golds,
    });
    const falling = def.boards ?? 0, gap = timeline.lead + timeline.waveOne + timeline.gapOne + timeline.waveTwo;
    const sure = (fortune === "fallLeft" || fortune === "fallRight") && state.station === 0 ? 1 : 0;
    state.boardTimes = Array.from({ length: Math.max(falling, sure) }, (_, index) => gap + 0.3 + index * 2.1);
    if (hasGift(state, "boat") && isPair(state, "boat", "drum")) state.events.push({ type: "pair", pair: "tide" });
    sendHelp(state);
    this.enter("barrage");
  }

  /** The chair sinks, the crowd lifts it, and a little luck spills. Lit windows stay lit. */
  private fall(): void {
    const { state } = this;
    state.falls += 1;
    state.fallsAt += 1;
    spill(state.purse, state.mode.spill);
    state.chain = 1;
    state.shouting = 0;
    state.events.push({ type: "fall" });
    if (state.falls >= DAMAGE.falls || state.endless) { bank(state.purse); this.enter("over"); return; }
    while (standing(state.body) < 2) fillPole(state.body, emptyPole(state.body));
    dowse(state.body);
    state.pool.clear();
    state.fireballs = [];
    if (state.fallsAt === 2) state.events.push({ type: "mei", station: state.station });
    this.enter("lifted");
  }

  private finish(): void {
    const { state } = this;
    state.barrage = null;
    state.chain = 1;
    state.shouting = 0;
    state.boards = [];
    dowse(state.body);
    clearMist(state);
    this.enter("cheer");
  }

  private leave(): void {
    const { state } = this;
    if (state.endless) {
      state.waves += 1;
      this.unopened += state.golden;
      state.golden = 0;
      this.enter("walk");
      return;
    }
    state.done += 1;
    state.banked = !hasFire(state, state.station);
    openWindows(state, this.met);
    this.enter("walk");
  }
}
