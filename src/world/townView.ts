import * as THREE from "three";
import type { Quality } from "../core/quality";
import { createRandom } from "../core/random";
import { TEXT } from "../data/text";
import { PROJECTS, TOWERS, type ProjectId } from "../data/town";
import { ChairModel } from "../characters/chair";
import { BOLT } from "../rules/bolts";
import type { Night, NightEvent } from "../rules/night";
import { bakeLamps } from "./bake";
import { Beam } from "./beacon";
import { Blaze } from "./blaze";
import { BoltField } from "./bolts";
import { Burning } from "./burning";
import { Decals } from "./decals";
import { DevilView } from "./devilView";
import { Folder } from "./folder";
import { Hero } from "./hero";
import { bikeShape } from "./heroGear";
import { Lamps, type Lamp } from "./lights";
import { Lightning } from "./lightning";
import { BUILT, townMaterial } from "./look";
import { FINISH, SHARED } from "./materials";
import { release } from "./release";
import { RocketField } from "./rockets";
import { SignPainter } from "./signs";
import { Sky } from "./sky";
import { SmokeField } from "./smoke";
import { SparkField } from "./sparks";
import { TowerView } from "./tower";
import { TowerFire } from "./towerFire";
import { hangBillboards } from "./town/billboards";
import { furnish } from "./town/furniture";
import { buildGround } from "./town/ground";
import { Projects } from "./town/harbour";
import { buildHouse, type Yard } from "./town/houses";
import { buildLandmarks } from "./town/landmarks";
import { plantTrees } from "./town/nature";
import { Townsfolk } from "./townsfolk";

const BIKES = ["#3D7DD8", "#F2B632", "#3FB8A8", "#E8618C", "#8E7CE0"] as const;

/** Draws one night in the town. It reads the rules' state and events, and never changes them. */
export class TownView {
  readonly scene = new THREE.Scene();
  readonly hero = new Hero();
  readonly fire: TowerFire;
  readonly sparks: SparkField;
  readonly smoke: SmokeField;
  private readonly rockets: RocketField;
  private readonly bolts = new BoltField();
  private readonly blaze = new Blaze();
  private readonly burning: Burning;
  private readonly rings = new Decals();
  private readonly lightning = new Lightning();
  private readonly devil = new DevilView();
  private readonly folk: Townsfolk;
  private readonly projects: Projects;
  private readonly beam = new Beam();
  private readonly towers: TowerView[][];
  private readonly bikes: THREE.Object3D[];
  private readonly sky = new Sky();
  private readonly moon = new THREE.DirectionalLight("#D4E2FF", 2.1);
  private readonly color = new THREE.Color();
  private built = 0;

  constructor(readonly night: Night, private quality: Quality) {
    const { scene } = this, { map } = night, random = createRandom(1885), yard: Yard = { folder: new Folder(), signs: new SignPainter(), lamps: [] as Lamp[], fuel: [] };
    FINISH.fine = quality.fine;
    scene.fog = new THREE.Fog("#4A5AB8", 70, 330);
    furnish(map, yard, random);
    buildLandmarks(map, yard, random);
    for (const house of map.houses) { const block = map.blocks.find((entry) => house.x > entry.x0 && house.x < entry.x1 && house.z > entry.z0 && house.z < entry.z1)!, ends = [house.x - house.halfX < block.x0 + 3 ? -1 : 0, house.x + house.halfX > block.x1 - 3 ? 1 : 0].filter(Boolean); buildHouse(house, yard, ends); }
    this.skyline(yard.folder, random);
    const boards = hangBillboards(map, yard), crowns = plantTrees(map.trees, yard.folder, yard.lamps, random, quality.fine ? 78 : 40), ground = buildGround(map, quality.fine ? 10 : 6);
    const streets = yard.folder.meshes(townMaterial(), 48);
    for (const street of streets) bakeLamps(street.geometry, yard.lamps, "position", 0.62); bakeLamps(ground.geometry, yard.lamps, "position", 0.9);
    this.burning = new Burning(yard.fuel);
    this.rockets = new RocketField(Math.round(quality.rockets * 0.5)); this.sparks = new SparkField(quality.sparks); this.smoke = new SmokeField(quality.smoke, "#8FA0D8");
    this.fire = new TowerFire(scene, quality.shadows);
    this.folk = new Townsfolk(night, quality.fine ? 64 : 34, quality.fine ? 0.6 : 0.4);
    this.projects = new Projects(map, random);
    this.towers = TOWERS.map((def, index) => { const { tower } = map.plazas[index]!, spots = def.shape === "twins" ? [-7, 7] : [0]; return spots.map((side) => new TowerView({ x: tower.x + side, z: tower.z, yaw: 0, width: def.width, height: def.height, kind: def.shape }, [TEXT.landmarks.good, TEXT.landmarks.joy, TEXT.landmarks.peace, TEXT.landmarks.brave, TEXT.landmarks.hit][index % 5]!, def.color)); });
    this.bikes = night.bikes.map((_, index) => bikeShape(BIKES[index % BIKES.length]!).mesh(townMaterial()));
    // The god's chair rests in the temple. He watches, calm, and takes no part.
    const chair = new ChairModel(7), temple = map.plazas[0]!; chair.group.position.set(temple.block.x + 12.4, -0.55, temple.block.z0 + 7); chair.group.rotation.y = Math.PI;
    const hemi = new THREE.HemisphereLight("#A4BCFF", "#5A4C8C", 1.95);
    this.moon.position.set(-40, 60, -52);
    if (quality.shadows > 0) { this.moon.castShadow = true; this.moon.shadow.mapSize.set(quality.shadows, quality.shadows); Object.assign(this.moon.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 10, far: 170 }); this.moon.shadow.bias = -0.0008; this.moon.shadow.normalBias = 0.06; }
    scene.add(this.sky.mesh, hemi, this.moon, this.moon.target, ground, ...streets, boards, crowns, yard.signs.mesh(), new Lamps(yard.lamps).group, chair.group, this.projects.group, this.rockets.group, this.bolts.group, this.sparks.mesh, this.smoke.mesh, this.blaze.mesh, this.rings.mesh, this.lightning.mesh, this.devil.group, this.folk.rivals.mesh, this.folk.residents.mesh, this.hero.group, this.beam.mesh, ...this.towers.flat().map(({ group }) => group), ...this.bikes);
    this.towers.forEach((group, index) => { if (index < night.tower) group.forEach((tower) => tower.burnt()); });
    for (const id of night.projects) this.build(id, true);
    this.built = night.projects.length / PROJECTS.length;
  }

  /** Hills and far houses behind the last street. */
  private skyline(folder: Folder, random: ReturnType<typeof createRandom>): void {
    for (let index = 0; index < 74; index += 1) {
      const angle = -2.05 + (index / 73) * 4.1, far = 128 + (index % 3) * 16, x = Math.sin(angle) * far, z = -Math.cos(angle) * far, wide = random.range(9, 15), high = random.range(9, 26);
      folder.at(x, 0, z, { yaw: -angle }, () => { folder.box(0, 0, 0, wide, high, 8, random.pick(["#8FA6E8", "#9C9CE4", "#7FB8DC", "#AAA4EA"])); for (let row = 0; row < Math.floor(high / 3.2); row += 1) for (let column = 0; column < 4; column += 1) if (random.chance(0.7)) folder.box((column - 1.5) * wide * 0.22, 1.6 + row * 3.1, 4.05, 1.2, 1.5, 0.1, "#ffffff", { stuff: 4 + random.next() * 0.98 }); });
    }
    for (let hill = 0; hill < 15; hill += 1) { const angle = -2.3 + (hill / 14) * 4.6, far = 235; folder.post(Math.sin(angle) * far, -4, -Math.cos(angle) * far, random.range(60, 95), random.range(20, 40), 14, hill % 2 ? "#6E86D8" : "#8A92E4", { taper: 0.2 }); }
  }

  build(id: ProjectId, now = false): void {
    this.projects.show(id, now);
    if (id === "blossom" && now) BUILT.uBloom.value = 1;
  }

  handle(event: NightEvent): void {
    const { sparks, smoke, night } = this, tint = (color: string, power: number): [number, number, number] => { this.color.set(color); return [this.color.r * power + 0.25, this.color.g * power + 0.25, this.color.b * power + 0.25]; };
    switch (event.type) {
      case "hit": { const own = event.runner.id === 0, big = event.kind === BOLT.roamer; sparks.burst(event.x, event.y, event.z, big ? 120 : own ? 38 : 14, big ? 12 : own ? 8 : 5, 0, 0.5, 0, tint(event.color, 1.8), big ? 1.2 : 0.7); if (own || big) smoke.puff(event.x, event.y, event.z, 0, 0.8, 0, big ? 2 : 0.9, 0.9, 0.3); if (own) this.fire.hit(0.04); break; }
      case "boom": sparks.burst(event.x, event.y, event.z, 20, 6, 0, 0.8, 0, tint(event.color, 1.6), 0.8); if (Math.random() < 0.4) smoke.puff(event.x, 0.4, event.z, 0, 0.6, 0, 1.1, 1.1, 0.26); if (Math.random() < 0.09) this.burning.land(event, 0.85); break;
      case "land": if (event.runner.id === 0) sparks.burst(event.runner.x, 0.06, event.runner.z, 14, 3, 0, 0.3, 0, [0.8, 0.9, 1.3], 0.4); break;
      case "flash": if (event.runner.id === 0) { this.hero.flash(event.runner); sparks.burst(event.runner.x, 1, event.runner.z, 40, 9, 0, 0.2, 0, [0.9, 1.3, 2], 0.5); } break;
      case "power": sparks.burst(event.runner.x, 1.2, event.runner.z, event.runner.id === 0 ? 150 : 30, 11, 0, 0.4, 0, tint(TOWERS.find(({ power }) => power === event.power)!.color, 1.8), 1.1); break;
      case "strike": sparks.burst(event.x, 1.8, event.z, 90 + event.blow * 6, 14, 0, 0.4, 0, [2, 2, 2.2], 0.9); break;
      case "fallen": this.devil.fall(sparks, smoke); break;
      case "built": this.build(event.project); break;
      case "phase": if (event.phase === "tally") this.towers[event.tower]!.forEach((tower) => { tower.uniforms.uUsed.value = Math.max(0.8, tower.uniforms.uUsed.value); }); if (event.phase === "gift") this.towers[event.tower]!.forEach((tower) => { tower.collapse = 1; }); void night; break;
      default: break;
    }
  }

  /** `rules` is the time that passed for the runners, `dt` the time that passed for the eye. */
  update(dt: number, camera: THREE.Vector3): void {
    const { night, quality, blaze, lightning } = this, { player, phase, plaza, def } = night, share = quality.rockets / 6000, slow = night.slow > 0 ? 0.45 : 1, step = dt * slow, time = SHARED.uTime;
    time.value += step;
    this.built += (night.projects.length / PROJECTS.length - this.built) * Math.min(1, dt * 0.8);
    BUILT.uBuilt.value = night.projects.includes("shops") ? Math.min(1, this.built + 0.35) : this.built * 0.75;
    const lamps = night.projects.includes("lamps") ? 1.15 : 0.7; SHARED.uLamps.value += (lamps - SHARED.uLamps.value) * Math.min(1, dt * 1.5);
    if (night.projects.includes("blossom")) BUILT.uBloom.value = Math.min(1, BUILT.uBloom.value + dt * 0.35);
    SHARED.uChair.value.set(player.x, player.y + 1.4, player.z);
    this.hero.rite = phase === "gift" ? Math.min(1, night.phaseTime * 0.7, night.left * 1.2) : 0;
    blaze.begin(); lightning.begin(); this.rings.begin();
    this.hero.update(night, step, camera, blaze, this.smoke, this.sparks, lightning);
    this.folk.update(step, blaze, lightning, camera);
    this.devil.update(night, step, camera, lightning, this.sparks);
    this.burning.update(step, blaze, this.smoke, this.sparks);
    this.fire.update(night, { rockets: this.rockets, smoke: this.smoke, sparks: this.sparks, burning: this.burning }, camera, step, share);
    for (const bolt of night.bolts.list) if (bolt.kind === BOLT.lob) this.rings.add(bolt.toX, bolt.toZ, 1.9, this.color.set(bolt.color), Math.min(1, bolt.age / bolt.life));
    blaze.end(); lightning.end(); this.rings.end();
    this.bolts.update(night.bolts.list, camera, time.value);
    night.bikes.forEach((bike, index) => { const object = this.bikes[index]!; object.position.set(bike.x, 0, bike.z); object.rotation.y = bike.yaw; object.rotation.z = bike.rider < 0 ? 0.12 : 0; });
    this.towers.forEach((group, index) => group.forEach((tower) => {
      const now = index === night.tower, burning = now && (phase === "fire" || phase === "devil" || phase === "wake"), u = tower.uniforms;
      if (now && phase === "race" && night.left < 3.4) u.uTorn.value = Math.max(u.uTorn.value, 1.15 - night.left / 3);
      if (now && phase === "reload") { u.uUsed.value = Math.max(0.1, u.uUsed.value - step * 0.35); }
      if (now && phase === "fire") { u.uTorn.value = 1.2; u.uUsed.value = Math.max(u.uUsed.value, (night.phaseTime / night.length) * 0.9); u.uBurn.value = Math.max(u.uBurn.value, (night.phaseTime / night.length) * 0.6); }
      tower.glow(burning || (now && phase === "race" && night.left < 2) ? 1 : 0, time.value, step); tower.update(step, burning ? 1 : 0.15);
    }));
    this.projects.update(step);
    this.beam.update(phase === "race" ? { x: plaza.tower.x, z: plaza.tower.z, color: def.color } : null, dt);
    this.rockets.update(); this.sparks.update();
    this.sky.mesh.position.set(camera.x, 0, camera.z);
    this.moon.target.position.set(player.x, 0, player.z); this.moon.position.set(player.x - 40, 60, player.z - 52);
  }

  setQuality(quality: Quality): void { this.quality = quality; if (quality.shadows === 0) { this.fire.light.castShadow = false; this.moon.castShadow = false; } }
  resize(height: number, fov: number): void { this.sparks.resize(height, fov); }
  dispose(): void { release(this.scene); }
}
