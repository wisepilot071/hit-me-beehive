import { expect, test } from "@playwright/test";
import { openTitle, pastNotice } from "./helpers";

/** Counts pairs of opposite brightness changes of a tenth or more inside the worst second. */
function worstSecond(samples: { at: number; light: number }[]): number {
  const turns: number[] = [];
  let anchor = samples[0]!.light, way = 0;
  for (const { at, light } of samples) {
    if (way !== -1 && light > anchor) anchor = light;
    else if (way !== 1 && light < anchor) anchor = light;
    if (way !== -1 && anchor - light >= 0.1) { way = -1; anchor = light; turns.push(at); }
    else if (way !== 1 && light - anchor >= 0.1) { way = 1; anchor = light; turns.push(at); }
  }
  return Math.max(0, ...turns.map((start) => turns.filter((turn) => turn >= start && turn < start + 1000).length / 2));
}

// The loudest barrages of the game, measured in the finished picture.
for (const [stage, done] of [["A", 2], ["C", 3], ["finale", 5]] as const) {
  test(`the picture never flashes more than three times a second (${stage})`, async ({ page }) => {
    await openTitle(page, { version: 1, windows: ["mei"], settings: { open: true } });
    await pastNotice(page);
    await page.evaluate(([stage, done]) => {
      const { flow } = (globalThis as any).hitMe;
      void flow.play({ stage, seed: 4, gifts: [], fortune: null, from: { done, banked: 0 } });
      const { state } = flow.session.route, { arena } = state.layout.stations[done];
      state.silence = 1;
      Object.assign(state.chair, { x: arena.x, z: arena.z + (state.stage.kind === "street" ? 2 : 0) });
    }, [stage, done] as const);
    const samples = await page.evaluate(() => new Promise<{ at: number; light: number }[]>((resolve) => {
      const small = document.createElement("canvas"), pen = small.getContext("2d", { willReadFrequently: true })!, view = document.querySelector<HTMLCanvasElement>("canvas.view")!, list: { at: number; light: number }[] = [];
      small.width = 32; small.height = 18;
      const { flow } = (globalThis as any).hitMe, look = (at: number) => {
        const state = flow.session?.route.state;
        pen.drawImage(view, 0, 0, 32, 18);
        const { data } = pen.getImageData(0, 0, 32, 18);
        let sum = 0;
        for (let index = 0; index < data.length; index += 4) sum += (0.2126 * data[index]! + 0.7152 * data[index + 1]! + 0.0722 * data[index + 2]!) / 255;
        list.push({ at, light: sum / (32 * 18) });
        if (!state || state.phase === "cheer" || list.length > 9000) resolve(list); else requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    }));
    expect(samples.length).toBeGreaterThan(60);
    expect(Math.max(...samples.map((sample) => sample.light))).toBeGreaterThan(0.08);
    expect(worstSecond(samples)).toBeLessThanOrEqual(3);
  });
}
