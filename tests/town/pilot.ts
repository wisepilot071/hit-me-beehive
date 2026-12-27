import { createRandom, type Random } from "../../src/core/random";
import { RIVALS, TOWERS } from "../../src/data/town";
import { BOLT } from "../../src/rules/bolts";
import { distance, type Spot } from "../../src/rules/geometry";
import { Night } from "../../src/rules/night";
import { Rival } from "../../src/rules/rivals";
import { REST, type Wish } from "../../src/rules/runner";

/** A stand-in for a person: runs like a rival, but also uses the flash against devils, powers and light. */
export function playNight(seed: number, skill: number, each?: (night: Night) => void, most = 60 * 60 * 25): { night: Night; seconds: number; tries: number[] } {
  const night = new Night(seed), random: Random = createRandom(seed + 9), tries = TOWERS.map(() => 0);
  const brain = new Rival({ ...night.player, id: 1 }, night.map, random);
  Object.assign(brain, { runner: night.player, def: { ...RIVALS[0]!, skill, nerve: 0.8 } });
  let steps = 0, called = -1;
  for (; steps < most && night.phase !== "crowned"; steps += 1) {
    if (night.phase === "race" && called !== night.tower) { called = night.tower; brain.call(night.plaza); }
    if (night.phase === "build") { for (const offer of night.offers()) night.build(offer.id); night.build(null); }
    let wish: Wish = brain.wish(1 / 60, night.bolts.list, night.phase === "fire" || night.phase === "devil");
    wish.power = night.phase === "fire" || night.phase === "devil";
    if (night.phase === "devil" && night.devil && night.charge >= Math.min(8, night.devil.life)) wish = strike(night, wish);
    if (!["race", "fire", "devil"].includes(night.phase)) wish = { ...REST };
    night.step(1 / 60, wish);
    for (const event of night.drain()) if (event.type === "phase" && event.phase === "fire") tries[event.tower]! += 1;
    each?.(night);
  }
  return { night, seconds: steps / 60, tries };
}

function strike(night: Night, wish: Wish): Wish {
  const devil: Spot = night.devil!, { player } = night, far = distance(player, devil) || 1;
  return { ...wish, x: (devil.x - player.x) / far, z: (devil.z - player.z) / far, run: true, flash: far < 8 };
}

export const kinds = BOLT;
