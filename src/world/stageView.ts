import * as THREE from "three";
import type { Quality } from "../core/quality";
import { createRandom } from "../core/random";
import { FAMILIES } from "../data/families";
import { DAWN, PALETTES } from "../data/palettes";
import { TEXT } from "../data/text";
import { Cast, type Dress } from "../characters/cast";
import { ChairModel } from "../characters/chair";
import { beatWindow, drumming } from "../rules/chair";
import { distance } from "../rules/geometry";
import { hasFire } from "../rules/town";
import { isPair, type RouteEvent, type RouteState } from "../rules/state";
import { AshGround } from "./ash";
import { Crowd } from "./crowd";
import { BeatRing, DECAL, Decals } from "./decals";
import { BarrageFire } from "./fire";
import { MoneyFires } from "./flames";
import { Lamps } from "./lights";
import { paperMaterial, SHARED } from "./materials";
import { Mists } from "./mists";
import { RocketField } from "./rockets";
import { Sky } from "./sky";
import { SmokeField } from "./smoke";
import { SparkField } from "./sparks";
import { bakeLamps } from "./bake";
import { BUILDERS } from "./stages";
import { clutter } from "./stages/parts";
import { Scenery, type StageMoment } from "./stages/scenery";
import { TowerView } from "./tower";
import { Trinkets } from "./trinkets";
import { WATER_LEVEL } from "./water";
import { WindowPanes } from "./windows";

/** Draws one route. It reads the rules' state and events, and never changes them. */
export class StageView {
  readonly scene = new THREE.Scene();
  /** Smoothed place of the chair, for the camera. */
  readonly at = new THREE.Vector3();
  readonly chair: ChairModel;
  readonly cast: Cast;
  readonly panes: WindowPanes;
  readonly rockets: RocketField;
  readonly sparks: SparkField;
  readonly smoke: SmokeField;
  readonly ash: AshGround;
  readonly fire: BarrageFire;
  private readonly sky: Sky;
  private readonly towers: TowerView[][] = [];
  private readonly drowned: TowerView[] = [];
  private readonly scenery: Scenery;
  private readonly crowd: Crowd;
  private readonly fires: MoneyFires;
  private readonly lamps: Lamps;
  private readonly decals = new Decals();
  private readonly ring = new BeatRing();
  private readonly mists = new Mists();
  private readonly trinkets: Trinkets;
  private readonly key: THREE.DirectionalLight;
  private readonly hemi: THREE.HemisphereLight;
  private readonly moment: StageMoment = { time: 0, fire: 0, beat: 0, chairX: 0, chairZ: 0, station: 0, phase: "walk", progress: 0 };
  private join = 0;
  private crouch = 0;
  private wave = 0;
  private embers = 0;
  private lampGoal = 1;
  private readonly before = new THREE.Vector3();
  private readonly horizon: WindowPanes | null;

  constructor(readonly state: RouteState, private quality: Quality, dress: Dress, lit: readonly string[]) {
    const { stage, layout } = state, palette = PALETTES[stage.id], { scene } = this;
    this.scenery = new Scenery(stage, layout, palette, createRandom(1885 + stage.length));
    BUILDERS[stage.id](this.scenery);
    clutter(this.scenery.folder, state.clutter);
    scene.fog = new THREE.Fog(palette.fog, palette.fogNear, palette.fogFar);
    this.sky = new Sky(palette);
    this.hemi = new THREE.HemisphereLight(palette.above, palette.below, palette.ambient * 2.6);
    this.key = new THREE.DirectionalLight(palette.key, palette.keyPower);
    this.key.position.set(...palette.keyFrom);
    if (stage.kind === "yard" && quality.shadows > 0) {
      this.key.castShadow = true;
      this.key.shadow.mapSize.set(quality.shadows, quality.shadows);
      Object.assign(this.key.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 });
      this.key.position.multiplyScalar(2.2);
      this.key.shadow.bias = -0.001; this.key.shadow.normalBias = 0.06;
      this.key.target.position.set(0, 0, -14);
      scene.add(this.key.target);
    }
    this.ash = new AshGround(this.scenery.area, this.scenery.floor, palette.ground, palette.wet, quality);
    this.lamps = new Lamps(this.scenery.lamps);
    const painted = this.scenery.folder.mesh(paperMaterial());
    bakeLamps(painted.geometry, this.scenery.lamps);
    bakeLamps(this.ash.mesh.geometry, this.scenery.lamps, "position", 1.5);
    this.crowd = new Crowd(this.scenery.crowd, quality.crowd, this.scenery.lamps);
    this.fires = new MoneyFires(layout.stations.filter((_, index) => stage.id !== "night" && hasFire(state, index)).map((station) => station.fire));
    this.rockets = new RocketField(quality.rockets, stage.id === "E");
    this.sparks = new SparkField(quality.sparks);
    this.smoke = new SmokeField(quality.smoke, palette.fog);
    this.fire = new BarrageFire(palette, scene, stage.kind === "yard" ? 0 : quality.shadows);
    this.chair = new ChairModel(dress.number);
    this.cast = new Cast(dress);
    this.trinkets = new Trinkets(state);
    const slots = layout.stations.flatMap((station) => station.slots), old = FAMILIES.filter((family) => family.stage === stage.id && lit.includes(family.id));
    // Windows from earlier nights shine on the floor above.
    const upper = old.flatMap((_, index) => { const slot = slots[(index * 4) % Math.max(1, slots.length)]; return slot ? [{ x: slot.wallX, y: slot.y + 2.75, z: slot.wallZ - 0.4 - index * 0.13, yaw: slot.yaw, size: 0.92 }] : []; });
    this.panes = new WindowPanes([...WindowPanes.from(slots), ...upper]);
    upper.forEach((_, index) => this.panes.light(slots.length + index, true));
    scene.add(this.sky.mesh, this.hemi, this.key, this.ash.mesh, this.ash.scraps, painted, this.scenery.signs.mesh(), this.lamps.group, this.crowd.mesh, this.fires.group, this.rockets.group, this.sparks.points, this.smoke.mesh, this.chair.group, this.cast.group, this.panes.group, this.decals.mesh, this.ring.mesh, this.mists.mesh, this.trinkets.group);
    for (const extra of this.scenery.extras) scene.add(extra.object);
    this.horizon = (this.scenery.extras.find((extra) => extra.object.name === "horizon")?.object.userData["panes"] as WindowPanes | undefined) ?? null;
    if (this.horizon) FAMILIES.forEach((family, index) => { if (lit.includes(family.id)) this.horizon!.light(index, true); });
    this.buildTowers();
    this.at.set(state.chair.x, 0, state.chair.z);
    this.before.copy(this.at);
  }

  private buildTowers(): void {
    const { stage, layout, done } = this.state, made = new Map<string, TowerView>();
    layout.stations.forEach((station, index) => {
      const def = stage.barrages[index]!, name = TEXT.signs[def.board as keyof typeof TEXT.signs];
      this.towers.push(station.towers.map((spot) => {
        // The three towers of the field stand there from the start and are shared by all barrages.
        const key = `${spot.x.toFixed(1)}:${spot.z.toFixed(1)}`, known = made.get(key);
        if (known) return known;
        const tower = new TowerView(spot, name);
        made.set(key, tower);
        if (spot.kind !== "walls" && spot.kind !== "belt") this.scene.add(tower.group);
        if (index < done && stage.kind === "street") tower.burnt();
        if (stage.id === "E" && spot.kind !== "walls") {
          const below = new TowerView(spot, name, true);
          below.group.scale.y = -1;
          below.group.position.y = WATER_LEVEL * 2 + 0.2;
          this.drowned[index] = below;
          this.scene.add(below.group);
          if (index < done) below.burnt();
        }
        return tower;
      }));
      if (index < done && stage.kind === "street") this.ash.cover(station.arena.z + 9, station.arena.z - 10, 0.7);
    });
  }

  get dawn(): number { return this.fire.day; }

  /** Makes one event of the rules visible. */
  handle(event: RouteEvent): void {
    const { state, sparks, smoke, ash, chair } = this;
    switch (event.type) {
      case "hit": {
        const speed = event.part === "cage" ? 5.5 : 4;
        sparks.burst(event.x, event.y, event.z, event.part === "cage" ? 16 : 10, speed, 0, 0.5, 0.35);
        if (event.part === "cage") chair.ring(0.3);
        if (Math.random() < 0.25) smoke.puff(event.x, event.y, event.z, 0, 0.7, 0, 0.8, 1.6, 0.3);
        ash.add(event.x + (Math.random() - 0.5), event.z + (Math.random() - 0.5), 0.05, 0.8);
        this.fire.hit(0.035);
        break;
      }
      case "ground": sparks.burst(event.x, 0.08, event.z, 5, 3.4, 0, 0.9, 0); ash.add(event.x, event.z, 0.17, 0.85); break;
      case "wall": sparks.burst(event.x, event.y, event.z, 12, 5, -Math.sign(event.x), 0.2, 0, [1.8, 1.5, 1.1]); smoke.puff(event.x, event.y, event.z, 0, 0.2, 0, 0.6, 1.1, 0.4); break;
      case "bounce":
        if (event.result !== "free") this.ring.tap(event.result === "on");
        if (event.result === "on") { ash.press(state.chair.x, state.chair.z, 0.3); sparks.burst(this.at.x, 0.15, this.at.z, 10, 2.6, 0, 0.6, 0, [0.9, 0.22, 0.1], 0.5); }
        break;
      case "gold": sparks.burst(this.at.x, 3.2, this.at.z, 90, 7, 0, 0.6, 0, [2, 1.4, 0.35], 1.3); break;
      case "pop": sparks.burst(event.x, 0.2, event.z, 34, 6, 0, 0.8, 0, [0.7, 1, 2]); smoke.puff(event.x, 0.4, event.z, 0, 0.8, 0, 1.4, 1.8, 0.6); break;
      case "boardHit": sparks.burst(event.x, 0.2, event.z, 40, 6, 0, 0.7, 0); smoke.puff(event.x, 0.4, event.z, 0, 0.6, 0, 2, 2.2, 0.6); ash.add(event.x, event.z, 0.4, 1.2); break;
      case "gift": if (event.gift === "belt" && event.useful) this.blast(); if (event.gift === "towel" && event.useful) for (let puff = 0; puff < 6; puff += 1) smoke.puff(this.at.x + Math.sin(puff) * 1.3, 1, this.at.z + Math.cos(puff) * 1.6, 0, 1.3, 0, 1.3, 1.8, 0.5); break;
      case "sick": if (!event.born) sparks.burst(event.x, 0.6, event.z, 40, 4, 0, 1, 0, [0.35, 0.9, 0.65], 1); break;
      case "shout": sparks.burst(this.at.x, 1.8, this.at.z, 60, 9, 0, 0.1, 0, [1.8, 1.1, 0.4], 0.5); break;
      case "bank": this.fires.set(this.fireIndex(), 0.3); for (let sheet = 0; sheet < 50; sheet += 1) { const fire = state.layout.stations[state.done - 1]!.fire; sparks.burst(fire.x + (Math.random() - 0.5), 0.6 + Math.random(), fire.z + (Math.random() - 0.5), 1, 2.4, 0, 1.6, 0, [2, 1.35, 0.4], 1.8); } this.wave = 1; break;
      case "window": this.wake(event.family); break;
      case "fall": case "volunteer": case "help": this.wave = 1; break;
      case "phase": this.phase(event.phase); break;
      default: break;
    }
  }

  private fireIndex(): number {
    let index = -1;
    for (let station = 0; station < this.state.done; station += 1) if (hasFire(this.state, station)) index += 1;
    return Math.max(0, index);
  }

  private blast(): void {
    for (let part = 0; part < 26; part += 1) { const turn = (part / 26) * Math.PI * 2; this.sparks.burst(this.at.x + Math.sin(turn) * 1.8, 1, this.at.z + Math.cos(turn) * 1.8, 9, 8, Math.sin(turn), 0.3, Math.cos(turn)); this.smoke.puff(this.at.x + Math.sin(turn) * 2, 0.8, this.at.z + Math.cos(turn) * 2, Math.sin(turn) * 3, 0.4, Math.cos(turn) * 3, 1.5, 1.6, 0.4); }
    this.fire.hit(0.4);
  }

  /** The window lights up, someone waves, and sparks of warm light drift out. */
  private wake(family: string): void {
    const { state } = this, place = state.done - 1, slot = state.open.find((entry) => entry.family === family)?.slot ?? 0, spot = state.layout.stations[place]!.slots[slot]!;
    const index = state.layout.stations.slice(0, place).reduce((sum, station) => sum + station.slots.length, 0) + slot;
    this.panes.light(index);
    if (this.horizon) this.horizon.light(FAMILIES.findIndex((entry) => entry.id === family));
    this.sparks.burst(spot.wallX - Math.sign(spot.wallX) * 0.4, spot.y, spot.wallZ, 60, 2.4, 0, 0.5, 0, [1.9, 1.3, 0.45], 2);
    this.wave = 1;
  }

  private phase(phase: string): void {
    const { state } = this, towers = this.towers[state.station] ?? [];
    if (phase === "cheer") {
      this.wave = 1;
      for (const tower of [...towers, ...(this.drowned[state.station] ? [this.drowned[state.station]!] : [])]) if (tower.spot.kind !== "sun" && tower.spot.kind !== "suns") tower.collapse = 1;
      if (this.horizon) this.horizon.group.visible = true;
    }
  }

  /** The first hit: the dark town appears behind the temple. */
  showTown(): void { if (this.horizon) this.horizon.group.visible = true; }

  update(dt: number, share: number, calm: boolean): void {
    const { state, at, moment, quality } = this, { chair, barrage, phase, clock } = state, towers = this.towers[state.station] ?? [];
    SHARED.uTime.value += dt;
    const goalX = chair.x + chair.vx * share * (1 / 60), goalZ = chair.z + chair.vz * share * (1 / 60);
    at.set(goalX, 0, goalZ);
    const beat = clock.beat, loud = drumming(state);
    this.crowdMood(dt, phase);
    this.towerLife(towers, dt);
    this.fire.update(state, towers, { rockets: this.rockets, smoke: this.smoke, sparks: this.sparks, ash: this.ash }, dt, quality.rockets / 6000);
    this.lampGoal = phase === "silence" ? 0.28 : phase === "barrage" ? (state.stage.id === "C" && state.station === 3 && barrage && (barrage.part === "waveTwo" || barrage.part === "climax" || barrage.part === "gapTwo") ? 0 : 0.55) : 1;
    SHARED.uLamps.value += (this.lampGoal - SHARED.uLamps.value) * Math.min(1, dt * 2.2);
    this.hemi.intensity = PALETTES[state.stage.id].ambient * (1.25 + SHARED.uLamps.value * 1.35) * (1 + this.fire.day);
    Object.assign(moment, { time: SHARED.uTime.value, fire: this.fire.level, beat, chairX: at.x, chairZ: at.z, station: phase === "walk" ? Math.min(state.done, state.layout.stations.length - 1) : state.station, phase, progress: barrage ? barrage.time / barrage.total : 0 });
    for (const extra of this.scenery.extras) extra.update?.(dt, moment);
    this.poseChair(dt, calm);
    this.cast.update(state, at.x, chair.y, at.z, dt);
    if (distance(chair, { x: this.before.x, z: this.before.z }) > 0.12) { this.ash.press(at.x, at.z, 0.2); this.before.copy(at); }
    this.ash.snow += ((phase === "barrage" ? 0.9 : phase === "cheer" ? 1 : state.stage.id === "A" ? 0.55 : state.done > 0 ? 0.3 : 0) - this.ash.snow) * Math.min(1, dt);
    const hang = state.stage.id === "A" && state.station === 2 && (phase === "cheer" || barrage?.part === "late");
    this.ash.lift += ((hang ? 1 : 0) - this.ash.lift) * Math.min(1, dt * (hang ? 3 : 0.9));
    this.ash.mirror(this.lamps.near(at, quality.mirrors));
    this.ash.update(at);
    this.marks();
    this.trinkets.update(state, this.decals, dt);
    this.decals.end();
    this.ring.mesh.position.set(at.x, 0.27, at.z);
    this.ring.update(dt, beat % 1, loud ? (phase === "barrage" || state.volunteer || state.coughs.length ? 1 : 0.35) : 0, (beatWindow(state) * clock.bpm) / 60, (state.chain - 1) / 2);
    this.mists.update(state, dt);
    this.panes.update(dt);
    this.rockets.update(state.pool);
    this.sparks.update();
    this.sky.mesh.position.set(at.x, 0, at.z);
    this.dawnLight();
  }

  private crowdMood(dt: number, phase: string): void {
    const { state } = this, ease = (rate: number) => Math.min(1, dt * rate);
    this.join += ((phase === "barrage" ? 0.15 + ((state.chain - 1) / 2) * 0.95 : phase === "cheer" ? 0.9 : 0) - this.join) * ease(1.6);
    this.crouch += ((phase === "silence" ? 1 : 0) - this.crouch) * ease(4);
    this.wave = Math.max(0, this.wave - dt * 0.3);
    this.crowd.update(state.clock.beat, this.join, this.crouch, Math.min(1, this.wave * 2));
  }

  private towerLife(towers: readonly TowerView[], dt: number): void {
    const { state } = this, { barrage, phase } = state, field = state.stage.kind === "field";
    const all = this.drowned[state.station] ? [...towers, this.drowned[state.station]!] : towers;
    for (const tower of all) {
      const u = tower.uniforms, index = towers.indexOf(tower);
      if (phase === "silence") u.uTorn.value = Math.max(u.uTorn.value, (state.phaseTime / state.silence) * 1.1);
      // The long fuse shows the order of the shelves before anything flies.
      const early = phase === "silence" && state.gifts.some((gift) => gift.id === "fuse") ? 0.6 : phase === "silence" ? Math.max(0, state.phaseTime / state.silence - 0.55) : 0;
      const foci = tower.drowned ? (barrage?.aim(barrage.time + 1) ?? []) : (barrage?.warning ?? []);
      tower.glow(foci, tower.drowned ? 0 : index, phase === "barrage" ? 1 : early, dt);
      if (barrage && phase === "barrage") {
        const part = barrage.time / barrage.total, spent = field && state.station < state.layout.stations.length - 1 ? 0.35 : 0.97;
        u.uUsed.value = Math.max(u.uUsed.value, part * spent);
        u.uBurn.value = Math.max(u.uBurn.value, part * (field ? 0.35 : 0.85));
      } else if (phase === "cheer" && !field) { u.uBurn.value = Math.min(1, u.uBurn.value + dt * 0.3); u.uUsed.value = 1; }
    }
    this.towers.forEach((list) => list.forEach((tower) => tower.update(dt, phase === "barrage" ? 1 : 0.12)));
    this.drowned.forEach((tower) => tower?.update(dt, 0.2));
    if (phase === "fuse" || phase === "silence") this.crawlFuse(towers, dt);
  }

  /** A bright spark climbs the string to the top of the tower. */
  private crawlFuse(towers: readonly TowerView[], dt: number): void {
    const { state } = this, lit = state.phase === "silence" ? 1 : Math.max(0, (state.phaseTime - 1.6) / 2.8), part = state.phase === "silence" ? 0.5 + (state.phaseTime / state.silence) * 0.5 : lit * 0.5;
    this.embers += dt * 90;
    while (this.embers >= 1) {
      this.embers -= 1;
      for (const tower of towers) {
        if (lit <= 0 || tower.spot.kind === "walls") continue;
        const { spot, top } = tower, foot = { x: spot.x + Math.sin(spot.yaw) * 1.2, z: spot.z + Math.cos(spot.yaw) * 1.2 };
        this.sparks.burst(foot.x + (top.x - foot.x) * part + Math.sin(part * 16) * 0.3, 0.3 + top.y * part, foot.z + (top.z - foot.z) * part, 1, 1.6, 0, 0.3, 0, [2.2, 1.9, 1.3], 0.45);
      }
    }
  }

  private poseChair(dt: number, calm: boolean): void {
    const { state, chair: model, at } = this, { chair, body } = state, group = model.group, time = SHARED.uTime.value;
    const missing = body.coats.map((coat) => (coat.up ? 0 : 1)), tipX = ((missing[2]! + missing[3]! - missing[0]! - missing[1]!) * 0.05), tipZ = (missing[0]! + missing[2]! - missing[1]! - missing[3]!) * 0.065;
    const speed = Math.hypot(chair.vx, chair.vz), sink = state.phase === "lifted" ? Math.sin(Math.min(1, state.phaseTime / 2.4) * Math.PI) * 0.75 : 0, shake = calm ? 0 : 1;
    group.position.set(at.x, chair.y - sink + Math.abs(Math.sin(time * speed * 1.55)) * 0.04 * Math.min(1, speed), at.z);
    group.rotation.set(group.rotation.x + (tipX + Math.sin(time * 2.1) * 0.006 * shake - group.rotation.x) * Math.min(1, dt * 4), chair.yaw, group.rotation.z + (tipZ + Math.sin(time * speed * 1.55) * 0.012 * shake + (chair.stumble > 0 ? 0.09 : 0) - group.rotation.z) * Math.min(1, dt * 4), "YXZ");
    model.rocketsInCage = state.stuck;
    model.shouts = state.phase === "barrage" ? state.shoutsLeft : 3;
    model.update(dt);
  }

  /** Marks on the ground that tell where to stand and where not to. */
  private marks(): void {
    const { state, decals } = this, { barrage, phase, layout } = state;
    decals.begin();
    for (const damp of state.damps) decals.add(DECAL.damp, damp.x, damp.z, damp.radius * 1.25, damp.radius * 1.25, 1);
    if (barrage && phase === "barrage") {
      for (const focus of barrage.warning.slice(0, 4)) if (focus.pattern !== "belt") decals.add(focus.pattern === "rain" ? DECAL.shadow : DECAL.focus, focus.x, focus.z, focus.spread * 1.55 + 0.35, focus.spread * 1.55 + 0.35, focus.pattern === "storm" ? 0.55 : 0.85);
      if (barrage.goldTarget) decals.add(DECAL.gold, barrage.goldTarget.x, barrage.goldTarget.z, isPair(state, "boat", "drum") ? 2.4 : 1.5, isPair(state, "boat", "drum") ? 2.4 : 1.5, isPair(state, "boat", "drum") ? 1 : 0.45);
    }
    if (phase !== "walk") return;
    const last = layout.stations[state.done - 1], part = (goal: string, time: number) => (state.dwellAt === goal && state.dwell > 0 ? state.dwell / time : 0);
    if (last && !state.banked) decals.add(DECAL.ring, last.fire.x, last.fire.z, 2.3, 2.3, 0.9, part("fire", 1.1));
    for (const window of state.open) if (last && !window.lit) { const slot = last.slots[window.slot]!; decals.add(DECAL.ring, slot.x, slot.z, 1.3, 1.3, 0.85, part(window.family, 0.9)); }
    if (state.volunteer) decals.add(DECAL.ring, state.volunteer.x, state.volunteer.z, 1.6, 1.6, 0.8, state.courting / 4);
    const next = layout.stations[state.done];
    if (next && state.stage.kind !== "street") decals.add(DECAL.ring, next.arena.x, next.arena.z, 2.2, 2.2, 0.8);
    if (!next && state.stage.kind === "yard") decals.add(DECAL.ring, layout.end.x, layout.end.z, 1.8, 1.8, 0.8);
  }

  /** Night turns to day after the last tower, and then into morning. */
  private dawnLight(): void {
    const { day } = this.fire;
    if (day <= 0) return;
    const palette = PALETTES[this.state.stage.id], light = new THREE.Color(DAWN.skyLow);
    this.sky.top.set(palette.skyTop).lerp(new THREE.Color(DAWN.skyTop), day);
    this.sky.low.set(palette.skyLow).lerp(light, day);
    this.sky.stars = 1 - day;
    this.key.color.set(palette.key).lerp(new THREE.Color(DAWN.light), day);
    this.key.intensity = palette.keyPower + day * 1.6;
    (this.scene.fog as THREE.Fog).color.lerp(light, day * 0.7);
  }

  /** A slower device draws fewer rockets from now on. */
  setQuality(quality: Quality): void {
    this.quality = quality;
    if (quality.shadows === 0) { this.fire.light.castShadow = false; this.key.castShadow = false; }
  }

  resize(height: number, fov: number): void { this.sparks.resize(height, fov); }

  dispose(): void {
    this.scene.traverse((part) => {
      const mesh = part as THREE.Mesh;
      mesh.geometry?.dispose();
      for (const material of [mesh.material ?? []].flat()) {
        for (const value of Object.values(material)) if (value instanceof THREE.Texture && value !== SHARED.uGrain.value) value.dispose();
        material.dispose();
      }
      if (part instanceof THREE.InstancedMesh) part.dispose();
    });
  }
}
