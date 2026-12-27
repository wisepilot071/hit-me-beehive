import { describe, expect, it } from "vitest";
import { createRandom } from "../../src/core/random";
import { DEVIL, RUN, TOWERS } from "../../src/data/town";
import { BOLT, Bolts } from "../../src/rules/bolts";
import { createFlashGuard } from "../../src/rules/flash";
import { Night } from "../../src/rules/night";
import { createRunner, REST, stepRunner, takeHit, usePower } from "../../src/rules/runner";
import { buildTown } from "../../src/rules/townMap";

const map = buildTown(), run = { ...REST, z: -1, run: true };
const skip = (night: Night, seconds: number, wish = REST) => { for (let step = 0; step < seconds * 60; step += 1) night.step(1 / 60, wish); };

describe("running", () => {
  it("walls stop everybody, also during a flash", () => {
    for (const house of map.houses) {
      const runner = createRunner(0, "You", { x: house.x, z: house.z + house.halfZ + 1.2 });
      map.free(runner, RUN.radius);
      stepRunner(runner, { ...run, flash: true }, map, 1 / 60);
      for (let step = 0; step < 30; step += 1) stepRunner(runner, run, map, 1 / 60);
      expect(Math.abs(runner.x - house.x) < house.halfX - 0.05 && Math.abs(runner.z - house.z) < house.halfZ - 0.05).toBe(false);
    }
  });
  it("sprinting costs breath, and a bounce right after landing goes higher", () => {
    const runner = createRunner(0, "You", { x: -3, z: 40 });
    for (let step = 0; step < 120; step += 1) stepRunner(runner, run, map, 1 / 60);
    expect(runner.breath).toBeLessThan(0.7);
    const top = () => { let high = 0; do { stepRunner(runner, { ...REST, jump: true }, map, 1 / 60); high = Math.max(high, runner.y); } while (runner.y > 0); return high; };
    expect(top()).toBeLessThan(top());
  });
});

describe("rockets", () => {
  it("a lob hits whoever stands in its ring", () => {
    const bolts = new Bolts(map, createRandom(1)), runner = createRunner(0, "You", { x: -3, z: 40 }); let hits = 0;
    bolts.lob({ x: -3, y: 6, z: 30 }, runner, 1.5, "#fff");
    for (let step = 0; step < 120; step += 1) bolts.step(1 / 60, false, [runner], { hit: () => { hits += 1; }, boom: () => undefined });
    expect(hits).toBeGreaterThan(0);
  });
  it("a street rocket follows the streets and never enters a house", () => {
    const bolts = new Bolts(map, createRandom(4)); bolts.roamer(map.plazas[1]!, map.spawn, "#fff");
    for (let step = 0; step < 900 && bolts.list.length > 0; step += 1) { bolts.step(1 / 60, false, [], { hit: () => undefined, boom: () => undefined }); const [bolt] = bolts.list; if (bolt) for (const house of map.houses) expect(Math.abs(bolt.x - house.x) < house.halfX - 0.6 && Math.abs(bolt.z - house.z) < house.halfZ - 0.6).toBe(false); }
  });
  it("time seal holds every rocket in the air", () => {
    const bolts = new Bolts(map, createRandom(1)); bolts.lob({ x: 0, y: 6, z: 30 }, { x: 0, z: 40 }, 1.5, "#fff"); const { x, y, z } = bolts.list[0]!;
    for (let step = 0; step < 120; step += 1) bolts.step(1 / 60, true, [], { hit: () => undefined, boom: () => undefined });
    expect(bolts.list[0]).toMatchObject({ kind: BOLT.lob, x, y, z });
  });
});

describe("the night", () => {
  it("counts hits for every tower on its own", () => {
    const { player } = new Night(1); takeHit(player, 0, 3); takeHit(player, 2, 4);
    expect(player.hitsAt).toEqual([3, 0, 4, 0, 0, 0, 0, 0]); expect(player.hits).toBe(7); expect(player.light).toBeGreaterThan(7);
  });
  it("level 1 holds 100 rockets, and every one of them flies", () => {
    const night = new Night(11), { bolts } = night, seen = new Set<object>(); night.phaseTime = night.length; skip(night, 0.1); expect(night.shots).toBeGreaterThan(95);
    for (let step = 0; step < 60 * 60 && night.phase === "fire"; step += 1) { night.step(1 / 60, REST); for (const bolt of bolts.list) if (bolt.kind !== BOLT.roamer) seen.add(bolt); }
    expect(night.phase).toBe("tally"); expect(night.shots).toBe(0); expect(seen.size).toBeGreaterThanOrEqual(97); expect(seen.size).toBeLessThanOrEqual(100);
  });
  it("a tower fires again when its devil was not woken", () => {
    const night = new Night(2); night.phaseTime = night.length; skip(night, 0.1); expect(night.phase).toBe("fire");
    night.phaseTime = night.length; skip(night, 3.2); expect(night.phase).toBe("reload"); expect(night.tower).toBe(0);
  });
  it("hits become charge, and a flash through the devil lets it go", () => {
    const night = new Night(3), { player } = night; takeHit(player, 0, 30); Object.assign(night, { phase: "tally", phaseTime: 9, length: 1 });
    skip(night, 3.6); expect(night.phase).toBe("devil"); const devil = night.devil!, life = devil.life; night.charge = 5; devil.dizzy = 9;
    Object.assign(player, { x: devil.x, z: devil.z + 4 }); night.step(1 / 60, { ...run, flash: true }); skip(night, 0.2, run);
    expect(devil.life).toBeLessThan(life); expect(night.charge).toBeLessThan(5); expect(DEVIL.charge).toBeGreaterThan(5);
  });
  it("a better score at the tower gives a stronger power", () => {
    const grade = (hits: number) => { const night = new Night(4); takeHit(night.player, 0, hits); Object.assign(night, { phase: "devil", length: 99, devil: { x: 0, z: 0, life: 0, full: 1, dizzy: 9, cast: 9 } }); night.step(1 / 60, REST); expect(night.phase).toBe("gift"); return night.player.grades.thunder; };
    expect([grade(12), grade(20), grade(40)]).toEqual([1, 2, 3]);
  });
  it("light builds the town, and what is built brings votes", () => {
    const night = new Night(5); expect(night.build("lamps")).toBe(false); night.player.light = 30; const before = night.votes(night.player);
    expect(night.build("lamps")).toBe(true); expect(night.build("lamps")).toBe(false); expect(night.votes(night.player)).toBeGreaterThan(before);
  });
  it("the town and the powers stay for one more night, the hits do not", () => {
    const night = new Night(6), { player } = night; takeHit(player, 0, 30); player.light = 99; night.build("lamps"); player.powers = ["thunder"]; player.grades = { thunder: 2 };
    const next = new Night(7, night.encore());
    expect(next).toMatchObject({ tower: 0, projects: ["lamps"] }); expect(next.player).toMatchObject({ hits: 0, light: 74, powers: ["thunder"], grades: { thunder: 2 } });
  });
  it("a power has to gather strength before it can be used again", () => { const runner = createRunner(0, "You", map.spawn); runner.powers = [TOWERS[0]!.power]; expect(usePower(runner)).toBe("thunder"); runner.using = null; expect(usePower(runner)).toBeNull(); });
});

it("the light guard never allows more than three flashes in a second", () => {
  const random = createRandom(9), guard = createFlashGuard(), turns: number[] = []; let last = 0, way = 0;
  for (let step = 0; step < 60 * 60; step += 1) { const now = guard.step(random.next() < 0.5 ? 0 : 1, 1 / 60), next = Math.sign(now - last); if (next !== 0 && next !== way) { way = next; turns.push(step / 60); } last = now; }
  for (const start of turns) expect(turns.filter((turn) => turn >= start && turn < start + 1).length / 2).toBeLessThanOrEqual(3);
});
