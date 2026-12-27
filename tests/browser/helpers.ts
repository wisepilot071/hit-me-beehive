import { expect, type Page } from "@playwright/test";

/** Collects everything a player should never cause: page errors, console errors and warnings of the graphics card. */
export function watch(page: Page): string[] {
  const troubles: string[] = [];
  // Machines without a graphics card draw in software and complain about speed. That is a hint and not a fault.
  const speedHint = /Performance, GL_/;
  page.on("pageerror", (error) => troubles.push(error.message));
  page.on("console", (message) => { if (!speedHint.test(message.text()) && (message.type() === "error" || /WebGL|THREE/.test(message.text()))) troubles.push(message.text()); });
  return troubles;
}

/** A player who has seen the story, with every tower open. */
export const OPEN = { version: 2, seen: true, settings: { open: true } };

export async function openTitle(page: Page, saved: object | null = null): Promise<void> {
  if (saved) await page.addInitScript((data) => { localStorage.setItem("hit-me", JSON.stringify(data)); }, saved);
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Get hit." })).toBeVisible({ timeout: 30_000 });
}

export async function pastNotice(page: Page): Promise<void> {
  // The title listens from the moment its words are there. An earlier key press would be lost.
  await expect(page.getByRole("heading", { name: "Get hit." })).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Play", exact: true }).click({ timeout: 20_000 });
  // Every game begins with the festival: its name, its country and why it is celebrated.
  await expect(page.getByRole("heading", { name: "Yanshui Beehive Fireworks Festival" })).toBeVisible();
  await expect(page.getByText("in the south of Taiwan")).toBeVisible();
  await page.getByRole("button", { name: "Start the game" }).click();
}

/** Starts a night at a tower, without the menu. */
export const jump = (page: Page, tower: number): Promise<void> => page.evaluate((tower) => { const { flow } = (globalThis as any).hitMe; void flow.play(tower ? flow.at(tower) : null, 7); }, tower);
/** Waits until the night runs. */
export const playing = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => (globalThis as any).hitMe.flow.session?.night.time ?? 0), { timeout: 60_000 }).toBeGreaterThan(0.5);
