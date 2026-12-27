import * as THREE from "three";
import type { Palette } from "../data/palettes";
import { fireballAt } from "../rules/fireballs";
import type { RouteState } from "../rules/state";
import { AIR, AIR_LIGHTS } from "./air";
import { SHARED } from "./materials";

const FIREBALLS = 2, FIRST_BALL = 2, LAST = AIR_LIGHTS - 1;
/** Smoke gathers in seconds and hangs in the street long after the last rocket. */
const GATHER = 0.9, CLEAR = 0.09, CLEAN = 0.3;

/** Tells the air which lights shine through it: the tower, a floodlight behind the crowd, fire in flight and the burning street. */
export class AirGlow {
  private readonly hot = new THREE.Color("#FFA552");
  private readonly white = new THREE.Color("#FFE2B4");
  private readonly flood: THREE.Color;
  private readonly balls = new Float32Array(FIREBALLS);
  private thick = CLEAN;

  constructor(palette: Palette) {
    this.flood = new THREE.Color(palette.flood);
    AIR.uAirColor.value.forEach((color) => color.setRGB(0, 0, 0));
  }

  update(state: RouteState, level: number, street: { x: number; y: number; z: number; power: number } | null, dt: number): void {
    const at = AIR.uAirAt.value, colors = AIR.uAirColor.value, { barrage, layout, stage, fireballs } = state;
    const goal = barrage && state.phase === "barrage" ? 0.62 + level * 0.5 : CLEAN;
    this.thick += (goal - this.thick) * Math.min(1, dt * (goal > this.thick ? GATHER : CLEAR));
    AIR.uAirThick.value = this.thick;
    const fire = SHARED.uFireAt.value, inside = stage.id === "D";
    at[0]!.set(fire.x, fire.y, fire.z, 1.5);
    colors[0]!.copy(this.hot).lerp(this.white, Math.min(1, level * 0.8)).multiplyScalar(level * (inside ? 0.6 : 0.95));
    // A floodlight stands behind the next tower, so that smoke and people always have light behind them.
    const next = layout.stations[Math.min(state.done, layout.stations.length - 1)]!.towers[0]!;
    at[1]!.set(next.x + (stage.kind === "street" ? stage.width * 0.32 : 9), inside ? 4.5 : 8.5, next.z - 5, 1.1);
    colors[1]!.copy(this.flood).multiplyScalar(0.3 * (0.4 + SHARED.uLamps.value * 0.6));
    for (let index = 0; index < FIREBALLS; index += 1) {
      const ball = fireballs[index], place = at[FIRST_BALL + index]!, color = colors[FIRST_BALL + index]!;
      this.balls[index]! += ((ball ? 1 : 0) - this.balls[index]!) * Math.min(1, dt * 6);
      if (ball) { const now = fireballAt(ball); place.set(now.x, now.y, now.z, 0.7); }
      color.copy(this.hot).multiplyScalar(0.3 * this.balls[index]!);
    }
    const last = colors[LAST]!, wanted = street?.power ?? 0;
    if (street) at[LAST]!.set(street.x, street.y, street.z, 0.9);
    last.copy(this.hot).multiplyScalar(0.26 * wanted);
  }
}
