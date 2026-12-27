import { expect, test } from "@playwright/test";
import { openTitle, pastNotice } from "./helpers";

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

test("the counter itself finds flashes", () => {
  const times = Array.from({ length: 120 }, (_, index) => (index * 1000) / 60), blink = (perSecond: number) => times.map((time) => (Math.floor((time / 1000) * perSecond * 2) % 2 ? 0.6 : 0.2));
  expect(worstSecond(times, blink(5))).toBeGreaterThanOrEqual(4.5);
  expect(worstSecond(times, blink(2))).toBeLessThanOrEqual(2.5);
  expect(worstSecond(times, times.map((time) => time / 4000))).toBeLessThanOrEqual(1);
});

// The loudest barrages of the game, measured in the finished picture: as a whole, and in each twelfth of it.
for (const [stage, done] of [["A", 2], ["C", 3], ["finale", 5]] as const) {
  test(`the picture never flashes more than three times a second (${stage})`, async ({ page }) => {
    await openTitle(page, { version: 1, windows: ["mei"], settings: { open: true } });
    await pastNotice(page);
    await page.evaluate(([stage, done]) => {
      const { flow } = (globalThis as any).hitMe;
      void flow.play({ stage, seed: 4, gifts: [], fortune: null, from: { done, banked: 0 } });
      const { state } = flow.session.route, { arena } = state.layout.stations[done];
      state.silence = 1;
      Object.assign(state.chair, { x: arena.x, z: arena.z + (state.stage.kind === "street" ? 1 : 0) });
      // Like a good player, the chair runs from ring to ring, so that every catch is part of the measurement.
      setInterval(() => { const ball = state.fireballs[0]; if (ball) { state.chair.x += (ball.x - state.chair.x) * 0.2; state.chair.z += (ball.z - state.chair.z) * 0.2; } }, 50);
    }, [stage, done] as const);
    await page.waitForFunction(() => (globalThis as any).hitMe.flow.session.route.state.phase === "barrage", undefined, { timeout: 30_000 });
    const samples = await page.evaluate(([columns, rows, cell]) => new Promise<{ at: number; lights: number[]; caught: number }[]>((resolve) => {
      const small = document.createElement("canvas"), pen = small.getContext("2d", { willReadFrequently: true })!, view = document.querySelector<HTMLCanvasElement>("canvas.view")!, list: { at: number; lights: number[]; caught: number }[] = [];
      const width = (small.width = columns * cell), height = (small.height = rows * cell), linear = Array.from({ length: 256 }, (_, value) => { const share = value / 255; return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4; });
      const { flow } = (globalThis as any).hitMe, look = (at: number) => {
        const state = flow.session?.route.state;
        pen.drawImage(view, 0, 0, width, height);
        const { data } = pen.getImageData(0, 0, width, height), lights = new Array<number>(columns * rows + 1).fill(0);
        for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
          const spot = (y * width + x) * 4, light = 0.2126 * linear[data[spot]!]! + 0.7152 * linear[data[spot + 1]!]! + 0.0722 * linear[data[spot + 2]!]!;
          lights[Math.floor(y / cell) * columns + Math.floor(x / cell)]! += light / (cell * cell);
          lights[columns * rows]! += light / (width * height);
        }
        list.push({ at, lights, caught: state?.caught ?? 0 });
        if (!state || state.phase === "cheer" || at - list[0]!.at > 60_000) resolve(list); else requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    }), [COLUMNS, ROWS, CELL] as const);
    expect(samples.length).toBeGreaterThan(60);
    expect(Math.max(...samples.map(({ caught }) => caught))).toBeGreaterThan(4);
    const times = samples.map(({ at }) => at);
    expect(Math.max(...samples.map(({ lights }) => lights.at(-1)!))).toBeGreaterThan(0.05);
    const worst = samples[0]!.lights.map((_, part) => worstSecond(times, samples.map(({ lights }) => lights[part]!)));
    expect(Math.max(...worst), `flashes in the worst second, part by part: ${worst.join(" ")}`).toBeLessThanOrEqual(3);
  });
}
