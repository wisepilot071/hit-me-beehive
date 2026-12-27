import * as THREE from "three";
import type { Quality } from "../core/quality";
import { createRandom } from "../core/random";
import { FAMILIES } from "../data/families";
import { DAWN, PALETTES } from "../data/palettes";
import { Cast, type Dress } from "../characters/cast";
import { ChairModel } from "../characters/chair";
import { beatWindow, drumming } from "../rules/chair";
import { distance } from "../rules/geometry";
import { hasFire } from "../rules/town";
import type { RouteEvent, RouteState } from "../rules/state";
import { AirGlow } from "./airGlow";
import { AshGround } from "./ash";
import { Blaze } from "./blaze";
import { Burning } from "./burning";
import { Crowd } from "./crowd";
import { BeatRing, Decals } from "./decals";
import { BarrageFire } from "./fire";
import { Beacons } from "./beacon";
import { FireballView } from "./fireballs";
import { MoneyFires } from "./flames";
import { Lamps } from "./lights";
import { FINISH, paperMaterial, SHARED } from "./materials";
import { markGround } from "./marks";
import { Mists } from "./mists";
import { RocketField } from "./rockets";
import { release } from "./release";
import { Scars } from "./scars";
import { Sky } from "./sky";
import { SmokeField } from "./smoke";
import { SparkField } from "./sparks";
import { bakeLamps } from "./bake";
import { beltRing, explode } from "./bursts";
import { BUILDERS } from "./stages";
import { clutter } from "./stages/parts";
import { Scenery, type StageMoment } from "./stages/scenery";
import { Stampede } from "./stampede";
import { TowerYard } from "./towerYard";
import { Trinkets } from "./trinkets";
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
  private readonly yard: TowerYard;
  private readonly scenery: Scenery;
  private readonly crowd: Crowd;
  private readonly fires: MoneyFires;
  private readonly lamps: Lamps;
  private readonly decals = new Decals();
  private readonly ring = new BeatRing();
  private readonly mists = new Mists();
  private readonly scars = new Scars();
  private readonly fireballs = new FireballView();
  private readonly beacons = new Beacons();
  private readonly stampede: Stampede;
  private readonly blaze = new Blaze();
  private readonly burning: Burning;
  private readonly air: AirGlow;
  private readonly trinkets: Trinkets;
  private readonly key: THREE.DirectionalLight;
  private readonly hemi: THREE.HemisphereLight;
  private readonly moment: StageMoment = { time: 0, fire: 0, beat: 0, chairX: 0, chairZ: 0, station: 0, phase: "walk", progress: 0 };
  private join = 0;
  private crouch = 0;
  private wave = 0;
  private lampGoal = 1;
  private readonly before = new THREE.Vector3();
  private readonly horizon: WindowPanes | null;
  private inside = false;
  private sinceSort = 1;

  constructor(readonly state: RouteState, private quality: Quality, dress: Dress, lit: readonly string[]) {
    const { stage, layout } = state, palette = PALETTES[stage.id], { scene } = this;
    FINISH.fine = quality.fine;
    this.air = new AirGlow(palette);
    this.scenery = new Scenery(stage, layout, palette, createRandom(1885 + stage.length));
    BUILDERS[stage.id](this.scenery);
    clutter(this.scenery.folder, state.clutter);
    for (const thing of state.clutter) if (thing.what === "crates") this.scenery.fuel.push({ x: thing.x, y: 0.5, z: thing.z, wide: 1.3, tall: 1.5 });
    this.burning = new Burning(this.scenery.fuel);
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
    this.stampede = new Stampede(quality.crowd);
    const slots = layout.stations.flatMap((station) => station.slots), old = FAMILIES.filter((family) => family.stage === stage.id && lit.includes(family.id));
    // Windows from earlier nights shine on the floor above.
    const upper = old.flatMap((_, index) => { const slot = slots[(index * 4) % Math.max(1, slots.length)]; return slot ? [{ x: slot.wallX, y: slot.y + 2.75, z: slot.wallZ - 0.4 - index * 0.13, yaw: slot.yaw, size: 0.92 }] : []; });
    this.panes = new WindowPanes([...WindowPanes.from(slots), ...upper]);
    upper.forEach((_, index) => this.panes.light(slots.length + index, true));
    scene.add(this.sky.mesh, this.hemi, this.key, this.ash.mesh, this.ash.scraps, painted, this.scenery.signs.mesh(), this.lamps.group, this.crowd.mesh, this.fires.group, this.rockets.group, this.sparks.mesh, this.smoke.mesh, this.chair.group, this.cast.group, this.panes.group, this.decals.mesh, this.ring.mesh, this.mists.mesh, this.trinkets.group, this.scars.mesh, this.fireballs.mesh, this.beacons.mesh, this.stampede.people.mesh, this.blaze.mesh);
    for (const extra of this.scenery.extras) scene.add(extra.object);
    this.horizon = (this.scenery.extras.find((extra) => extra.object.name === "horizon")?.object.userData["panes"] as WindowPanes | undefined) ?? null;
    if (this.horizon) FAMILIES.forEach((family, index) => { if (lit.includes(family.id)) this.horizon!.light(index, true); });
    this.yard = new TowerYard(state, scene);
    if (stage.kind === "street") for (const { arena } of layout.stations.slice(0, state.done)) this.ash.cover(arena.z + 9, arena.z - 10, 0.7);
    this.at.set(state.chair.x, 0, state.chair.z);
    this.before.copy(this.at);
  }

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
      case "landed":
        explode(this, event.caught ? this.at : event, event.caught);
        if (event.caught) { chair.ring(1); this.cast.singe(); this.wave = Math.max(this.wave, 0.5); }
        this.burning.land(event, event.caught ? 0.7 : 1);
        this.fire.hit(event.caught ? 0.3 : 0.1);
        break;
      case "wall": this.scars.add(event.x, event.y, event.z, Math.sign(event.x)); if (Math.random() < 0.16) this.burning.scorch(event.x, event.y, event.z, 0.7); sparks.burst(event.x, event.y, event.z, 12, 5, -Math.sign(event.x), 0.2, 0, [1.8, 1.5, 1.1]); smoke.puff(event.x, event.y, event.z, 0, 0.2, 0, 0.6, 1.1, 0.4); break;
      case "bounce":
        if (event.result !== "free") this.ring.tap(event.result === "on");
        if (event.result === "on") { ash.press(state.chair.x, state.chair.z, 0.3); sparks.burst(this.at.x, 0.15, this.at.z, 10, 2.6, 0, 0.6, 0, [0.9, 0.22, 0.1], 0.5); }
        break;
      case "gold": sparks.burst(this.at.x, 3.2, this.at.z, 90, 7, 0, 0.6, 0, [2, 1.4, 0.35], 1.3); break;
      case "pop": sparks.burst(event.x, 0.2, event.z, 34, 6, 0, 0.8, 0, [0.7, 1, 2]); smoke.puff(event.x, 0.4, event.z, 0, 0.8, 0, 1.4, 1.8, 0.6); break;
      case "boardHit": this.burning.land(event, 1); sparks.burst(event.x, 0.2, event.z, 40, 6, 0, 0.7, 0); smoke.puff(event.x, 0.4, event.z, 0, 0.6, 0, 2, 2.2, 0.6); ash.add(event.x, event.z, 0.4, 1.2); break;
      case "gift": if (event.gift === "belt" && event.useful) { beltRing(this, this.at); this.fire.hit(0.4); } if (event.gift === "towel" && event.useful) for (let puff = 0; puff < 6; puff += 1) smoke.puff(this.at.x + Math.sin(puff) * 1.3, 1, this.at.z + Math.cos(puff) * 1.6, 0, 1.3, 0, 1.3, 1.8, 0.5); break;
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
    if (phase === "cheer") {
      this.wave = 1;
      this.yard.collapse();
      if (this.horizon) this.horizon.group.visible = true;
    }
  }

  /** Hides what would stand right in front of the player's eyes when they look through the visor. */
  lookThrough(inside: boolean): void {
    this.inside = inside;
    this.cast.first(inside);
  }

  /** The first hit: the dark town appears behind the temple. */
  showTown(): void { if (this.horizon) this.horizon.group.visible = true; }

  update(dt: number, share: number, calm: boolean): void {
    const { state, at, moment, quality, smoke, sparks } = this, { chair, barrage, phase, clock } = state;
    SHARED.uTime.value += dt;
    const goalX = chair.x + chair.vx * share * (1 / 60), goalZ = chair.z + chair.vz * share * (1 / 60);
    at.set(goalX, 0, goalZ);
    SHARED.uChair.value.set(goalX, 1.9, goalZ);
    const beat = clock.beat, loud = drumming(state);
    this.crowdMood(dt, phase);
    this.yard.update(dt, this.sparks);
    this.fire.update(state, this.yard.current, { rockets: this.rockets, smoke: this.smoke, sparks: this.sparks, ash: this.ash }, dt, quality.rockets / 6000);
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
    // Which lamps are nearest changes slowly, so they are not sorted for every picture.
    this.sinceSort += dt;
    if (this.sinceSort > 0.2) { this.sinceSort = 0; this.ash.mirror(this.lamps.near(at, quality.mirrors)); }
    this.ash.update(at);
    this.decals.begin();
    markGround(state, this.decals);
    this.fireballs.update(state, this.decals, this.sparks, this.smoke, dt);
    this.beacons.update(state);
    this.blaze.begin();
    this.stampede.update(state, dt, this.blaze);
    this.cast.burn(this.blaze, smoke, sparks, dt);
    this.burning.update(dt, this.blaze, smoke, sparks);
    this.blaze.end();
    this.air.update(state, this.fire.level, this.burning.brightest(at), dt);
    this.trinkets.update(state, this.decals, dt);
    this.decals.end();
    this.ring.mesh.position.set(at.x, 0.27, at.z);
    this.ring.update(dt, beat % 1, loud && state.stage.id !== "temple" ? (phase === "barrage" ? 0.55 : state.volunteer || state.coughs.length ? 1 : 0.35) : 0, (beatWindow(state) * clock.bpm) / 60, (state.chain - 1) / 2);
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

  private poseChair(dt: number, calm: boolean): void {
    const { state, chair: model, at } = this, { chair, body } = state, group = model.group, time = SHARED.uTime.value;
    const missing = body.coats.map((coat) => (coat.up ? 0 : 1)), tipX = ((missing[2]! + missing[3]! - missing[0]! - missing[1]!) * 0.05), tipZ = (missing[0]! + missing[2]! - missing[1]! - missing[3]!) * 0.065;
    const speed = Math.hypot(chair.vx, chair.vz), sink = state.phase === "lifted" ? Math.sin(Math.min(1, state.phaseTime / 2.4) * Math.PI) * 0.75 : 0, shake = calm ? 0 : 1;
    group.position.set(at.x, chair.y - sink + Math.abs(Math.sin(time * speed * 1.2)) * 0.085 * Math.min(1, speed / 4), at.z);
    group.rotation.set(group.rotation.x + (tipX + Math.sin(time * 2.1) * 0.006 * shake - group.rotation.x) * Math.min(1, dt * 4), chair.yaw, group.rotation.z + (tipZ + Math.sin(time * speed * 1.2) * 0.022 * shake + (chair.stumble > 0 ? 0.09 : 0) - group.rotation.z) * Math.min(1, dt * 4), "YXZ");
    model.rocketsInCage = state.stuck;
    model.shouts = this.inside ? 0 : state.phase === "barrage" ? state.shoutsLeft : 3;
    model.update(dt);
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
    this.key.intensity = palette.keyPower + Math.min(day, 0.62) * 2.2 + Math.max(0, day - 0.62) * 9;
    if (day > 0.62) this.sky.low.lerp(new THREE.Color(DAWN.day), (day - 0.62) * 2);
    (this.scene.fog as THREE.Fog).color.lerp(light, day * 0.7);
  }

  /** A slower device draws fewer rockets from now on. */
  setQuality(quality: Quality): void {
    this.quality = quality;
    if (quality.shadows === 0) { this.fire.light.castShadow = false; this.key.castShadow = false; }
  }

  resize(height: number, fov: number): void { this.sparks.resize(height, fov); }

  /** Gives everything back to the graphics card. */
  dispose(): void { release(this.scene); }
}
