import type * as THREE from "three";
import { TEXT } from "../data/text";
import type { RouteState } from "../rules/state";
import { LanternFall } from "./lanternFall";
import type { SparkField } from "./sparks";
import { TowerView } from "./tower";
import { WATER_LEVEL } from "./water";

/** All towers of a stage: when their paper tears, where they glow, how they burn and what is left of them. */
export class TowerYard {
  private readonly stations: TowerView[][] = [];
  /** Upside-down towers below the harbour water. */
  private readonly drowned: TowerView[] = [];
  private lanterns: LanternFall | null = null;
  private embers = 0;

  constructor(private readonly state: RouteState, scene: THREE.Scene) {
    const { stage, layout, done } = state, made = new Map<string, TowerView>();
    layout.stations.forEach((station, index) => {
      const name = TEXT.signs[stage.barrages[index]!.board as keyof typeof TEXT.signs], over = index < done && stage.kind === "street";
      this.stations.push(station.towers.map((spot) => {
        // The three towers of the field stand there from the start and are shared by all barrages.
        const key = `${spot.x.toFixed(1)}:${spot.z.toFixed(1)}`, known = made.get(key);
        if (known) return known;
        const tower = new TowerView(spot, name);
        made.set(key, tower);
        if (spot.kind === "walls" || spot.kind === "belt") return tower;
        scene.add(tower.group);
        if (over) tower.burnt();
        if (spot.kind === "cat") { this.lanterns = new LanternFall(tower); scene.add(this.lanterns.mesh); }
        if (stage.id === "E") {
          const below = new TowerView(spot, name, true);
          below.group.scale.y = -1;
          below.group.position.y = WATER_LEVEL * 2 + 0.2;
          this.drowned[index] = below;
          scene.add(below.group);
          if (over) below.burnt();
        }
        return tower;
      }));
    });
  }

  /** The towers of the barrage the player is at. */
  get current(): readonly TowerView[] { return this.stations[this.state.station] ?? []; }

  /** The barrage is over: gates open, the Cat turns into lanterns. */
  collapse(): void {
    const below = this.drowned[this.state.station];
    for (const tower of [...this.current, ...(below ? [below] : [])]) if (tower.spot.kind !== "sun" && tower.spot.kind !== "suns") tower.collapse = 1;
    if (this.current[0]?.spot.kind === "cat") this.lanterns?.start();
  }

  update(dt: number, sparks: SparkField): void {
    const { state, current } = this, { barrage, phase } = state, field = state.stage.kind === "field", below = this.drowned[state.station];
    for (const tower of below ? [...current, below] : current) {
      const u = tower.uniforms;
      if (phase === "silence") u.uTorn.value = Math.max(u.uTorn.value, (state.phaseTime / state.silence) * 1.1);
      // The long fuse shows the order of the shelves before anything flies.
      const early = phase !== "silence" ? 0 : state.gifts.some((gift) => gift.id === "fuse") ? 0.6 : Math.max(0, state.phaseTime / state.silence - 0.55);
      const foci = tower.drowned ? (barrage?.aim(barrage.time + 1) ?? []) : (barrage?.warning ?? []);
      tower.glow(foci, tower.drowned ? 0 : current.indexOf(tower), phase === "barrage" ? 1 : early, dt);
      if (barrage && phase === "barrage") {
        const part = barrage.time / barrage.total, spent = field && state.station < state.layout.stations.length - 1 ? 0.35 : 0.97;
        u.uUsed.value = Math.max(u.uUsed.value, part * spent);
        u.uBurn.value = Math.max(u.uBurn.value, part * (field ? 0.35 : 0.85));
      } else if (phase === "cheer" && !field) {
        u.uBurn.value = Math.min(1, u.uBurn.value + dt * 0.3);
        u.uUsed.value = 1;
      }
    }
    for (const list of this.stations) for (const tower of list) tower.update(dt, phase === "barrage" ? 1 : 0.12);
    for (const tower of this.drowned) tower?.update(dt, 0.2);
    this.lanterns?.update(dt);
    if (phase === "fuse" || phase === "silence") this.crawlFuse(dt, sparks);
  }

  /** A bright spark climbs the string to the top of the tower. */
  private crawlFuse(dt: number, sparks: SparkField): void {
    const { state } = this, silent = state.phase === "silence", lit = silent ? 1 : Math.max(0, (state.phaseTime - 1.6) / 2.8), part = silent ? 0.5 + (state.phaseTime / state.silence) * 0.5 : lit * 0.5;
    this.embers += dt * 90;
    while (this.embers >= 1) {
      this.embers -= 1;
      for (const { spot, top } of this.current) {
        if (lit <= 0 || spot.kind === "walls") continue;
        const foot = { x: spot.x + Math.sin(spot.yaw) * 1.2, z: spot.z + Math.cos(spot.yaw) * 1.2 };
        sparks.burst(foot.x + (top.x - foot.x) * part + Math.sin(part * 16) * 0.3, 0.3 + top.y * part, foot.z + (top.z - foot.z) * part, 1, 1.6, 0, 0.3, 0, [2.2, 1.9, 1.3], 0.45);
      }
    }
  }
}
