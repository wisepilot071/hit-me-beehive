import type { Random } from "../core/random";
import { DEVIL, type TowerDef } from "../data/town";
import type { Bolts } from "./bolts";
import { distance, turnTowards, type Spot } from "./geometry";
import type { Runner } from "./runner";
import type { Plaza } from "./townMap";

/** The sickness that hid in a tower. It throws fire, and that fire is what makes the runner strong enough to beat it. */
export interface Devil extends Spot {
  name: string;
  yaw: number;
  life: number;
  full: number;
  pace: number;
  /** Seconds until the next spell, and which one it is. */
  cast: number;
  spell: number;
  /** It reels after a blow. */
  dizzy: number;
  age: number;
}

export const wakeDevil = (tower: TowerDef, plaza: Plaza, life = tower.devil.life): Devil => ({
  name: tower.devil.name, x: plaza.x, z: plaza.z - (tower.shape === "queen" ? -5 : 2), yaw: Math.PI, life, full: tower.devil.life, pace: tower.devil.pace, cast: 1.2, spell: 0, dizzy: 0, age: 0,
});

/** It circles the player at a few metres and casts one spell after the other. */
export function stepDevil(devil: Devil, player: Runner, plaza: Plaza, bolts: Bolts, color: string, random: Random, dt: number): void {
  devil.age += dt;
  devil.yaw = turnTowards(devil.yaw, Math.atan2(devil.x - player.x, devil.z - player.z), Math.min(1, dt * 5));
  if (devil.dizzy > 0) { devil.dizzy -= dt; return; }
  const far = distance(devil, player) || 1, dx = (player.x - devil.x) / far, dz = (player.z - devil.z) / far, close = far > 8 ? 1 : far < 4.5 ? -0.7 : 0, round = Math.sin(devil.age * 0.5) > 0 ? 1 : -1;
  devil.x += (dx * close - dz * round * 0.7) * devil.pace * dt;
  devil.z += (dz * close + dx * round * 0.7) * devil.pace * dt;
  const out = distance(devil, plaza), most = plaza.reach - 3;
  if (out > most) { devil.x = plaza.x + ((devil.x - plaza.x) / out) * most; devil.z = plaza.z + ((devil.z - plaza.z) / out) * most; }
  // The tower itself keeps standing between them.
  if (distance(devil, plaza.tower) < 3.6) devil.z = plaza.tower.z + 3.6;
  devil.cast -= dt;
  if (devil.cast > 0) return;
  devil.cast = DEVIL.every * (0.75 + 0.5 * (devil.life / devil.full));
  const from = { x: devil.x, y: 1.4, z: devil.z }, spell = devil.spell % 3;
  devil.spell += 1;
  if (spell === 0) { const count = 14, turn = random.range(0, 1); for (let index = 0; index < count; index += 1) bolts.dart(from, ((index + turn) / count) * Math.PI * 2, color, 0.7, 11); }
  if (spell === 1) for (let index = 0; index < 6; index += 1) { const angle = random.range(0, 6.28), reach = random.range(0.4, 5.5); bolts.lob({ ...from, y: 3 }, { x: player.x + Math.sin(angle) * reach, z: player.z + Math.cos(angle) * reach }, 1.15 + index * 0.13, color); }
  if (spell === 2) for (let index = 0; index < 3; index += 1) bolts.hunter(from, color);
}
