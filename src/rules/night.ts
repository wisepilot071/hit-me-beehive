import { createRandom, type Random } from "../core/random";
import { BEATS, DEVIL, GRADES, POWER, PRIZE, PROJECTS, RIVALS, RUN, TOWERS, type PowerId, type ProjectId, type TowerDef } from "../data/town";
import { Bolts, type Bolt } from "./bolts";
import { stepDevil, wakeDevil, type Devil } from "./devil";
import { distance, type Spot } from "./geometry";
import { Rival, RIDE_REACH } from "./rivals";
import { createRunner, stepRunner, takeHit, usePower, type Runner, type Wish } from "./runner";
import { buildTown, type Plaza, type TownMap } from "./townMap";

/** Race to the tower, stand in its fire, wake its devil, beat it, take its power, build, and run on. */
export type Phase = "race" | "fire" | "tally" | "reload" | "wake" | "devil" | "gift" | "build" | "crowned";

export type NightEvent =
  | { type: "hit"; runner: Runner; worth: number; kind: number; color: string; x: number; y: number; z: number }
  | { type: "boom"; kind: number; color: string; x: number; y: number; z: number }
  | { type: "phase"; phase: Phase; tower: number }
  | { type: "jump" | "land" | "flash"; runner: Runner }
  | { type: "power"; runner: Runner; power: PowerId }
  | { type: "ride"; runner: Runner; on: boolean }
  | { type: "strike"; blow: number; x: number; z: number }
  | { type: "fallen"; x: number; z: number }
  | { type: "gift"; power: PowerId; grade: number }
  | { type: "built"; project: ProjectId };

export interface Bike extends Spot { yaw: number; rider: number }

/** What is kept when the page closes. */
export interface Progress { tower: number; hits: number[]; hitsAt: number[]; light: number; powers: PowerId[]; grades: Partial<Record<PowerId, number>>; projects: ProjectId[] }

export class Night {
  readonly map: TownMap;
  readonly runners: Runner[];
  readonly bolts: Bolts;
  readonly bikes: Bike[];
  readonly projects: ProjectId[] = [];
  readonly random: Random;
  private readonly rivals: Rival[];
  private events: NightEvent[] = [];
  phase: Phase = "race";
  phaseTime = 0;
  /** Seconds this phase lasts. */
  length = 0;
  tower = 0;
  devil: Devil | null = null;
  /** Hits that wait to become one blow. */
  charge = 0;
  time = 0;
  /** After a flash the world goes slow for a moment. */
  slow = 0;
  /** Rockets that are still in the tower. */
  shots = 0;
  private struck = false;
  private owed = 0;
  private heralds = 0;
  private fans = 0;
  private kept: number | null = null;

  constructor(seed: number, from: Progress | null = null) {
    this.random = createRandom(seed);
    this.map = buildTown();
    this.bolts = new Bolts(this.map, this.random);
    const { spawn } = this.map;
    this.runners = [createRunner(0, "You", spawn), ...RIVALS.map((rival, index) => createRunner(index + 1, rival.name, { x: spawn.x + ((index % 4) - 1.5) * 1.8, z: spawn.z + 1.6 + Math.floor(index / 4) * 1.7 }, rival.jog, rival.sprint))];
    this.rivals = this.runners.slice(1).map((runner) => new Rival(runner, this.map, this.random));
    this.bikes = this.map.bikes.map((bike) => ({ ...bike, rider: -1 }));
    if (from) this.resume(from);
    this.enter("race");
  }

  private resume(from: Progress): void {
    const { player } = this, before = this.map.plazas[from.tower - 1];
    this.tower = Math.min(from.tower, TOWERS.length - 1);
    this.projects.push(...from.projects);
    Object.assign(player, { light: from.light, powers: [...from.powers], grades: { ...from.grades }, hitsAt: TOWERS.map((_, index) => from.hitsAt[index] ?? 0), chosen: Math.max(0, from.powers.length - 1) });
    this.runners.forEach((runner, index) => {
      runner.hits = from.hits[index] ?? 0;
      if (before) { runner.x = before.x + ((index % 4) - 1.5) * 2; runner.z = before.z + 3 + Math.floor(index / 4) * 2; this.map.free(runner, 0.5); }
    });
  }

  progress(): Progress {
    const { player } = this;
    return { tower: this.tower, hits: this.runners.map(({ hits }) => hits), hitsAt: [...player.hitsAt], light: Math.floor(player.light), powers: [...player.powers], grades: { ...player.grades }, projects: [...this.projects] };
  }

  /** What stays for one more night: the town, the light and the powers. Hits are counted from zero. */
  encore(): Progress { return { ...this.progress(), tower: 0, hits: [], hitsAt: [] }; }

  get player(): Runner { return this.runners[0]!; }
  get def(): TowerDef { return TOWERS[this.tower]!; }
  get plaza(): Plaza { return this.map.plazas[this.tower]!; }
  /** Seconds left of a race, a fire or a fight. */
  get left(): number { return Math.max(0, this.length - this.phaseTime); }
  get here(): number { return this.player.hitsAt[this.tower]!; }
  drain(): NightEvent[] { const { events } = this; this.events = []; return events; }

  /** Every hit is a vote, and everything that was built brings more. */
  votes(runner: Runner): number { return runner.hits + (runner.id === 0 ? this.projects.reduce((sum, id) => sum + PROJECTS.find((entry) => entry.id === id)!.votes, 0) : 0); }
  /** Who is in front. During the night only hits count, at the end the town votes. */
  ranking(vote = false): Runner[] { return [...this.runners].sort((a, b) => (vote ? this.votes(b) - this.votes(a) : b.hits - a.hits)); }
  /** Up to three things that can be built next. */
  offers(): (typeof PROJECTS)[number][] { return PROJECTS.filter(({ id }) => !this.projects.includes(id)).slice(0, 3); }

  /** Builds something, or saves the light. Then the next tower calls. */
  build(id: ProjectId | null): boolean {
    const offer = PROJECTS.find((entry) => entry.id === id), { player } = this;
    if (offer) {
      if (player.light < offer.cost || this.projects.includes(offer.id)) return false;
      player.light -= offer.cost;
      this.projects.push(offer.id);
      this.events.push({ type: "built", project: offer.id });
      return true;
    }
    if (this.phase !== "build") return false;
    if (this.tower === TOWERS.length - 1) { this.enter("crowned"); return true; }
    this.tower += 1;
    this.kept = null;
    this.enter("race");
    return true;
  }

  private enter(phase: Phase): void {
    const { def } = this;
    this.phase = phase;
    this.phaseTime = 0;
    this.length = { race: def.race, fire: def.fire, tally: BEATS.tally, reload: BEATS.reload, wake: BEATS.wake, devil: DEVIL.time, gift: BEATS.gift, build: Infinity, crowned: Infinity }[phase];
    if (phase === "race" || phase === "fire") this.shots = def.shots;
    if (phase === "race") { for (const rival of this.rivals) rival.call(this.plaza); this.heralds = 2.5; }
    if (phase === "wake") { this.devil = wakeDevil(def, this.plaza, this.kept ?? undefined); this.charge = 0; }
    if (phase !== "wake" && phase !== "devil") this.devil = null;
    if (phase === "gift" || phase === "tally" || phase === "wake") this.bolts.clear();
    this.events.push({ type: "phase", phase, tower: this.tower });
  }

  step(dt: number, wish: Wish): void {
    this.time += dt;
    this.phaseTime += dt;
    this.slow = Math.max(0, this.slow - dt);
    const { player, bolts } = this, world = dt * (this.slow > 0 ? RUN.slow : 1), fire = this.phase === "fire" || this.phase === "devil";
    this.act(player, this.aim(wish), dt);
    for (const rival of this.rivals) this.act(rival.runner, rival.wish(world, bolts.list, fire), world);
    this.separate();
    const still = this.runners.some((runner) => runner.using === "still");
    bolts.step(world, still, this.runners, { hit: (bolt, runner) => this.hit(bolt, runner), boom: ({ kind, color, x, y, z }) => this.events.push({ type: "boom", kind, color, x, y: Math.max(0.1, y), z }) });
    this.phases(world);
  }

  /** A charged flash finds the devil by itself when it is close enough. */
  private aim(wish: Wish): Wish {
    const { devil, player } = this;
    if (!wish.flash || !devil || this.charge <= 0) return wish;
    const far = distance(player, devil);
    return far > DEVIL.aim || far < 0.1 ? wish : { ...wish, x: (devil.x - player.x) / far, z: (devil.z - player.z) / far };
  }

  private act(runner: Runner, wish: Wish, dt: number): void {
    if (wish.ride) this.ride(runner);
    if (wish.power) this.call(runner);
    const steps = stepRunner(runner, wish, this.map, dt);
    if (steps.jumped) this.events.push({ type: "jump", runner });
    if (steps.landed) this.events.push({ type: "land", runner });
    if (steps.flashed) { this.events.push({ type: "flash", runner }); if (runner.id === 0) { this.slow = RUN.slowTime; this.struck = false; } }
    const bike = this.bikes[runner.bike];
    if (bike) { bike.x = runner.x; bike.z = runner.z; bike.yaw = runner.yaw; }
  }

  private call(runner: Runner): void {
    if (runner.id > 0 && runner.powers.length === 0) return;
    const power = usePower(runner);
    if (!power) return;
    if (power === "heal") {
      runner.burn = 0;
      runner.wear = Math.max(0, runner.wear - 1.4);
      runner.breath = 1;
      const worth = POWER.healHits * (runner.grades.heal ?? 1);
      takeHit(runner, this.tower, worth);
      if (runner.id === 0) this.charge = Math.min(DEVIL.charge, this.charge + worth);
    }
    this.events.push({ type: "power", runner, power });
  }

  private ride(runner: Runner): void {
    if (runner.bike >= 0) { this.bikes[runner.bike]!.rider = -1; runner.bike = -1; this.events.push({ type: "ride", runner, on: false }); return; }
    let best = -1, least: number = RIDE_REACH;
    this.bikes.forEach((bike, index) => { const far = distance(bike, runner); if (bike.rider < 0 && far < least) { least = far; best = index; } });
    if (best < 0) return;
    this.bikes[best]!.rider = runner.id;
    runner.bike = best;
    this.events.push({ type: "ride", runner, on: true });
  }

  /** Runners never stand inside each other. The player pushes a little harder. */
  private separate(): void {
    const { runners } = this;
    for (let a = 0; a < runners.length; a += 1) for (let b = a + 1; b < runners.length; b += 1) {
      const one = runners[a]!, two = runners[b]!, dx = two.x - one.x, dz = two.z - one.z, far = Math.hypot(dx, dz), room = 0.95;
      if (far >= room || far < 1e-4) continue;
      const push = (room - far) / far, share = a === 0 ? 0.15 : 0.5;
      one.x -= dx * push * share; one.z -= dz * push * share;
      two.x += dx * push * (1 - share); two.z += dz * push * (1 - share);
      this.map.free(one, RUN.radius); this.map.free(two, RUN.radius);
    }
  }

  private hit(bolt: Bolt, runner: Runner): void {
    const double = runner.using === "devil" || runner.using === "crown" ? 2 : 1, worth = bolt.worth * double;
    takeHit(runner, this.tower, worth);
    if (runner.id === 0 && this.phase === "devil") this.charge = Math.min(DEVIL.charge, this.charge + worth);
    this.events.push({ type: "hit", runner, worth, kind: bolt.kind, color: bolt.color, x: bolt.x, y: bolt.y, z: bolt.z });
  }

  private phases(dt: number): void {
    const { player, plaza, def, phaseTime: time } = this;
    switch (this.phase) {
      case "race":
        // Whoever is there early does not have to wait long.
        if (distance(player, plaza) < plaza.reach && this.left > BEATS.arrive) this.phaseTime = this.length - BEATS.arrive;
        this.herald(dt);
        if (time >= this.length) this.enter("fire");
        break;
      case "fire":
        this.launch(dt);
        if (time >= this.length) this.enter("tally");
        break;
      case "tally": if (time >= this.length) this.enter(this.here >= def.need ? "wake" : "reload"); break;
      case "reload": if (time >= this.length) { this.enter("fire"); this.length *= 0.7; this.shots = Math.round(this.shots * 0.7); } break;
      case "wake": if (time >= this.length) this.enter("devil"); break;
      case "devil": this.fight(dt); break;
      case "gift": if (time >= this.length) this.enter("build"); break;
      default: break;
    }
  }

  /** Before a tower fires, a few of its rockets already run through the streets, towards the player first. */
  private herald(dt: number): void {
    this.heralds -= dt;
    if (this.heralds > 0) return;
    this.heralds = Math.max(3, 6.5 - this.tower * 0.4);
    this.bolts.roamer({ x: this.plaza.x, z: this.plaza.z }, this.player, this.def.color);
  }

  private muzzle(): Spot & { y: number } {
    const { plaza, def, random } = this;
    if (def.shape === "queen") { const angle = random.range(0, 6.28); return { x: plaza.tower.x + Math.sin(angle) * 3, y: random.range(2, def.height), z: plaza.tower.z + Math.cos(angle) * 3 }; }
    const side = def.shape === "twins" ? (random.chance(0.5) ? 7 : -7) : 0;
    return { x: plaza.tower.x + side + random.range(-0.45, 0.45) * def.width, y: random.range(1.6, def.height * 0.95), z: plaza.tower.z + (def.shape === "mirror" ? 3.2 : 1.4) };
  }

  /** Every rocket of the tower flies before the time is up, in waves with a short breath between them. Many aim near the player, never exactly at them. */
  private launch(dt: number): void {
    const { random, def, bolts, plaza } = this, cycle = BEATS.wave + BEATS.rest;
    if (this.phaseTime % cycle > BEATS.wave) return;
    const near = this.runners.filter((runner) => distance(runner, plaza) < plaza.reach + 2);
    this.owed += (this.shots / Math.max(0.4, (this.left - BEATS.last) * (BEATS.wave / cycle))) * dt;
    while (this.owed >= 1 && this.shots > 0) {
      this.owed -= 1;
      this.shots -= 1;
      const { player } = this, aimed = near.includes(player) && random.chance(0.45) ? player : near.length > 0 ? random.pick(near) : player, from = this.muzzle(), roll = random.next();
      if (roll < 0.62) {
        const flight = random.range(1.25, 1.85), angle = random.range(0, 6.28), off = random.range(0.5, 4.6), to = { x: aimed.x + aimed.vx * flight * 0.45 + Math.sin(angle) * off, z: aimed.z + aimed.vz * flight * 0.45 + Math.cos(angle) * off };
        this.map.free(to, 0.6);
        bolts.lob(from, to, flight, def.color);
      } else if (roll < 0.9) bolts.dart({ ...from, y: 1.25 }, Math.atan2(aimed.x - from.x, aimed.z - from.z) + random.range(-0.2, 0.2), def.color);
      else bolts.hunter(from, def.color);
    }
    // Now and then a whole row sweeps over the square.
    this.fans += dt;
    if (this.fans > 6.4 && this.shots >= 9) { this.fans = 0; this.shots -= 9; const from = this.muzzle(), middle = Math.atan2(plaza.x - from.x, plaza.z - from.z); for (let index = -4; index <= 4; index += 1) bolts.dart({ ...from, y: 1.25 }, middle + index * 0.16, def.color, 0.6 + (index + 4) * 0.09); }
  }

  private fight(dt: number): void {
    const { devil, player, def } = this;
    if (!devil) return;
    stepDevil(devil, player, this.plaza, this.bolts, def.color, this.random, dt);
    if (player.flash > 0 && !this.struck && this.charge > 0 && distance(player, devil) < DEVIL.reach) {
      this.struck = true;
      devil.life -= this.charge;
      devil.dizzy = 1.1;
      this.events.push({ type: "strike", blow: this.charge, x: devil.x, z: devil.z });
      this.charge = 0;
    }
    if (devil.life <= 0) { this.events.push({ type: "fallen", x: devil.x, z: devil.z }); this.reward(); return; }
    // It slips back into the tower and keeps its wounds.
    if (this.phaseTime >= this.length) { this.kept = devil.life; this.enter("reload"); }
  }

  /** The better the score at this tower, the stronger the power. */
  private reward(): void {
    const { player, def } = this, share = this.here / def.need, grade = 1 + GRADES.filter((limit) => share >= limit).length;
    if (!player.powers.includes(def.power)) player.powers.push(def.power);
    player.grades[def.power] = Math.max(player.grades[def.power] ?? 1, grade);
    player.chosen = player.powers.indexOf(def.power);
    player.breath = 1;
    player.light += PRIZE;
    // Rivals learn as well: each of them wins the power of every second tower.
    for (const rival of this.runners.slice(1)) if ((rival.id + this.tower) % 2 === 0 && !rival.powers.includes(def.power)) { rival.powers = [def.power]; rival.chosen = 0; }
    this.enter("gift");
    this.events.push({ type: "gift", power: def.power, grade });
  }
}
