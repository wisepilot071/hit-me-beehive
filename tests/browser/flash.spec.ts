import { expect, test, type Page } from "@playwright/test";
import { jump, OPEN, openTitle, pastNotice, playing } from "./helpers";

const COLUMNS = 4, ROWS = 3, CELL = 8;

/** Counts pairs of opposite brightness changes of a tenth or more inside the worst second. */
export function worstSecond(times: readonly number[], lights: readonly number[]): number {
  const turns: number[] = [];
  let high = lights[0]!, low = lights[0]!, way = 0;
  lights.forEach((light, index) => {
    high = Math.max(high, light);
    low = Math.min(low, light);
    const falls = way !== -1 && high - light >= 0.1, rises = way !== 1 && light - low >= 0.1;
    if (!falls && !rises) return;
    way = falls ? -1 : 1;
    high = low = light;
    turns.push(times[index]!);
  });
  return Math.max(0, ...turns.map((start) => turns.filter((turn) => turn >= start && turn < start + 1000).length / 2));
}

interface Sample { at: number; lights: number[]; hits: number }

/** Records the finished picture for a while: the light of each twelfth, then of the whole. */
const record = (page: Page, most: number): Promise<Sample[]> => page.evaluate(([columns, rows, cell, most]) => new Promise<Sample[]>((resolve) => {
  const small = document.createElement("canvas"), pen = small.getContext("2d", { willReadFrequently: true })!, view = document.querySelector<HTMLCanvasElement>("canvas.view")!, list: Sample[] = [];
  const width = (small.width = columns * cell), height = (small.height = rows * cell), linear = Array.from({ length: 256 }, (_, value) => { const share = value / 255; return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4; });
  const { flow } = (globalThis as any).hitMe, look = (at: number) => {
    pen.drawImage(view, 0, 0, width, height);
    const { data } = pen.getImageData(0, 0, width, height), lights = new Array<number>(columns * rows + 1).fill(0);
    for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
      const spot = (y * width + x) * 4, light = 0.2126 * linear[data[spot]!]! + 0.7152 * linear[data[spot + 1]!]! + 0.0722 * linear[data[spot + 2]!]!;
      lights[Math.floor(y / cell) * columns + Math.floor(x / cell)]! += light / (cell * cell);
      lights[columns * rows]! += light / (width * height);
    }
    list.push({ at, lights, hits: flow.session?.night.player.hits ?? 0 });
    if (at - list[0]!.at > most) resolve(list); else requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}), [COLUMNS, ROWS, CELL, most] as const);

/** The worst second of the picture, for each part of it. */
const worstOf = (samples: Sample[]): number[] => samples[0]!.lights.map((_, part) => worstSecond(samples.map(({ at }) => at), samples.map(({ lights }) => lights[part]!)));

test("the counter itself finds flashes", () => {
  const times = Array.from({ length: 120 }, (_, index) => (index * 1000) / 60), blink = (perSecond: number) => times.map((time) => (Math.floor((time / 1000) * perSecond * 2) % 2 ? 0.6 : 0.2));
  expect(worstSecond(times, blink(5))).toBeGreaterThanOrEqual(4.5);
  expect(worstSecond(times, blink(2))).toBeLessThanOrEqual(2.5);
  expect(worstSecond(times, times.map((time) => time / 4000))).toBeLessThanOrEqual(1);
});

for (const slower of [1, 5]) test(`a strobe in the sky reaches the screen as three flashes a second at most (processor slowed ${slower} times)`, async ({ page }) => {
  await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: slower });
  await openTitle(page, OPEN);
  await pastNotice(page);
  await jump(page, 1);
  await playing(page);
  await page.evaluate(() => {
    const { session } = (globalThis as any).hitMe.flow, { material } = session.view.sky.mesh;
    session.app.visor.reset(); session.app.camera.inside = false;
    // Eight times a second from black to white and back.
    material.fragmentShader = "uniform float uBlink; void main() { gl_FragColor = vec4(vec3(uBlink), 1.0); }"; material.uniforms.uBlink = { value: 0 }; material.needsUpdate = true;
    setInterval(() => { material.uniforms.uBlink.value = material.uniforms.uBlink.value ? 0 : 2; }, 62);
  });
  await page.waitForTimeout(400);
  const samples = await record(page, 6000), top = samples.map(({ lights }) => lights[1]!), worst = worstOf(samples);
  expect(Math.max(...top) - Math.min(...top)).toBeGreaterThan(0.15);
  expect(Math.max(...worst), `flashes in the worst second, part by part: ${worst.join(" ")}`).toBeLessThanOrEqual(3);
});

// The hottest moments of the game, measured in the finished picture: as a whole, and in each twelfth of it.
for (const [tower, phase] of [[0, "fire"], [4, "fire"], [7, "devil"]] as const) {
  test(`the picture never flashes more than three times a second (tower ${tower + 1}, ${phase})`, async ({ page }) => {
    await openTitle(page, OPEN);
    await pastNotice(page);
    await jump(page, tower);
    await playing(page);
    await page.evaluate((phase) => {
      const { session } = (globalThis as any).hitMe.flow, { night, app } = session, { player, plaza } = night;
      app.visor.reset(); app.camera.inside = false;
      Object.assign(player, { x: plaza.x, z: plaza.z + 4 });
      if (phase === "devil") { night.enter("wake"); night.phaseTime = 9; } else night.phaseTime = night.length;
      // Like a good player, it stands wherever a rocket lands, and uses every power.
      setInterval(() => { const bolt = night.bolts.list[0]; if (bolt) { player.x += (bolt.x - player.x) * 0.25; player.z += (bolt.z - player.z) * 0.25; } if (player.powers.length > 0) { player.waits = {}; player.chosen = (player.chosen + 1) % player.powers.length; app.input.pressed("power"); night.act(player, { x: 0, z: 0, run: false, jump: false, flash: false, ride: false, power: true }, 0); } }, 60);
    }, phase);
    const samples = await record(page, 24_000);
    expect(samples.length).toBeGreaterThan(60);
    expect(samples.at(-1)!.hits - samples[0]!.hits).toBeGreaterThan(10);
    const worst = worstOf(samples);
    expect(Math.max(...worst), `flashes in the worst second, part by part: ${worst.join(" ")}`).toBeLessThanOrEqual(3);
  });
}
