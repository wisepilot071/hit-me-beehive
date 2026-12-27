import { expect, type Page } from "@playwright/test";

export interface Glance { phase: string; part: string; hits: number; banked: number; woke: number; x: number; z: number }

/** Collects everything a player should never cause: page errors, console errors and warnings of the graphics card. */
export function watch(page: Page): string[] {
  const troubles: string[] = [];
  // Machines without a graphics card draw in software and complain about speed. That is a hint and not a fault.
  const speedHint = /Performance, GL_/;
  page.on("pageerror", (error) => troubles.push(error.message));
  page.on("console", (message) => { if (!speedHint.test(message.text()) && (message.type() === "error" || /WebGL|THREE/.test(message.text()))) troubles.push(message.text()); });
  return troubles;
}

export async function openTitle(page: Page, saved: object | null = null): Promise<void> {
  if (saved) await page.addInitScript((data) => { localStorage.setItem("hit-me", JSON.stringify(data)); }, saved);
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Get hit." })).toBeVisible();
}

export async function pastNotice(page: Page): Promise<void> {
  // The title listens from the moment its words are there. An earlier key press would be lost.
  await expect(page.getByRole("heading", { name: "Get hit." })).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Play", exact: true }).click({ timeout: 20_000 });
}

/** Reads the state of the running route, or null between routes. */
export const glance = (page: Page): Promise<Glance | null> => page.evaluate(() => {
  const state = (globalThis as unknown as { hitMe: { flow: { session: { route: { state: any } } | null } } }).hitMe.flow.session?.route.state;
  return state ? { phase: state.phase, part: state.barrage?.part ?? "", hits: state.hits, banked: state.purse.banked, woke: state.woke.length, x: state.chair.x, z: state.chair.z } : null;
});

/** Holds the keys that lead towards a place, as a player would. */
export async function steer(page: Page, from: Glance, x: number, z: number): Promise<void> {
  const wanted: [string, boolean][] = [["w", from.z > z + 0.5], ["s", from.z < z - 0.5], ["a", from.x > x + 0.5], ["d", from.x < x - 0.5]];
  for (const [key, on] of wanted) await (on ? page.keyboard.down(key) : page.keyboard.up(key));
}
